// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getAddress, keccak256, toBytes } from 'viem';
import { describe, expect, it } from 'vitest';
import { amountIn, recordView, utcClock } from '../../src/home/record';
import { STEP_KINDS, type Witness, witnessOf } from '../../src/home/witness';

/** The committed file as text: what scripts/witness.ts wrote with JSON.stringify, and what the page imports. */
const TEXT = readFileSync(fileURLToPath(new URL('../../src/content/witness.json', import.meta.url)), 'utf8');
const RAW = JSON.parse(TEXT) as Witness;
const clone = (): Witness => JSON.parse(TEXT) as Witness;
/** `{}` is the "no record" value (src/home/witness.ts): the file's story is then not checked, its absence is. */
const EMPTY = TEXT === '{}\n';

const DEC = /^(0|[1-9]\d*)$/;
const HASH = /^0x[0-9a-f]{64}$/;
const HEX = /^0x([0-9a-f]{2})*$/;
const checksummed = (a: string) => getAddress(a) === a;

describe('src/content/witness.json (spec §18.4.3 T7b, R18.6)', () => {
  it('is a record the scene tells, or `{}`: no record, so no scene and no link', () => {
    if (EMPTY) expect(recordView(RAW, 196)).toBeNull();
    else expect(recordView(RAW, 196)).not.toBeNull();
  });
});

describe.skipIf(EMPTY)('the committed record (spec §18.4.3 T7b, R18.6)', () => {
  it('is JSON.stringify output: two-space indent, one final newline, no template left over', () => {
    expect(TEXT).toBe(`${JSON.stringify(RAW, null, 2)}\n`);
  });

  it('has the schema: decimal strings, checksummed addresses, kinds in order, a block hash and logs per step', () => {
    expect(witnessOf(RAW)).not.toBeNull();
    expect(RAW.v).toBe(1);
    expect(RAW.chainId).toBe(196);
    for (const a of [RAW.vault, RAW.owner, RAW.keeper ?? RAW.owner]) expect(checksummed(a), a).toBe(true);
    expect(DEC.test(RAW.readTo)).toBe(true);
    for (const h of RAW.heirs) {
      expect(checksummed(h.address)).toBe(true);
      expect(DEC.test(h.bps) && DEC.test(h.txCount)).toBe(true);
      expect(typeof h.team).toBe('boolean');
    }
    expect(RAW.heirs.reduce((n, h) => n + Number(h.bps), 0)).toBe(10_000);
    for (const a of RAW.assets) {
      expect(checksummed(a.token)).toBe(true);
      expect(DEC.test(a.index)).toBe(true);
      expect(a.decimals === null || DEC.test(a.decimals)).toBe(true);
      // The chain's words sit in their own block, and nowhere else in the asset.
      expect(Object.keys(a).sort()).toEqual(['decimals', 'index', 'token', 'untrusted']);
      expect(Object.keys(a.untrusted).sort()).toEqual(['name', 'symbol']);
    }
    expect(RAW.steps[0].kind).toBe('created');
    let last = 0n;
    for (const s of RAW.steps) {
      expect(STEP_KINDS).toContain(s.kind);
      expect(HASH.test(s.tx) && HASH.test(s.blockHash), s.tx).toBe(true);
      expect(DEC.test(s.block) && DEC.test(s.at), s.tx).toBe(true);
      expect(BigInt(s.block)).toBeGreaterThanOrEqual(last);
      expect(BigInt(s.block)).toBeLessThanOrEqual(BigInt(RAW.readTo));
      last = BigInt(s.block);
      expect(checksummed(s.sender)).toBe(true);
      expect(s.logs.length, s.tx).toBeGreaterThan(0);
      for (const l of s.logs) {
        expect(checksummed(l.address)).toBe(true);
        expect(l.topics.length).toBeGreaterThan(0);
        for (const t of l.topics) expect(HASH.test(t)).toBe(true);
        expect(HEX.test(l.data) && DEC.test(l.logIndex)).toBe(true);
      }
      for (const v of Object.values(s.fields)) expect(typeof v).toBe('string');
      for (const p of s.payments) {
        expect(checksummed(p.to) && DEC.test(p.assetIndex)).toBe(true);
        expect(p.amount === null || DEC.test(p.amount)).toBe(true);
      }
    }
    // Never a raw number for a bigint: every number in the file is the version or the chain id.
    const numbers = [...TEXT.matchAll(/:\s*(-?\d[\d.e+-]*)\s*[,\n}]/g)].map((m) => Number(m[1]));
    expect(numbers.sort()).toEqual([1, 196]);
  });

  it("holds the logs that back each step's kind: VaultCreated, Approval, StateChanged and the heir's Transfer", () => {
    const topic = (sig: string) => keccak256(toBytes(sig));
    const has = (i: number, sig: string) => RAW.steps[i].logs.some((l) => l.topics[0] === topic(sig));
    expect(has(1, 'Approval(address,address,uint256)')).toBe(true);
    expect(has(3, 'Transfer(address,address,uint256)')).toBe(true);
    const transfer = RAW.steps[3].logs.find((l) => l.topics[0] === topic('Transfer(address,address,uint256)'));
    expect(transfer?.address).toBe(RAW.assets[0].token);
    expect(BigInt(transfer?.data ?? '0x0')).toBe(BigInt(RAW.steps[3].payments[0].amount ?? '0'));
    expect(getAddress(`0x${transfer?.topics[2].slice(26)}`)).toBe(RAW.heirs[0].address);
  });

  it('is Drill A on X Layer mainnet, as checked on chain on 29 Nov 2026', () => {
    expect(RAW.vault).toBe('0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD');
    expect(RAW.steps.map((s) => [s.kind, s.block, s.tx.slice(0, 10), s.senderRole])).toEqual([
      ['created', '77144636', '0xdccf6420', 'owner'],
      ['approved', '77144651', '0x6c4def47', 'owner'],
      ['alarm', '77144787', '0xc9685d60', 'keeper'],
      ['released', '77144967', '0x16702040', 'keeper'],
    ]);
    expect(RAW.steps[1].fields.amount).toBe('1100000');
    expect(RAW.steps[3].payments).toEqual([
      { assetIndex: '0', to: '0xe6eE8d62d1f682B3D556726991Be26A699EbC5ba', amount: '1100000' },
    ]);
    expect(RAW.heirs[0]).toMatchObject({ txCount: '0', team: false });
    expect(RAW.keeper).toBe('0x2b1b3E6b62E9798fF5aC6470A341edFb3d882628');
  });
});

describe.skipIf(EMPTY)('recordView (the record scene, src/home/record.ts)', () => {
  it('reads the scene from the file: 331 blocks and 331 s, three knots in order on the thread', () => {
    const v = recordView(RAW, 196);
    expect(v).not.toBeNull();
    if (!v) return;
    expect([v.b0, v.b1]).toEqual([77_144_636n, 77_144_967n]);
    expect(v.span).toBe(331);
    expect([utcClock(v.t0), utcClock(v.t1)]).toEqual(['00:54:32', '01:00:03']);
    expect(v.clock).toEqual({ s0: 54 * 60 + 32, s1: 3600 + 3 });
    expect(v.day).toBe('2026-11-29');
    expect(v.beats.map((b) => [b.key, b.at.block, b.steps.length])).toEqual([
      ['owner', '77144651', 2],
      ['alarm', '77144787', 1],
      ['paid', '77144967', 1],
    ]);
    expect(v.knots.map((k) => k.f)).toEqual([15 / 331, 151 / 331, 1]);
    const lefts = v.knots.map((k) => k.left);
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
    // The payment is at the gate, and the gate where the cover stops before the coda (home.css rec-wipe).
    expect(lefts[2]).toBe(v.gateLeft);
    for (const k of v.knots) expect(k.top).toBeGreaterThan(0);
    expect(v.branches).toEqual([10_000]);
    expect([amountIn(v.payment.amount, v.payment.decimals, 'en'), amountIn(1_234_500_000n, 6, 'vi')]).toEqual([
      '1.1',
      '1.234,5',
    ]);
    expect(v.payment.symbol).toBe(RAW.assets[0].untrusted.symbol);
    // The owner's approval is read from its own Approval, apart from the payment.
    // USD₮0 on X Layer, known by its address: the scene says it is a digital dollar.
    expect(v.approval).toEqual({ amount: 1_100_000n, decimals: 6, symbol: v.payment.symbol, dollar: true });
    expect(v.payment.dollar).toBe(true);
    expect(v.drill).toBe(true);
  });

  it("states the owner's approval, not the payment: a share, no approval, several or unlimited", () => {
    const share = clone();
    share.steps[3].payments[0].amount = '770000';
    const v = recordView(share, 196);
    expect([v?.approval?.amount, v?.payment.amount]).toEqual([1_100_000n, 770_000n]);
    const none = clone();
    none.steps.splice(1, 1);
    expect(recordView(none, 196)?.approval).toBeNull();
    const twice = clone();
    twice.steps.splice(2, 0, { ...twice.steps[1], tx: `0x${'1'.repeat(64)}` });
    expect(recordView(twice, 196)).toBeNull();
    const unlimited = clone();
    unlimited.steps[1].fields.amount = String(2n ** 256n - 1n);
    expect(recordView(unlimited, 196)).toBeNull();
    const elsewhere = clone();
    elsewhere.steps[1].fields.token = getAddress('0x000000000000000000000000000000000000dEaD');
    expect(recordView(elsewhere, 196)).toBeNull();
  });

  it('shows no scene for an empty file, another chain, or a story whose sentences would not hold', () => {
    for (const raw of [null, {}, [], '', { ...clone(), steps: [] }, { ...clone(), v: 2 }]) {
      expect(recordView(raw, 196)).toBeNull();
    }
    expect(recordView(RAW, 31337)).toBeNull();
    const ownerLate = clone();
    ownerLate.steps[3].senderRole = 'owner';
    expect(recordView(ownerLate, 196)).toBeNull();
    const guardian = clone();
    guardian.steps[2].senderRole = 'guardian';
    expect(recordView(guardian, 196)).toBeNull();
    const noAlarm = clone();
    noAlarm.steps.splice(2, 1);
    expect(recordView(noAlarm, 196)).toBeNull();
    const stranger = clone();
    stranger.steps[3].payments[0].to = getAddress('0x000000000000000000000000000000000000dEaD');
    expect(recordView(stranger, 196)).toBeNull();
  });

  it('cleans the symbol read from the chain before it reaches the page', () => {
    const w = clone();
    w.assets[0].untrusted.symbol = 'USD‮x<b>';
    expect(recordView(w, 196)?.payment.symbol).toBe('USDx<b>');
  });
});
