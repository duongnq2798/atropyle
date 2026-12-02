import {
  type AtropyleClient,
  DRILL_LIFETIME_SECONDS,
  type StateName,
  stateName,
  type VaultEvent,
  type VaultStatus,
} from '@atropyle/sdk';
import { type Address, getAddress, type Hex, isAddress } from 'viem';
import { type StateChange, stateChanges } from '@/tx/receipt-view';
import { historyFromBlock } from './heir';

/** Block times read per window at most: each is one eth_getBlock; entries past it show their block number. */
export const HISTORY_TIMES = 40;

const CONFIG_PART = { 1: 'heirs', 2: 'guardians', 3: 'timing', 4: 'assets' } as const;
export type ConfigPart = (typeof CONFIG_PART)[keyof typeof CONFIG_PART];

/** One thing a transaction did, in log order. `created`: the Alive of the transaction the factory created the vault in. */
export type HistoryRow = { logIndex: number } & (
  | { kind: 'checkIn' }
  | { kind: 'created' }
  | { kind: 'config'; part: ConfigPart | null }
  | { kind: 'attest'; guardian: Address; on: boolean }
  /** target null: the guardian withdrew their vote. */
  | { kind: 'vote'; guardian: Address; target: Address | null }
  | { kind: 'alarm'; state: StateName | null; target: Address | null }
  | { kind: 'cancel'; byOwner: boolean }
  | { kind: 'release'; state: StateName | null; target: Address | null }
  /** Every Distributed and TransferFailed of the transaction, as one row. */
  | { kind: 'transfers'; sent: number; failed: number }
);

/** What a transaction is known by: its first row, or the circuit's decision when it has no other. */
export type HistoryKind = HistoryRow['kind'] | 'decided';

/** One transaction of the vault (spec §18.4.2 T9): what it did, and what the circuit decided in it. */
export interface HistoryTx {
  hash: Hex;
  blockNumber: bigint;
  /** The first log of the transaction: it orders two transactions of one block. */
  logIndex: number;
  /** Unix seconds; null when the block time was not read. */
  at: bigint | null;
  rows: HistoryRow[];
  /** Each StateChanged(from, to) whose codes name a state: "Decided by the circuit: A → B". */
  decided: StateChange[];
}

export interface HistoryPage {
  txs: HistoryTx[];
  fromBlock: bigint;
  toBlock: bigint;
  /** Older blocks exist above the floor. */
  more: boolean;
  /** No page reads before it: the factory's block, or the vault's creation once the first page found it. */
  floor: bigint;
}

type TransfersRow = Extract<HistoryRow, { kind: 'transfers' }>;

const ZERO = '0x0000000000000000000000000000000000000000';
const addressOf = (v: unknown): Address | null =>
  typeof v === 'string' && isAddress(v, { strict: false }) ? getAddress(v) : null;
const targetOf = (v: unknown): Address | null => {
  const a = addressOf(v);
  return a === null || a === ZERO ? null : a;
};
const stateOf = (v: unknown): StateName | null => {
  if (typeof v !== 'number') return null;
  try {
    return stateName(v);
  } catch {
    return null;
  }
};
const partOf = (v: unknown): ConfigPart | null => (v === 1 || v === 2 || v === 3 || v === 4 ? CONFIG_PART[v] : null);

/** The row of one event; null for StateChanged (it becomes `decided`) and for an event this page does not know. */
function rowOf(e: VaultEvent): HistoryRow | null {
  const a = e.args;
  const logIndex = e.logIndex;
  switch (e.name) {
    case 'Alive':
      return { logIndex, kind: 'checkIn' };
    case 'ConfigUpdated':
      return { logIndex, kind: 'config', part: partOf(a.what) };
    case 'Attested': {
      const guardian = addressOf(a.guardian);
      return guardian && typeof a.on === 'boolean' ? { logIndex, kind: 'attest', guardian, on: a.on } : null;
    }
    case 'RecoveryVoted': {
      const guardian = addressOf(a.guardian);
      return guardian ? { logIndex, kind: 'vote', guardian, target: targetOf(a.target) } : null;
    }
    case 'AlarmRaised':
      return { logIndex, kind: 'alarm', state: stateOf(a.state), target: targetOf(a.target) };
    case 'AlarmCancelled':
      return { logIndex, kind: 'cancel', byOwner: a.byOwner === true };
    case 'Released':
      return { logIndex, kind: 'release', state: stateOf(a.state), target: targetOf(a.target) };
    default:
      return null;
  }
}

const inLogOrder = (x: VaultEvent, y: VaultEvent) =>
  x.blockNumber === y.blockNumber ? x.logIndex - y.logIndex : x.blockNumber < y.blockNumber ? -1 : 1;
const newestFirst = (x: HistoryTx, y: HistoryTx) =>
  x.blockNumber === y.blockNumber ? y.logIndex - x.logIndex : x.blockNumber > y.blockNumber ? -1 : 1;

/**
 * One entry per transaction, newest first; inside it, its rows in log order. A distribute is one row however many
 * transfers it made. A transaction with nothing this page knows how to say is left out.
 */
export function historyTxs(events: readonly VaultEvent[]): HistoryTx[] {
  const groups = new Map<string, { tx: HistoryTx; events: VaultEvent[]; transfers: TransfersRow | null }>();
  for (const e of [...events].sort(inLogOrder)) {
    const key = e.transactionHash.toLowerCase();
    let g = groups.get(key);
    if (!g) {
      g = {
        tx: {
          hash: e.transactionHash,
          blockNumber: e.blockNumber,
          logIndex: e.logIndex,
          at: null,
          rows: [],
          decided: [],
        },
        events: [],
        transfers: null,
      };
      groups.set(key, g);
    }
    g.events.push(e);
    if (e.name === 'Distributed' || e.name === 'TransferFailed') {
      const ok = e.name === 'Distributed';
      if (g.transfers) {
        if (ok) g.transfers.sent += 1;
        else g.transfers.failed += 1;
      } else {
        g.transfers = { logIndex: e.logIndex, kind: 'transfers', sent: ok ? 1 : 0, failed: ok ? 0 : 1 };
        g.tx.rows.push(g.transfers);
      }
      continue;
    }
    const row = rowOf(e);
    if (row) g.tx.rows.push(row);
    // Alive carries its own time: no block read is needed for it.
    if (e.name === 'Alive' && typeof e.args.at === 'bigint') g.tx.at = e.args.at;
  }
  const txs: HistoryTx[] = [];
  for (const g of groups.values()) {
    const decided = stateChanges(g.events);
    if (g.tx.rows.length > 0 || decided.length > 0) txs.push({ ...g.tx, decided });
  }
  return txs.sort(newestFirst);
}

type HistoryClient = Pick<AtropyleClient, 'vault' | 'publicClient' | 'deployment'>;

/** Fills `at` from `times`, then for the newest HISTORY_TIMES blocks still without one; a failed read leaves null. */
async function withTimes(atro: HistoryClient, txs: HistoryTx[], times = new Map<bigint, bigint>()) {
  const blocks = [...new Set(txs.filter((x) => x.at === null && !times.has(x.blockNumber)).map((x) => x.blockNumber))];
  const read = await Promise.allSettled(
    blocks.slice(0, HISTORY_TIMES).map((blockNumber) => atro.publicClient.getBlock({ blockNumber })),
  );
  read.forEach((r, i) => {
    if (r.status === 'fulfilled') times.set(blocks[i], r.value.timestamp);
  });
  return txs.map((x) => (x.at === null ? { ...x, at: times.get(x.blockNumber) ?? null } : x));
}

/**
 * The transactions of one window of HISTORY_BLOCKS blocks ending at `toBlock` (the latest block when null), never
 * before `floor`. Block times are read for the newest HISTORY_TIMES blocks that need one; a failed read leaves `at` null.
 * `onProgress` counts the eth_getLogs of the window as they land.
 */
export async function historyWindow(
  atro: HistoryClient,
  vault: Address,
  toBlock: bigint | null,
  floor: bigint,
  onProgress?: (done: number, total: number) => void,
): Promise<HistoryPage> {
  const to = toBlock ?? (await atro.publicClient.getBlockNumber());
  const fromBlock = historyFromBlock(to, floor);
  const txs = historyTxs(await atro.vault(vault).events({ fromBlock, toBlock: to, onProgress }));
  return { txs: await withTimes(atro, txs), fromBlock, toBlock: to, more: fromBlock > floor, floor };
}

/** Blocks of the first page that end at the latest block: 5 minutes, 3 eth_getLogs on a 100-block node. */
export const HISTORY_RECENT = 300n;
/** Blocks read on each side of a moment the vault keeps: one eth_getLogs of 100 blocks. */
const AROUND = 50n;
/** The keeper distributes within a minute or two of a release, often in the same transaction: 100 more blocks. */
const AFTER_RELEASE = 100n;

/** The times (unix seconds) the vault keeps of its own moments, each a place in its history worth reading first. */
export interface HistoryMoments {
  lastAlive: bigint;
  alarmAt: bigint | null;
  releasedAt: bigint | null;
  /** Known only for a Drill, which expires DRILL_LIFETIME_SECONDS after its creation. */
  created: bigint | null;
}

export function historyMoments(
  s: Pick<VaultStatus, 'lastAlive' | 'alarmAt' | 'releasedAt' | 'expiresAt'>,
): HistoryMoments {
  return {
    lastAlive: s.lastAlive,
    alarmAt: s.alarmAt,
    releasedAt: s.releasedAt,
    created: s.expiresAt === null ? null : s.expiresAt - BigInt(DRILL_LIFETIME_SECONDS),
  };
}

/** The block of time `t`, counted back from `ref` at one block a second (X Layer's pace), within [0, ref]. */
export function blockAt(ref: { number: bigint; timestamp: bigint }, t: bigint): bigint {
  // Bigints: Math.min and Math.max do not take them.
  if (t >= ref.timestamp) return ref.number;
  const b = ref.number - (ref.timestamp - t);
  return b < 0n ? 0n : b;
}

/** The ranges clipped to [lo, hi], in block order, those that overlap or touch joined into one. */
export function joinRanges(ranges: readonly (readonly [bigint, bigint])[], lo: bigint, hi: bigint) {
  const out: [bigint, bigint][] = [];
  const clipped = ranges
    .map(([f, t]): [bigint, bigint] => [f < lo ? lo : f, t > hi ? hi : t])
    .filter(([f, t]) => f <= t)
    .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  for (const [f, t] of clipped) {
    const last = out.at(-1);
    if (last && f <= last[1] + 1n) {
      if (t > last[1]) last[1] = t;
    } else out.push([f, t]);
  }
  return out;
}

/**
 * The first page: the latest HISTORY_RECENT blocks, and the blocks around each moment the vault keeps a time for
 * (a Drill's creation, the last check-in, the alarm, the release). A moment is placed at one block a second back from
 * the latest block, then moved by what one eth_getBlock there says, so the page costs a dozen calls where a window of
 * HISTORY_BLOCKS costs 100 eth_getLogs. The later pages (historyWindow) read every block below `fromBlock`, never below
 * the vault's creation once this page found it.
 */
export async function historyFirst(
  atro: HistoryClient,
  vault: Address,
  m: HistoryMoments,
  floor: bigint,
): Promise<HistoryPage> {
  const head = await atro.publicClient.getBlock();
  const to = head.number;
  const recent = to - HISTORY_RECENT + 1n;
  const fromBlock = recent > floor ? recent : floor;
  const times = new Map([[to, head.timestamp]]);
  const moments: [bigint | null, bigint][] = [
    [m.created, 0n],
    [m.lastAlive, 0n],
    [m.alarmAt, 0n],
    [m.releasedAt, AFTER_RELEASE],
  ];
  const around: [bigint, bigint][] = [];
  await Promise.all(
    moments.map(async ([t, after], i) => {
      // A moment read already: a vault whose owner has not checked in since its creation.
      if (t === null || moments.findIndex(([u]) => u === t) < i) return;
      let b = blockAt(head, t);
      // The latest blocks are read whole, and the estimate is close enough there for the factory's blocks below.
      if (b < fromBlock) {
        try {
          const got = await atro.publicClient.getBlock({ blockNumber: b });
          times.set(b, got.timestamp);
          b += t - got.timestamp;
        } catch {
          // The estimate stands: while the chain keeps its pace, the blocks around it still hold the moment.
        }
      }
      around[i] = [b - AROUND, b + AROUND - 1n + after];
    }),
  );
  // One range after the other: the public RPCs refuse a burst of more than about 10 calls.
  const events: VaultEvent[] = [];
  for (const [f, t] of [[fromBlock, to], ...joinRanges(around.filter(Boolean), floor, fromBlock - 1n)]) {
    events.push(...(await atro.vault(vault).events({ fromBlock: f, toBlock: t })));
  }
  // The factory's VaultCreated around the earliest moment (a Drill's creation, else the last check-in): found when the
  // owner has not checked in since the creation. Then the creation is the floor, and a failed read only leaves it out.
  let created: Hex | null = null;
  let start = floor;
  const topic = `0x${vault.slice(2).toLowerCase().padStart(64, '0')}`;
  try {
    for (const [f, t] of joinRanges([around[0] ?? around[1]], floor, to)) {
      const log = (
        await atro.publicClient.getLogs({ address: atro.deployment.factory, fromBlock: f, toBlock: t })
      ).find((l) => l.topics[2]?.toLowerCase() === topic);
      if (log) [created, start] = [log.transactionHash, log.blockNumber];
    }
  } catch {
    // The creation stays a check-in, and the factory's block the floor.
  }
  const txs = historyTxs(events).map((x): HistoryTx => {
    const first = x.rows[0];
    if (x.hash === created && first?.kind === 'checkIn') {
      return { ...x, rows: [{ logIndex: first.logIndex, kind: 'created' }, ...x.rows.slice(1)] };
    }
    // A vault releases once, at releasedAt.
    return x.at === null && x.rows.some((r) => r.kind === 'release') ? { ...x, at: m.releasedAt } : x;
  });
  return { txs: await withTimes(atro, txs, times), fromBlock, toBlock: to, more: fromBlock > start, floor: start };
}

/** The pages as one history, newest first: a transaction two pages read (a moment, then its window) shows once. */
export function historyOf(pages: readonly HistoryPage[]): HistoryTx[] {
  const seen = new Map<string, HistoryTx>();
  for (const p of pages) for (const x of p.txs) if (!seen.has(x.hash)) seen.set(x.hash, x);
  return [...seen.values()].sort(newestFirst);
}

/**
 * The last change of state in blocks (from, to], and the block that carried it: how the vault page names the block of
 * a poke it did not send (a keeper, another visitor), seen between two of its reads (spec §18.4.2 T9). The page calls
 * it only when the span fits one eth_getLogs (deployment.logsBlockRange); null when no StateChanged is there.
 */
export async function movedBetween(
  atro: Pick<AtropyleClient, 'vault'>,
  vault: Address,
  from: bigint,
  to: bigint,
): Promise<{ to: StateName; block: bigint } | null> {
  if (to <= from) return null;
  const events = [...(await atro.vault(vault).events({ fromBlock: from + 1n, toBlock: to }))].sort(inLogOrder);
  let last: { to: StateName; block: bigint } | null = null;
  for (const e of events) {
    const c = stateChanges([e]).at(-1);
    if (c) last = { to: c.to, block: e.blockNumber };
  }
  return last;
}
