import { packInputs, unpackInputs } from '@atropyle/circuits';
import {
  type Address,
  BaseError,
  decodeEventLog,
  decodeFunctionData,
  decodeFunctionResult,
  getAddress,
  type Hash,
  type Hex,
  type Log,
  type PublicClient,
  type Transport,
} from 'viem';
import { cpuAbi, vaultAbi } from '../abi/index';
import type { VaultAction } from '../actions';
import { sameAddress } from '../address';
import { AtropyleError, decodeError, ERROR_INFO, type ErrorCode, isAtropyleError } from '../errors';
import type { PolicyEngine } from '../policy/engine';
import { type Applied, applyAction, deriveInputs, type EvalState, evalStateOf } from '../policy/inputs';
import { OUT_FLAGS, STATE_CODES, type StateName } from '../types';
import type { ReadContext } from './context';
import {
  type DecisionFlags,
  type DecisionInputs,
  decisionFlags,
  describeInputs,
  INPUT_FIELDS,
  STEP_SELECTOR,
} from './decision-bits';
import { isRegistered } from './registered';
import { readSnapshot } from './snapshot';

/** One RPC (or the SDK itself) that a check asked. */
export interface DecisionSource {
  /** Short name of the operator: "dRPC", "OKX", "local node", a host name, or "this SDK" for the recomputation. */
  label: string;
  url: string | null;
}

export interface DecisionState {
  code: number;
  /** null when the code is not one of the five states (the vault would revert with BadPolicyOutput). */
  name: StateName | null;
}

export interface DecisionOut {
  code: number;
  alarm: boolean;
  cancel: boolean;
  release: boolean;
}

export type DecisionCheckStatus = 'ok' | 'mismatch' | 'skipped';

/** What a check's source says, in the terms of the trace. null: this check does not read it. */
export interface DecisionSeen {
  state: number | null;
  inputs: number | null;
  next: number | null;
  out: number | null;
}

export interface DecisionCheck {
  status: DecisionCheckStatus;
  sources: DecisionSource[];
  /** The block the check read at; null when it read no block. */
  blockNumber: bigint | null;
  seen: DecisionSeen;
  /** What differs from the trace: "state", "next", "out", "event", or "inputs.<field>". Empty unless a mismatch. */
  differs: string[];
  /** Plain English: what was compared, or why it was skipped or differs. */
  note: string;
  /** The error code when a source failed to answer, else null. */
  error: ErrorCode | null;
}

/** The four ways a decision is checked. */
export interface DecisionChecks {
  /** The vault's state at block N-1, read through the read RPC, rebuilt into the inputs with deriveInputs(). */
  state: DecisionCheck;
  /** The same step() call sent again by eth_call at block N-1, to every verification operator (a quorum). */
  ethCall: DecisionCheck;
  /** The StateChanged, AlarmRaised, AlarmCancelled and Released events of the receipt. */
  receipt: DecisionCheck;
  /** The on-chain netlist run by this SDK's simulator on the traced inputs. */
  recompute: DecisionCheck;
}

/** One step() call of a vault found in the trace. */
export interface Decision {
  /** Position among the decisions of this transaction, in execution order. */
  index: number;
  vault: Address;
  /** msg.sender of the vault call that made this decision. */
  caller: Address;
  /** The vault function that called step(); null when the calldata matches no vault function. */
  call: { function: string | null; selector: Hex };
  /**
   * True when the vault acted on the answer: the call did not revert and was not a read (status() asks step() too).
   */
  applied: boolean;
  cpu: Address;
  policyId: bigint;
  /** The vault's own processor and policy are the deployment's. */
  matchesDeployment: boolean;
  /** factory.isVault(vault) at block N; null when the read failed. */
  registered: boolean | null;
  state: DecisionState;
  next: DecisionState;
  out: DecisionOut;
  inputs: DecisionInputs;
  flags: DecisionFlags;
  /** gasUsed of the step() call itself, from the trace. */
  gas: bigint;
  /**
   * Another transaction earlier in block N, or an earlier decision in this transaction, touched this vault. The state
   * at block N-1 is then not the state this decision read, and the state check is skipped: the trace alone gives the
   * inputs.
   */
  touchedBefore: boolean;
  checks: DecisionChecks;
  /**
   * confirmed: every check is ok, and the caller is a vault of this deployment's factory that asks its policy.
   * mismatch: at least one check differs. partial: the rest, a contract that is not such a vault included: anyone can
   * deploy a contract that calls step() and emits the same events, so agreeing checks alone never confirm a vault.
   */
  verdict: 'confirmed' | 'partial' | 'mismatch';
}

export interface DecisionTrace {
  tx: Hash;
  chainId: number;
  blockNumber: bigint;
  blockTimestamp: bigint;
  transactionIndex: number;
  status: 'success' | 'reverted';
  from: Address;
  to: Address | null;
  sources: { trace: DecisionSource[]; state: DecisionSource[]; ethCall: DecisionSource[] };
  /** Every step() call to the deployment's processor that came from outside it, in execution order. */
  decisions: Decision[];
  /** Every decision is confirmed; false when there is none. */
  confirmed: boolean;
}

/** What traceDecision reads with. The client builds it; tests pass their own. */
export interface DecisionEnv {
  ctx: ReadContext;
  /** Answers debug_traceTransaction with the callTracer. */
  tracer: PublicClient;
  /** A quorum client over the verification operators (verify/quorum.ts). */
  quorum: PublicClient;
  engineFor(cpu: Address, policyId: bigint): Promise<PolicyEngine>;
  sources: { trace: DecisionSource[]; state: DecisionSource[]; ethCall: DecisionSource[] };
}

/** A frame of the geth callTracer. */
export interface CallFrame {
  type: string;
  from: string;
  to?: string;
  input: string;
  output?: string;
  gasUsed?: string;
  error?: string;
  calls?: CallFrame[];
}

const HEX_RE = /^0x[0-9a-fA-F]*$/;
const HASH_RE = /^0x[0-9a-fA-F]{64}$/;

/** The operator behind a transport: the first URL of an http transport or of a fallback over several. */
export function transportSource(t: Transport): DecisionSource {
  type Inst = { value?: { url?: unknown; transports?: Inst[] } };
  const first = (x: Inst): string | null => {
    if (typeof x.value?.url === 'string') return x.value.url;
    for (const c of x.value?.transports ?? []) {
      const u = first(c);
      if (u) return u;
    }
    return null;
  };
  try {
    const url = first(t({ retryCount: 0 }) as Inst);
    if (url) return sourceOf(url);
  } catch {
    // A custom transport may need a chain to start; it is then named as such.
  }
  return { label: 'custom RPC', url: null };
}

export function sourceOf(url: string): DecisionSource {
  let host = url;
  try {
    host = new URL(url).hostname;
  } catch {
    return { label: url, url };
  }
  if (host === 'xlayer.drpc.org' || host.endsWith('.drpc.org')) return { label: 'dRPC', url };
  if (host === 'rpc.xlayer.tech' || host === 'xlayerrpc.okx.com' || host.endsWith('.okx.com')) {
    return { label: 'OKX', url };
  }
  if (host === '127.0.0.1' || host === 'localhost' || host === '[::1]') return { label: 'local node', url };
  return { label: host, url };
}

const BY_CODE = new Map<number, StateName>(Object.entries(STATE_CODES).map(([k, v]) => [v, k as StateName]));
const stateOf = (code: number): DecisionState => ({ code, name: BY_CODE.get(code) ?? null });
const outOf = (code: number): DecisionOut => ({
  code,
  alarm: (code & OUT_FLAGS.alarm) !== 0,
  cancel: (code & OUT_FLAGS.cancel) !== 0,
  release: (code & OUT_FLAGS.release) !== 0,
});

const firstByte = (b: Hex): number => (b.length >= 4 ? Number.parseInt(b.slice(2, 4), 16) : 0);

function wordOf(b: Hex): number {
  const x = b.slice(2);
  let w = 0;
  for (let i = 0; i < 3 && i * 2 < x.length; i++) w |= Number.parseInt(x.slice(i * 2, i * 2 + 2), 16) << (8 * i);
  return w;
}

function malformed(what: string): AtropyleError {
  return new AtropyleError('RPC_UNAVAILABLE', { message: `The trace RPC returned a malformed trace (${what}).` });
}

function checkFrame(f: unknown, depth: number): CallFrame {
  if (depth > 1024) throw malformed('too deep');
  const x = f as Partial<CallFrame> | null;
  if (!x || typeof x !== 'object' || typeof x.type !== 'string' || typeof x.from !== 'string') {
    throw malformed('frame');
  }
  if (typeof x.input !== 'string' || !HEX_RE.test(x.input)) throw malformed('input');
  if (x.output !== undefined && (typeof x.output !== 'string' || !HEX_RE.test(x.output))) throw malformed('output');
  if (x.calls !== undefined && !Array.isArray(x.calls)) throw malformed('calls');
  for (const c of x.calls ?? []) checkFrame(c, depth + 1);
  return x as CallFrame;
}

interface Found {
  frame: CallFrame;
  entry: CallFrame | null;
  /** Some frame from the root to the step call reverted, or the vault was entered by a STATICCALL. */
  reverted: boolean;
}

/** The step() calls to `cpu` from outside it, in execution order, each with the frame that entered its vault. */
export function findStepCalls(root: CallFrame, cpu: Address): Found[] {
  const found: Found[] = [];
  const walk = (f: CallFrame, path: CallFrame[]) => {
    const isStep =
      (f.type === 'STATICCALL' || f.type === 'CALL') &&
      f.to !== undefined &&
      sameAddress(f.to, cpu) &&
      !sameAddress(f.from, cpu) &&
      f.input.toLowerCase().startsWith(STEP_SELECTOR);
    if (isStep) {
      // The vault called step() from its own context (a delegatecall keeps address(this)), so f.from is the vault.
      let entry: CallFrame | null = null;
      for (let i = path.length - 1; i >= 0; i--) {
        const p = path[i];
        if (p.type !== 'DELEGATECALL' && p.type !== 'CALLCODE' && p.to !== undefined && sameAddress(p.to, f.from)) {
          entry = p;
          break;
        }
      }
      const reverted = [...path, f].some((p) => p.error !== undefined) || entry?.type === 'STATICCALL';
      found.push({ frame: f, entry, reverted });
      return;
    }
    for (const c of f.calls ?? []) walk(c, [...path, f]);
  };
  walk(root, []);
  return found;
}

/** The vault action of an entry calldata, in the terms of applyAction; null for a call applyAction cannot follow. */
function actionOf(data: Hex): { name: string; action: VaultAction | 'status' | null } {
  let call: ReturnType<typeof decodeFunctionData<typeof vaultAbi>>;
  try {
    call = decodeFunctionData({ abi: vaultAbi, data });
  } catch {
    return { name: '', action: null };
  }
  const name = call.functionName;
  switch (call.functionName) {
    case 'checkIn':
    case 'poke':
    case 'distribute':
      return { name, action: { type: call.functionName } };
    case 'setHeirs':
      return { name, action: { type: 'setHeirs', heirs: [] } };
    case 'setAssets':
      return { name, action: { type: 'setAssets', assets: [] } };
    case 'setGuardians':
      return {
        name,
        action: { type: 'setGuardians', guardians: [...call.args[0]], k: call.args[1], recoveryEnabled: call.args[2] },
      };
    case 'setTiming': {
      const t = call.args[0];
      return {
        name,
        action: {
          type: 'setTiming',
          timing: { period: Number(t.period), threshold: Number(t.threshold), window: Number(t.window) },
        },
      };
    }
    case 'attestDeath':
      return { name, action: { type: 'attestDeath', on: call.args[0] } };
    case 'voteRecovery':
      return { name, action: { type: 'voteRecovery', target: call.args[0] } };
    case 'status':
      return { name, action: 'status' };
    default:
      return { name, action: null };
  }
}

const NONE: DecisionSeen = { state: null, inputs: null, next: null, out: null };

function failed(e: unknown, sources: DecisionSource[], blockNumber: bigint | null, what: string): DecisionCheck {
  const err = isAtropyleError(e) ? e : decodeError(e);
  if (err.code === 'RPC_DISAGREEMENT') {
    return {
      status: 'mismatch',
      sources,
      blockNumber,
      seen: NONE,
      differs: ['operators'],
      note: `The operators returned different answers for ${what}.`,
      error: err.code,
    };
  }
  return {
    status: 'skipped',
    sources,
    blockNumber,
    seen: NONE,
    differs: [],
    // The code and its fixed sentence only: an unknown error's message is RPC text, which is untrusted.
    note: `${what} could not be read (${err.code}): ${ERROR_INFO[err.code].message}`,
    error: err.code,
  };
}

function compare(
  seen: DecisionSeen,
  want: { state: number; inputs: number; next: number; out: number },
): { differs: string[] } {
  const differs: string[] = [];
  if (seen.state !== null && seen.state !== want.state) differs.push('state');
  if (seen.inputs !== null && seen.inputs !== want.inputs) {
    const a = unpackInputs(seen.inputs);
    const b = unpackInputs(want.inputs);
    for (const f of INPUT_FIELDS) if (a[f.name] !== b[f.name]) differs.push(`inputs.${f.name}`);
  }
  if (seen.next !== null && seen.next !== want.next) differs.push('next');
  if (seen.out !== null && seen.out !== want.out) differs.push('out');
  return { differs };
}

/** The policy events a vault emits for one applied decision, in the order _advance emits them. */
function expectedEvents(state: number, next: number, out: number): string[] {
  const e: string[] = [];
  if (out & OUT_FLAGS.alarm) e.push(`AlarmRaised:${next}`);
  if (out & OUT_FLAGS.cancel) e.push('AlarmCancelled');
  if (out & OUT_FLAGS.release) e.push(`Released:${next}`);
  if (next !== state) e.push(`StateChanged:${state}:${next}`);
  return e;
}

const POLICY_EVENTS = new Set(['AlarmRaised', 'AlarmCancelled', 'Released', 'StateChanged']);

function policyEventsOf(logs: readonly Log[]): Map<string, string[]> {
  const byVault = new Map<string, string[]>();
  for (const l of logs) {
    let ev: ReturnType<typeof decodeEventLog<typeof vaultAbi>>;
    try {
      ev = decodeEventLog({ abi: vaultAbi, data: l.data, topics: l.topics });
    } catch {
      continue;
    }
    if (!POLICY_EVENTS.has(ev.eventName)) continue;
    const a = ev.args as { from?: number; to?: number; state?: number };
    const key =
      ev.eventName === 'StateChanged'
        ? `StateChanged:${a.from}:${a.to}`
        : ev.eventName === 'AlarmCancelled'
          ? 'AlarmCancelled'
          : `${ev.eventName}:${a.state}`;
    const k = l.address.toLowerCase();
    byVault.set(k, [...(byVault.get(k) ?? []), key]);
  }
  return byVault;
}

function verdictOf(c: DecisionChecks, vaultOfDeployment: boolean): Decision['verdict'] {
  const all = [c.state, c.ethCall, c.receipt, c.recompute];
  if (all.some((x) => x.status === 'mismatch')) return 'mismatch';
  return vaultOfDeployment && all.every((x) => x.status === 'ok') ? 'confirmed' : 'partial';
}

async function traceOf(tracer: PublicClient, tx: Hash): Promise<CallFrame> {
  let raw: unknown;
  try {
    raw = await tracer.request({
      method: 'debug_traceTransaction',
      params: [tx, { tracer: 'callTracer' }],
    } as never);
  } catch (e) {
    const code = e instanceof BaseError ? (e.walk() as { code?: number }).code : undefined;
    if (code === -32601 || code === -32004) {
      throw new AtropyleError('RPC_UNAVAILABLE', {
        message: 'The trace RPC does not answer debug_traceTransaction.',
        cause: e,
      });
    }
    throw decodeError(e);
  }
  if (raw === null || raw === undefined) {
    throw new AtropyleError('INVALID_OPTIONS', {
      message: 'The trace RPC knows no transaction with this hash.',
      details: { tx },
    });
  }
  return checkFrame(raw, 0);
}

/**
 * Explains every decision of the policy circuit in transaction `tx`: the step() calls the trace shows, each decoded
 * (state, 23 input bits, next state, output flags, gas) and checked four ways against sources other than the trace:
 * the vault state at block N-1 rebuilt into inputs, eth_call of the same step() at block N-1 on every verification
 * operator, the receipt's events, and this SDK's simulator. Says nothing about how the vault then splits the assets.
 */
export async function traceDecision(env: DecisionEnv, txHash: string): Promise<DecisionTrace> {
  if (typeof txHash !== 'string' || !HASH_RE.test(txHash)) {
    throw new AtropyleError('INVALID_OPTIONS', {
      message: 'A transaction hash is 0x followed by 64 hex characters.',
      details: { tx: String(txHash) },
    });
  }
  const tx = txHash.toLowerCase() as Hash;
  const { ctx, sources } = env;
  const { client, deployment } = ctx;
  let receipt: Awaited<ReturnType<PublicClient['getTransactionReceipt']>>;
  try {
    receipt = await client.getTransactionReceipt({ hash: tx });
  } catch (e) {
    if (e instanceof BaseError && e.name === 'TransactionReceiptNotFoundError') {
      throw new AtropyleError('INVALID_OPTIONS', {
        message: `No mined transaction with this hash on chain ${deployment.chainId}.`,
        details: { tx },
        cause: e,
      });
    }
    throw decodeError(e);
  }
  const blockNumber = receipt.blockNumber;
  const before = blockNumber - 1n;
  const [root, block] = await Promise.all([traceOf(env.tracer, tx), client.getBlock({ blockNumber })]);
  const cpu = getAddress(deployment.cpu);
  const steps = findStepCalls(root, cpu);
  const applied = receipt.status === 'success';
  const receiptEvents = policyEventsOf(receipt.logs);
  const consumed = new Map<string, number>();
  const seenVaults = new Set<string>();
  const touched = new Map<string, Promise<boolean>>();
  const touchedInBlock = (vault: Address) => {
    const k = vault.toLowerCase();
    let p = touched.get(k);
    if (!p) {
      p = client
        .getLogs({ address: vault, fromBlock: blockNumber, toBlock: blockNumber })
        .then((logs) => logs.some((l) => (l.transactionIndex ?? 0) < receipt.transactionIndex));
      touched.set(k, p);
    }
    return p;
  };

  const decisions: Decision[] = [];
  for (const [index, s] of steps.entries()) {
    let decoded: { policyId: bigint; state: number; inputs: number; next: number; out: number };
    try {
      const call = decodeFunctionData({ abi: cpuAbi, data: s.frame.input as Hex });
      if (call.functionName !== 'step') continue;
      const [policyId, stateBytes, inputBytes] = call.args as readonly [bigint, Hex, Hex];
      if (s.frame.output === undefined || s.frame.error !== undefined) continue;
      const [nextBytes, outBytes] = decodeFunctionResult({
        abi: cpuAbi,
        functionName: 'step',
        data: s.frame.output as Hex,
      }) as readonly [Hex, Hex];
      decoded = {
        policyId,
        state: firstByte(stateBytes),
        inputs: wordOf(inputBytes),
        next: firstByte(nextBytes),
        out: firstByte(outBytes),
      };
    } catch {
      continue;
    }
    const vault = getAddress(s.frame.from);
    const entryData = (s.entry?.input ?? '0x') as Hex;
    const { name, action } = actionOf(entryData);
    const isApplied = applied && !s.reverted && action !== 'status';
    const caller = getAddress(s.entry?.from ?? receipt.from);
    const want = decoded;
    const vkey = vault.toLowerCase();
    const earlierInTx = seenVaults.has(vkey);
    seenVaults.add(vkey);

    const stateCheck = async (): Promise<{ check: DecisionCheck; touchedBefore: boolean }> => {
      let touchedBefore = earlierInTx;
      if (!touchedBefore) {
        try {
          touchedBefore = await touchedInBlock(vault);
        } catch (e) {
          return { check: failed(e, sources.state, before, `The logs of block ${blockNumber}`), touchedBefore };
        }
      }
      if (touchedBefore) {
        return {
          touchedBefore,
          check: {
            status: 'skipped',
            sources: sources.state,
            blockNumber: before,
            seen: NONE,
            differs: [],
            note: earlierInTx
              ? 'An earlier call in this transaction changed the vault, so its state at the previous block is not what this decision read. The inputs come from the trace alone.'
              : `Another transaction in block ${blockNumber} touched the vault before this one, so its state at block ${before} is not what this decision read. The inputs come from the trace alone.`,
            error: null,
          },
        };
      }
      if (action === null) {
        return {
          touchedBefore,
          check: {
            status: 'skipped',
            sources: sources.state,
            blockNumber: before,
            seen: NONE,
            differs: [],
            note: 'The vault call is not one this SDK can follow, so the inputs were not rebuilt.',
            error: null,
          },
        };
      }
      let s0: EvalState;
      let drill: boolean;
      try {
        const snap = await readSnapshot(ctx, vault, before);
        s0 = evalStateOf(snap);
        drill = snap.config.drill;
      } catch (e) {
        return { check: failed(e, sources.state, before, `The vault state at block ${before}`), touchedBefore };
      }
      let step: Applied | null;
      try {
        step =
          action === 'status'
            ? { next: s0, alive: false, candidate: null }
            : applyAction(s0, action, caller, block.timestamp, drill);
      } catch {
        step = null;
      }
      if (step === null) {
        return {
          touchedBefore,
          check: {
            status: 'mismatch',
            sources: sources.state,
            blockNumber: before,
            seen: { ...NONE, state: s0.state },
            differs: ['call'],
            note: `From the state at block ${before}, this ${name || 'call'} by ${caller} would not ask the circuit anything, yet the trace shows it did.`,
            error: null,
          },
        };
      }
      let inputs: number;
      try {
        inputs = packInputs(
          deriveInputs(step.next, block.timestamp, { alive: step.alive, candidate: step.candidate ?? null }),
        );
      } catch {
        inputs = -1;
      }
      const seen: DecisionSeen = { state: s0.state, inputs, next: null, out: null };
      const { differs } = compare(seen, want);
      return {
        touchedBefore,
        check: {
          status: differs.length === 0 ? 'ok' : 'mismatch',
          sources: sources.state,
          blockNumber: before,
          seen,
          differs,
          note:
            differs.length === 0
              ? `The vault state at block ${before}, with the time of block ${blockNumber}, gives the same state and the same 23 input bits.`
              : `The vault state at block ${before} gives different ${differs.join(', ')} than the trace.`,
          error: null,
        },
      };
    };

    const ethCallCheck = async (): Promise<DecisionCheck> => {
      try {
        const { data } = await env.quorum.call({ to: cpu, data: s.frame.input as Hex, blockNumber: before });
        const [n, o] = decodeFunctionResult({ abi: cpuAbi, functionName: 'step', data: data ?? '0x' }) as readonly [
          Hex,
          Hex,
        ];
        const seen: DecisionSeen = { state: null, inputs: null, next: firstByte(n), out: firstByte(o) };
        const { differs } = compare(seen, want);
        const ops = sources.ethCall.length;
        return {
          status: differs.length === 0 ? 'ok' : 'mismatch',
          sources: sources.ethCall,
          blockNumber: before,
          seen,
          differs,
          note:
            differs.length === 0
              ? `step() asked again at block ${before} with the same bytes: ${ops === 1 ? 'the operator gives' : ops === 2 ? 'both operators give' : `all ${ops} operators give`} the same next state and outputs.`
              : `step() asked again at block ${before} gives a different ${differs.join(', ')}.`,
          error: null,
        };
      } catch (e) {
        return failed(e, sources.ethCall, before, `step() at block ${before}`);
      }
    };

    const receiptCheck = (): DecisionCheck => {
      if (!isApplied) {
        return {
          status: 'skipped',
          sources: sources.state,
          blockNumber,
          seen: NONE,
          differs: [],
          note:
            action === 'status'
              ? 'This step() came from a read of status(), so the vault emitted nothing for it.'
              : 'The call reverted, so the receipt holds no event for it.',
          error: null,
        };
      }
      const all = receiptEvents.get(vkey) ?? [];
      const at = consumed.get(vkey) ?? 0;
      const expect = expectedEvents(want.state, want.next, want.out);
      const got = all.slice(at, at + expect.length);
      consumed.set(vkey, at + expect.length);
      const sc = got.find((g) => g.startsWith('StateChanged:'));
      const seen: DecisionSeen = {
        state: sc ? Number(sc.split(':')[1]) : null,
        inputs: null,
        next: sc ? Number(sc.split(':')[2]) : null,
        out: null,
      };
      const same = got.length === expect.length && got.every((g, i) => g === expect[i]);
      return {
        status: same ? 'ok' : 'mismatch',
        sources: sources.state,
        blockNumber,
        seen,
        differs: same ? [] : ['event'],
        note: same
          ? expect.length === 0
            ? 'The state did not change and the receipt holds no policy event for it, as expected.'
            : `The receipt holds ${expect.map((x) => x.split(':')[0]).join(', ')} with the same states.`
          : `The receipt events (${got.join(', ') || 'none'}) differ from what the trace implies (${expect.join(', ') || 'none'}).`,
        error: null,
      };
    };

    const recomputeCheck = async (): Promise<DecisionCheck> => {
      const src: DecisionSource[] = [{ label: 'this SDK', url: null }];
      try {
        const engine = await env.engineFor(cpu, decoded.policyId);
        const r = engine.step(want.state, unpackInputs(want.inputs));
        const seen: DecisionSeen = { state: null, inputs: null, next: r.next, out: r.out };
        const { differs } = compare(seen, want);
        const what = engine.kind === 'netlist' ? 'The on-chain netlist, simulated here,' : 'The reference model';
        return {
          status: differs.length === 0 ? 'ok' : 'mismatch',
          sources: src,
          blockNumber: null,
          seen,
          differs,
          note:
            differs.length === 0
              ? `${what} gives the same next state and outputs for these inputs.`
              : `${what} gives a different ${differs.join(', ')} for these inputs.`,
          error: null,
        };
      } catch (e) {
        return failed(e, src, null, 'The policy netlist');
      }
    };

    const receiptResult = receiptCheck();
    const [st, ethCall, recompute, registered] = await Promise.all([
      stateCheck(),
      ethCallCheck(),
      recomputeCheck(),
      isRegistered(ctx, vault, blockNumber).catch(() => null),
    ]);
    const checks: DecisionChecks = { state: st.check, ethCall, receipt: receiptResult, recompute };
    const matchesDeployment = decoded.policyId === deployment.policyId;
    decisions.push({
      index,
      vault,
      caller,
      call: { function: name || null, selector: entryData.slice(0, 10) as Hex },
      applied: isApplied,
      cpu,
      policyId: decoded.policyId,
      matchesDeployment,
      registered,
      state: stateOf(want.state),
      next: stateOf(want.next),
      out: outOf(want.out),
      inputs: describeInputs(want.inputs),
      flags: decisionFlags(want.inputs),
      gas: BigInt(s.frame.gasUsed ?? '0x0'),
      touchedBefore: st.touchedBefore,
      checks,
      verdict: verdictOf(checks, matchesDeployment && registered === true),
    });
  }
  // Renumber: frames that were not a decodable step() were skipped.
  decisions.forEach((d, i) => {
    d.index = i;
  });
  return {
    tx,
    chainId: deployment.chainId,
    blockNumber,
    blockTimestamp: block.timestamp,
    transactionIndex: receipt.transactionIndex,
    status: receipt.status,
    from: getAddress(receipt.from),
    to: receipt.to ? getAddress(receipt.to) : null,
    sources,
    decisions,
    confirmed: decisions.length > 0 && decisions.every((d) => d.verdict === 'confirmed'),
  };
}
