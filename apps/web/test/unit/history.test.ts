import type { VaultEvent } from '@atropyle/sdk';
import type { Hex } from 'viem';
import { describe, expect, it, vi } from 'vitest';
import { HISTORY_BLOCKS } from '../../src/flows/impl/heir';
import {
  blockAt,
  HISTORY_RECENT,
  HISTORY_TIMES,
  type HistoryPage,
  type HistoryTx,
  historyFirst,
  historyMoments,
  historyOf,
  historyTxs,
  historyWindow,
  joinRanges,
  movedBetween,
} from '../../src/flows/impl/history';
import { fixtureDeployment, PEOPLE } from './fixtures';

const ZERO = '0x0000000000000000000000000000000000000000';
const hashOf = (n: number): Hex => `0x${n.toString(16).padStart(64, '0')}`;
const ev = (
  name: string,
  args: Record<string, unknown>,
  blockNumber: bigint,
  logIndex: number,
  hash: Hex,
): VaultEvent => ({
  address: PEOPLE.vault,
  name,
  args,
  blockNumber,
  logIndex,
  transactionHash: hash,
});

describe('vault history', () => {
  it('makes one entry per transaction, newest first, and keeps what the circuit decided', () => {
    const txs = historyTxs([
      ev('Alive', { at: 1_000n }, 10n, 0, hashOf(1)),
      ev('ConfigUpdated', { what: 2 }, 11n, 0, hashOf(2)),
      // A poke: the alarm and the circuit's decision, in one transaction.
      ev('AlarmRaised', { state: 1, target: ZERO }, 12n, 0, hashOf(3)),
      ev('StateChanged', { from: 0, to: 1 }, 12n, 1, hashOf(3)),
      ev('RecoveryVoted', { guardian: PEOPLE.g1, target: PEOPLE.heirB }, 13n, 0, hashOf(4)),
      ev('RecoveryVoted', { guardian: PEOPLE.g2, target: ZERO }, 13n, 1, hashOf(5)),
      ev('Released', { state: 5, target: ZERO }, 14n, 0, hashOf(6)),
      ev('StateChanged', { from: 1, to: 5 }, 14n, 1, hashOf(6)),
      ev('Distributed', { assetIndex: 0n, to: PEOPLE.heirA, amountOrId: 5n }, 15n, 0, hashOf(7)),
      ev('TransferFailed', { assetIndex: 1n, to: PEOPLE.heirB, amountOrId: 0n }, 15n, 1, hashOf(7)),
      ev('Distributed', { assetIndex: 2n, to: PEOPLE.heirA, amountOrId: 1n }, 15n, 2, hashOf(7)),
      ev('Unknown', {}, 16n, 0, hashOf(8)),
    ]);
    // The transaction with only an unknown event is left out.
    expect(txs.map((x) => x.hash)).toEqual([7, 6, 5, 4, 3, 2, 1].map(hashOf));
    expect(txs[0]).toMatchObject({ rows: [{ kind: 'transfers', sent: 2, failed: 1 }], decided: [], at: null });
    expect(txs[1]).toMatchObject({
      rows: [{ kind: 'release', state: 'releasedInherit', target: null }],
      decided: [{ from: 'grace', to: 'releasedInherit' }],
    });
    expect(txs[2].rows).toEqual([{ logIndex: 1, kind: 'vote', guardian: PEOPLE.g2, target: null }]);
    expect(txs[3].rows).toEqual([{ logIndex: 0, kind: 'vote', guardian: PEOPLE.g1, target: PEOPLE.heirB }]);
    expect(txs[4]).toMatchObject({
      rows: [{ kind: 'alarm', state: 'grace', target: null }],
      decided: [{ from: 'active', to: 'grace' }],
    });
    expect(txs[5].rows).toEqual([{ logIndex: 0, kind: 'config', part: 'guardians' }]);
    // Alive carries its own time: no block read is needed for it.
    expect(txs[6]).toMatchObject({ rows: [{ kind: 'checkIn' }], at: 1_000n });
  });

  it('keeps a transaction whose only known event is the circuit deciding', () => {
    const [tx] = historyTxs([ev('StateChanged', { from: 1, to: 0 }, 20n, 3, hashOf(9))]);
    expect(tx).toMatchObject({ rows: [], decided: [{ from: 'grace', to: 'active' }], logIndex: 3 });
  });

  it('reads one window, at most HISTORY_TIMES block times, and stops at the floor', async () => {
    const events = vi.fn(async (_range: { fromBlock: bigint; toBlock: bigint }) =>
      Array.from({ length: HISTORY_TIMES + 5 }, (_, i) =>
        ev('ConfigUpdated', { what: 1 }, 20_000n + BigInt(i), 0, hashOf(i + 1)),
      ),
    );
    const getBlock = vi.fn(async ({ blockNumber }: { blockNumber: bigint }) => ({ timestamp: blockNumber * 2n }));
    const atro = { vault: () => ({ events }), publicClient: { getBlock, getBlockNumber: async () => 25_000n } };

    const first = await historyWindow(atro as never, PEOPLE.vault, null, 100n);
    expect(events).toHaveBeenCalledWith({ fromBlock: 25_000n - HISTORY_BLOCKS, toBlock: 25_000n });
    expect(first).toMatchObject({ fromBlock: 15_000n, toBlock: 25_000n, more: true });
    expect(getBlock).toHaveBeenCalledTimes(HISTORY_TIMES);
    expect(first.txs.filter((x) => x.at !== null)).toHaveLength(HISTORY_TIMES);
    expect(first.txs[0]).toMatchObject({ blockNumber: 20_044n, at: 40_088n });
    expect(first.txs.at(-1)).toMatchObject({ blockNumber: 20_000n, at: null });

    const last = await historyWindow(atro as never, PEOPLE.vault, first.fromBlock - 1n, 10_000n);
    expect(events).toHaveBeenLastCalledWith({ fromBlock: 10_000n, toBlock: 14_999n });
    expect(last.more).toBe(false);
  });

  it('hands the next window its floor, and counts its ranges as they land', async () => {
    const events = vi.fn(async (o: { onProgress?: (done: number, total: number) => void }) => {
      o.onProgress?.(1, 100);
      return [];
    });
    const atro = { vault: () => ({ events }), publicClient: { getBlock: vi.fn() } };
    const onProgress = vi.fn();
    const page = await historyWindow(atro as never, PEOPLE.vault, 50_000n, 45_000n, onProgress);
    expect(page).toMatchObject({ fromBlock: 45_000n, toBlock: 50_000n, more: false, floor: 45_000n, txs: [] });
    expect(onProgress).toHaveBeenCalledWith(1, 100);
  });

  it('finds the last change of state between two reads, in the blocks after the first read', async () => {
    const events = vi.fn(async (_range: { fromBlock: bigint; toBlock: bigint }) => [
      // Out of order on purpose: the newest decision wins, by block then log index.
      ev('StateChanged', { from: 1, to: 5 }, 105n, 1, hashOf(2)),
      ev('AlarmRaised', { state: 1, target: ZERO }, 103n, 0, hashOf(1)),
      ev('StateChanged', { from: 0, to: 1 }, 103n, 1, hashOf(1)),
      ev('Released', { state: 5, target: ZERO }, 105n, 0, hashOf(2)),
    ]);
    const atro = { vault: () => ({ events }) };
    expect(await movedBetween(atro as never, PEOPLE.vault, 100n, 110n)).toEqual({ to: 'releasedInherit', block: 105n });
    expect(events).toHaveBeenCalledWith({ fromBlock: 101n, toBlock: 110n });

    events.mockResolvedValueOnce([ev('Alive', { at: 1n }, 104n, 0, hashOf(3))]);
    expect(await movedBetween(atro as never, PEOPLE.vault, 100n, 110n)).toBeNull();
    // No newer block: no read at all.
    events.mockClear();
    expect(await movedBetween(atro as never, PEOPLE.vault, 110n, 110n)).toBeNull();
    expect(events).not.toHaveBeenCalled();
  });
});

describe('the first page of the history: the latest blocks and the moments the vault keeps', () => {
  it('places a time at one block a second back from a known block, within the chain', () => {
    const head = { number: 10_000n, timestamp: 11_000n };
    expect(blockAt(head, 10_500n)).toBe(9_500n);
    expect(blockAt(head, 11_000n)).toBe(10_000n);
    // A time past the head (a status read a moment later) is the head; one before the chain, its first block.
    expect(blockAt(head, 11_005n)).toBe(10_000n);
    expect(blockAt(head, 5n)).toBe(0n);
  });

  it('clips the ranges to the span, sorts them and joins those that overlap or touch', () => {
    expect(
      joinRanges(
        [
          [700n, 799n],
          [50n, 149n],
          [140n, 199n],
          [200n, 250n],
          [1n, 0n],
          [950n, 1_200n],
          [2_000n, 2_100n],
        ],
        100n,
        999n,
      ),
    ).toEqual([
      [100n, 250n],
      [700n, 799n],
      [950n, 999n],
    ]);
    expect(joinRanges([], 0n, 10n)).toEqual([]);
  });

  it('reads the creation time of a Drill only: the end of its life less 7 days', () => {
    const s = { lastAlive: 900_000n, alarmAt: 900_100n, releasedAt: null };
    expect(historyMoments({ ...s, expiresAt: 1_504_800n })).toEqual({ ...s, created: 900_000n });
    expect(historyMoments({ ...s, expiresAt: null })).toEqual({ ...s, created: null });
  });

  // Block n was made at second n + 1 000, except that blocks before 9 000 are 7 seconds behind that pace.
  const timeOf = (n: bigint) => n + 1_000n - (n < 9_000n ? 7n : 0n);
  const FACTORY = fixtureDeployment().factory;
  const vaultTopic = `0x${PEOPLE.vault.slice(2).toLowerCase().padStart(64, '0')}`;

  function chain(list: VaultEvent[], factoryLogs: { blockNumber: bigint; hash: Hex; vault?: string }[]) {
    const events = vi.fn(async ({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) =>
      list.filter((e) => e.blockNumber >= fromBlock && e.blockNumber <= toBlock),
    );
    const getBlock = vi.fn(async (o?: { blockNumber: bigint }) =>
      o ? { number: o.blockNumber, timestamp: timeOf(o.blockNumber) } : { number: 10_000n, timestamp: 11_000n },
    );
    const getLogs = vi.fn(async ({ fromBlock, toBlock }: { address: string; fromBlock: bigint; toBlock: bigint }) =>
      factoryLogs
        .filter((l) => l.blockNumber >= fromBlock && l.blockNumber <= toBlock)
        .map((l) => ({
          blockNumber: l.blockNumber,
          transactionHash: l.hash,
          // VaultCreated(owner indexed, vault indexed, ...): the vault is the third topic.
          topics: ['0xaa', `0x${'0'.repeat(64)}`, l.vault ?? vaultTopic],
        })),
    );
    const atro = { vault: () => ({ events }), publicClient: { getBlock, getLogs }, deployment: fixtureDeployment() };
    return { atro: atro as never, events, getBlock, getLogs };
  }

  it('reads the latest blocks, then a window around each moment, and finds the creation in the factory', async () => {
    const { atro, events, getBlock, getLogs } = chain(
      [
        ev('Alive', { at: timeOf(5_000n) }, 5_000n, 3, hashOf(1)),
        // Never read by this page: no moment is near it.
        ev('ConfigUpdated', { what: 1 }, 6_000n, 0, hashOf(6)),
        ev('AlarmRaised', { state: 1, target: ZERO }, 7_000n, 0, hashOf(2)),
        ev('StateChanged', { from: 0, to: 1 }, 7_000n, 1, hashOf(2)),
        ev('Released', { state: 5, target: ZERO }, 8_000n, 0, hashOf(3)),
        ev('StateChanged', { from: 1, to: 5 }, 8_000n, 1, hashOf(3)),
        ev('Distributed', { assetIndex: 0n, to: PEOPLE.heirA, amountOrId: 5n }, 8_000n, 2, hashOf(3)),
        // The keeper's next distribute, a minute later: inside the window after the release.
        ev('Distributed', { assetIndex: 1n, to: PEOPLE.heirA, amountOrId: 1n }, 8_100n, 0, hashOf(4)),
        ev('Attested', { guardian: PEOPLE.g1, on: true }, 9_800n, 0, hashOf(5)),
      ],
      [
        { blockNumber: 5_000n, hash: hashOf(1) },
        // Another vault created nearby.
        { blockNumber: 5_010n, hash: hashOf(9), vault: `0x${'7'.repeat(64)}` },
      ],
    );
    const page = await historyFirst(
      atro,
      PEOPLE.vault,
      { created: null, lastAlive: timeOf(5_000n), alarmAt: timeOf(7_000n), releasedAt: timeOf(8_000n) },
      100n,
    );
    // The latest blocks first, then each moment, its estimate moved by the one block read there.
    expect(events.mock.calls.map(([o]) => [o.fromBlock, o.toBlock])).toEqual([
      [10_000n - HISTORY_RECENT + 1n, 10_000n],
      [4_950n, 5_049n],
      [6_950n, 7_049n],
      [7_950n, 8_149n],
    ]);
    expect(getBlock).toHaveBeenCalledWith({ blockNumber: 4_993n });
    expect(getLogs).toHaveBeenCalledExactlyOnceWith({ address: FACTORY, fromBlock: 4_950n, toBlock: 5_049n });
    expect(page.txs.map((x) => x.hash)).toEqual([5, 4, 3, 2, 1].map(hashOf));
    expect(page.txs.at(-1)).toMatchObject({ rows: [{ logIndex: 3, kind: 'created' }], at: timeOf(5_000n) });
    // A vault releases once: its time is the status's, with no block read; the others are read.
    expect(page.txs[2]).toMatchObject({ rows: [{ kind: 'release' }, { kind: 'transfers' }], at: timeOf(8_000n) });
    expect(getBlock).not.toHaveBeenCalledWith({ blockNumber: 8_000n });
    expect(page.txs.map((x) => x.at)).toEqual([9_800n, 8_100n, 8_000n, 7_000n, 5_000n].map(timeOf));
    expect(page).toMatchObject({ fromBlock: 9_701n, toBlock: 10_000n, more: true, floor: 5_000n });
  });

  it('reads a moment once, none in the latest blocks, and ends at a creation they hold', async () => {
    const { atro, events, getBlock } = chain(
      [ev('Alive', { at: timeOf(9_900n) }, 9_900n, 0, hashOf(1))],
      [{ blockNumber: 9_900n, hash: hashOf(1) }],
    );
    // A Drill not checked in since its creation: two moments, one time.
    const at = timeOf(9_900n);
    const page = await historyFirst(
      atro,
      PEOPLE.vault,
      { created: at, lastAlive: at, alarmAt: null, releasedAt: null },
      1n,
    );
    expect(events).toHaveBeenCalledOnce();
    // Only the head: the estimate is close enough inside the latest blocks.
    expect(getBlock).toHaveBeenCalledExactlyOnceWith();
    expect(page.txs).toMatchObject([{ rows: [{ kind: 'created' }] }]);
    expect(page).toMatchObject({ more: false, floor: 9_900n });
  });

  it('keeps the factory block as the floor when the factory cannot be read, and the creation a check-in', async () => {
    const { atro, getLogs } = chain([ev('Alive', { at: timeOf(9_900n) }, 9_900n, 0, hashOf(1))], []);
    getLogs.mockRejectedValueOnce(new Error('over rate limit'));
    const at = timeOf(9_900n);
    const page = await historyFirst(
      atro,
      PEOPLE.vault,
      { created: null, lastAlive: at, alarmAt: null, releasedAt: null },
      1n,
    );
    expect(page.txs).toMatchObject([{ rows: [{ kind: 'checkIn' }] }]);
    expect(page).toMatchObject({ more: true, floor: 1n });
  });

  it('shows a transaction two pages read once, newest first across the pages', () => {
    const tx = (n: number, block: bigint, kind: 'checkIn' | 'created' = 'checkIn'): HistoryTx => ({
      hash: hashOf(n),
      blockNumber: block,
      logIndex: 0,
      at: null,
      rows: [{ logIndex: 0, kind }],
      decided: [],
    });
    const page = (txs: HistoryTx[]): HistoryPage => ({ txs, fromBlock: 0n, toBlock: 0n, more: false, floor: 0n });
    // The first page holds the latest blocks and a moment far below; the next window lands between them.
    const all = historyOf([page([tx(3, 900n), tx(1, 100n, 'created')]), page([tx(2, 500n), tx(1, 100n)])]);
    expect(all.map((x) => x.hash)).toEqual([3, 2, 1].map(hashOf));
    // The first reading wins: it knew the creation.
    expect(all[2].rows[0].kind).toBe('created');
  });
});
