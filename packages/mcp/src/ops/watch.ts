import {
  type AtropyleClient,
  AtropyleError,
  decodeError,
  formatDuration,
  type StateName,
  stateName,
  type Timeline,
  type TimelineEvent,
  timelineOf,
  toAddress,
  type VaultEvent,
  type VaultSnapshot,
} from '@atropyle/sdk';
import type { Address, Hex } from 'viem';
import { explainStatus, iso, plural } from './explain';
import { WATCH_DEFAULT_INTERVAL, WATCH_DEFAULT_TIMEOUT, type WatchVaultInput } from './inputs';
import { vaultWarnings } from './read';
import { type WatchVaultOutput, WatchVaultOutputSchema } from './schemas';
import { finish } from './untrusted';

/** At most this many getLogs ranges to catch up on when `fromBlock` lies in the past. */
export const WATCH_MAX_CATCH_UP_RANGES = 20;
/** Pause between two catch-up ranges: the public X Layer RPCs serve about 4 calls a second. */
const CATCH_UP_PAUSE_MS = 400;

export interface WatchTick {
  elapsed: number;
  timeout: number;
  toBlock: bigint;
  message: string;
}
export interface WatchHooks {
  /** After each poll; the MCP server turns it into a progress notification. */
  onTick?: (t: WatchTick) => void;
  /** Ends the watch early, as a timeout. */
  signal?: AbortSignal;
  /** For tests: a clock in milliseconds and a sleep. */
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(t);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const t = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
}

function blockArg(v: string | number | undefined): bigint | undefined {
  if (v === undefined) return undefined;
  try {
    return BigInt(v);
  } catch {
    throw new AtropyleError('INVALID_OPTIONS', { message: 'fromBlock must be a block number.' });
  }
}

/** A state code from an event argument; null when the code is none of the five states. */
function stateOf(v: unknown): StateName | null {
  try {
    return stateName(Number(v));
  } catch {
    return null;
  }
}

/** The first event the timeline predicts after `now`. */
function nextAfter(t: Timeline, now: bigint): TimelineEvent | null {
  return t.events.find((e) => e.at > now) ?? null;
}

const KIND_TEXT: Record<TimelineEvent['kind'], string> = {
  alarm: 'the alarm',
  release: 'the release',
  drillExpiry: 'the end of the Drill',
};

function nextText(n: TimelineEvent | null, now: bigint): string {
  if (n === null) return 'Nothing else is scheduled.';
  return `Next, if nobody acts: ${KIND_TEXT[n.kind]} at ${iso(n.at)} (in ${formatDuration(n.at - now)}), ${n.from} -> ${n.state}.`;
}

function summaryOf(o: {
  vault: Address;
  outcome: WatchVaultOutput['outcome'];
  snap: VaultSnapshot;
  events: VaultEvent[];
  transitions: { from: StateName; to: StateName }[];
  decisionTx: Hex | null;
  next: TimelineEvent | null;
  now: bigint;
  waited: number;
  fromBlock: bigint;
  toBlock: bigint;
  resume: bigint;
}): string {
  const s = o.snap.status;
  const now = `It is now ${s.state}${s.pending !== s.state ? `, and a move to ${s.pending} is due` : ''}${s.expired ? ' (the Drill has expired)' : ''}.`;
  if (o.outcome === 'event') {
    const names = [...new Set(o.events.map((e) => e.name))].join(', ');
    const first = o.events[0];
    const moved = o.transitions.map((t) => `${t.from} -> ${t.to}`).join(', then ');
    const decided = o.decisionTx
      ? ` The policy circuit decided ${moved}: atropyle_explain_decision with tx ${o.decisionTx} shows why.`
      : '';
    return `Vault ${o.vault}: ${plural(o.events.length, 'event')} (${names}) from block ${first.blockNumber}, tx ${first.transactionHash}.${decided} ${now} ${nextText(o.next, o.now)}`;
  }
  if (o.outcome === 'due') {
    const what = s.expired
      ? `The Drill expired at ${iso(s.expiresAt)}: nothing can be released any more.`
      : `A deadline passed: the policy now allows ${s.state} -> ${s.pending}. A poke from anyone but the owner records it.`;
    return `Vault ${o.vault}: ${what} ${s.expired ? '' : nextText(o.next, o.now)}`.trim();
  }
  const blocks = o.toBlock < o.fromBlock ? 'no new block' : `blocks ${o.fromBlock} to ${o.toBlock}`;
  return `Nothing happened to vault ${o.vault} in ${o.waited} s (${blocks}). ${now} ${nextText(o.next, o.now)} Watch again with fromBlock ${o.resume} to miss nothing.`;
}

/**
 * Waits for the next event of a vault, a deadline that passes, or the timeout, so an agent can wait for a vault
 * without holding a key or polling it in full. One poll
 * reads the latest block, plus one getLogs of the new blocks when there are any; deadlines come from the timeline,
 * so waiting for one costs no RPC call. The vault is read in full only at the start and at the end.
 */
export async function watchVault(
  atro: AtropyleClient,
  input: WatchVaultInput,
  hooks: WatchHooks = {},
): Promise<WatchVaultOutput> {
  const vault = toAddress(input.vault, 'vault');
  const timeout = input.timeout ?? WATCH_DEFAULT_TIMEOUT;
  const interval = (input.interval ?? WATCH_DEFAULT_INTERVAL) * 1000;
  const clock = hooks.now ?? Date.now;
  const sleep = hooks.sleep ?? defaultSleep;
  const started = clock();
  const deadline = started + timeout * 1000;
  const handle = atro.vault(vault);
  const range = BigInt(atro.deployment.logsBlockRange);

  const first = await handle.snapshot();
  const engine = await atro.engineFor(first.binding.cpu, first.binding.policyId);
  const before = first.status;
  const fromBlock = blockArg(input.fromBlock) ?? before.blockNumber + 1n;
  const behind = before.blockNumber - fromBlock + 1n;
  if (behind > range * BigInt(WATCH_MAX_CATCH_UP_RANGES)) {
    throw new AtropyleError('INVALID_OPTIONS', {
      message: `fromBlock is ${behind} blocks behind the latest block; watch catches up on at most ${range * BigInt(WATCH_MAX_CATCH_UP_RANGES)}.`,
      hint: 'Read the vault with atropyle_get_vault (or `atropyle status`) and watch from the latest block.',
      details: { fromBlock: fromBlock.toString(), latest: before.blockNumber.toString() },
    });
  }

  let head = { number: before.blockNumber, timestamp: before.blockTimestamp };
  let cursor = fromBlock;
  let due = nextAfter(timelineOf(engine, first, head.timestamp), head.timestamp);
  let last: VaultSnapshot = first;
  let outcome: WatchVaultOutput['outcome'] = 'timeout';
  let events: VaultEvent[] = [];
  let polls = 0;

  for (;;) {
    // New blocks, one getLogs range at a time.
    while (cursor <= head.number && events.length === 0) {
      const to = cursor + range - 1n < head.number ? cursor + range - 1n : head.number;
      events = await handle.events({ fromBlock: cursor, toBlock: to });
      cursor = to + 1n;
      if (events.length === 0 && cursor <= head.number) await sleep(CATCH_UP_PAUSE_MS, hooks.signal);
    }
    if (events.length > 0) {
      outcome = 'event';
      last = await handle.snapshot({ blockNumber: cursor - 1n });
      break;
    }
    // A deadline of the timeline passed: read the vault once to confirm the move is allowed now.
    if (due !== null && head.timestamp >= due.at) {
      last = await handle.snapshot({ blockNumber: head.number });
      const s = last.status;
      if (s.pending !== before.pending || s.expired !== before.expired) {
        outcome = 'due';
        break;
      }
      due = nextAfter(timelineOf(engine, last, head.timestamp), head.timestamp);
    }
    const elapsed = Math.floor((clock() - started) / 1000);
    const left = deadline - clock();
    hooks.onTick?.({
      elapsed: Math.min(elapsed, timeout),
      timeout,
      toBlock: head.number,
      message: `Watching ${vault}: block ${head.number}, ${Math.max(0, Math.ceil(left / 1000))} s left`,
    });
    if (left <= 0 || hooks.signal?.aborted) break;
    await sleep(Math.min(interval, left), hooks.signal);
    if (hooks.signal?.aborted) break;
    const b = await atro.publicClient.getBlock({ blockTag: 'latest' }).catch((e: unknown) => {
      throw decodeError(e);
    });
    polls++;
    if (b.number > head.number) head = { number: b.number, timestamp: b.timestamp };
  }

  if (outcome === 'timeout' && last.status.blockNumber < head.number) {
    last = await handle.snapshot({ blockNumber: head.number });
  }
  const now = last.status.blockTimestamp;
  const timeline = timelineOf(engine, last, now);
  const next = nextAfter(timeline, now);
  const transitions = events
    .filter((e) => e.name === 'StateChanged')
    .flatMap((e) => {
      const from = stateOf(e.args.from);
      const to = stateOf(e.args.to);
      return from && to ? [{ from, to, transactionHash: e.transactionHash }] : [];
    });
  const decisionTx = transitions.at(-1)?.transactionHash ?? null;
  const lastChecked = outcome === 'event' ? cursor - 1n : head.number;
  const toBlock = lastChecked < fromBlock - 1n ? fromBlock - 1n : lastChecked;
  const resume = outcome === 'event' ? cursor : head.number + 1n;
  const waited = Math.round((clock() - started) / 1000);
  return finish(WatchVaultOutputSchema, {
    vault,
    chainId: atro.deployment.chainId,
    outcome,
    fromBlock,
    toBlock,
    waited,
    polls,
    before: { state: before.state, pending: before.pending, expired: before.expired, blockNumber: before.blockNumber },
    events: events.map((e) => ({
      name: e.name,
      args: e.args,
      blockNumber: e.blockNumber,
      logIndex: e.logIndex,
      transactionHash: e.transactionHash,
    })),
    transitions,
    decisionTx,
    status: last.status,
    timeline,
    next: next === null ? null : { ...next, inSeconds: next.at - now },
    resume: { fromBlock: resume > fromBlock ? resume : fromBlock },
    explanation: explainStatus(last.status, last.config, timeline),
    summary: summaryOf({
      vault,
      outcome,
      snap: last,
      events,
      transitions,
      decisionTx,
      next,
      now,
      waited,
      fromBlock,
      toBlock,
      resume: resume > fromBlock ? resume : fromBlock,
    }),
    warnings: vaultWarnings(last.status, last.config),
  });
}
