import {
  type CircuitSource,
  compile,
  listRefs,
  type PolicyInputs,
  type Program,
  packInputs,
  type RefTarget,
  refStep,
  stepBytes,
} from '@atropyle/circuits';
import type { Address } from 'viem';
import { AtropyleError } from '../errors';

export type EngineKind = 'netlist' | 'model';

export interface PolicyEngine {
  readonly kind: EngineKind;
  step(state: number, inputs: PolicyInputs): { next: number; out: number };
}

/** The reference model. Only used when the CPU exposes no netlist (devnet MockPolicyCPU). */
export function modelEngine(): PolicyEngine {
  return { kind: 'model', step: (s, i) => refStep(s, i) };
}

/** Runs the compiled on-chain netlist with the exact NetlistVM bit layout. */
export function programEngine(program: Program): PolicyEngine {
  if (program.nIn !== 23 || program.nOut !== 3 || program.nState !== 3) {
    throw new AtropyleError('POLICY_MISMATCH', {
      message: `The policy circuit has shape ${program.nIn}/${program.nOut}/${program.nState}; expected 23/3/3.`,
    });
  }
  return {
    kind: 'netlist',
    step(state, inputs) {
      const w = packInputs(inputs);
      const r = stepBytes(
        program,
        Uint8Array.of(state & 7),
        Uint8Array.of(w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff),
      );
      return { next: r.next[0] & 7, out: r.out[0] & 7 };
    },
  };
}

export interface NetlistSource {
  netlist(id: bigint): Promise<Uint8Array>;
  info(id: bigint): Promise<{ nIn: number; nOut: number }>;
}

export interface FetchedPolicy {
  program: Program;
  /** Every netlist that was fetched, keyed by circuit id (policy included). */
  netlists: Map<bigint, Uint8Array>;
}

const MAX_CIRCUITS = 8;

function mismatch(message: string, cause?: unknown): AtropyleError {
  return new AtropyleError('POLICY_MISMATCH', { message, cause });
}

function refsOf(bytes: Uint8Array): RefTarget[] {
  try {
    return listRefs(bytes);
  } catch (e) {
    throw mismatch(`A policy netlist is malformed: ${(e as Error).message}.`, e);
  }
}

/**
 * Fetches the policy netlist and every REF target on the same CPU, then compiles. null = no netlist.
 * Errors thrown by `src` (RPC failures) pass through untouched: only a netlist that was read and is wrong is a
 * POLICY_MISMATCH, never a flaky connection.
 */
export async function fetchPolicyProgram(
  cpu: Address,
  policyId: bigint,
  src: NetlistSource,
): Promise<FetchedPolicy | null> {
  // The policy and its shape are read together, in one round trip. The REF targets are then read one at a time: with
  // the deployed policy (two REFs) that is three rounds in all, no more than the vault page's own reads take beside it
  // (block number, state, tokens; src/chain/impl/vault.ts of the web app), so reading them at once would make no page
  // faster and would cost bytes in a site at its size budget. (A comment here, not in the JSDoc: the build keeps JSDoc
  // in dist, and the SDK has a size budget of its own, packages/sdk/.size-limit.json.)
  // The devnet's mock CPU, the one without a netlist, answers circuitInfo too (contracts/test/mocks/PolicyModel.sol).
  const [root, info] = await Promise.all([src.netlist(policyId), src.info(policyId)]);
  if (root.length === 0) return null;
  const cpuKey = cpu.toLowerCase();
  const netlists = new Map<bigint, Uint8Array>([[policyId, root]]);
  const shapes = new Map<bigint, { nIn: number; nOut: number }>();
  const queue: Uint8Array[] = [root];
  while (queue.length > 0) {
    for (const ref of refsOf(queue.shift() as Uint8Array)) {
      if (ref.cpu !== cpuKey) throw mismatch(`A REF points to another CPU (${ref.cpu}).`);
      if (netlists.has(ref.id)) continue;
      if (netlists.size >= MAX_CIRCUITS) throw mismatch('The policy references too many sub-circuits.');
      const bytes = await src.netlist(ref.id);
      netlists.set(ref.id, bytes);
      shapes.set(ref.id, { nIn: ref.nIn, nOut: ref.nOut });
      queue.push(bytes);
    }
  }
  const resolve = (c: string, id: bigint): CircuitSource => {
    const bytes = netlists.get(id);
    const shape = shapes.get(id);
    if (!bytes || !shape || c.toLowerCase() !== cpuKey) throw new Error(`unresolved REF ${id}`);
    return { bytes, ...shape };
  };
  try {
    return { program: compile({ bytes: root, nIn: info.nIn, nOut: info.nOut }, resolve), netlists };
  } catch (e) {
    throw mismatch(`The on-chain policy netlist could not be compiled: ${(e as Error).message}.`, e);
  }
}
