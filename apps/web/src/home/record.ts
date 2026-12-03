import type { Lang } from '@/i18n/core';
import { formatAmount } from '@/lib/format';
import { untrusted } from '@/lib/untrusted';
import { courseX, drawnAxis, pctX, pctY, type ThreadAxis, threadSignature, waveY } from '@/thread/geometry';
import { beatsOf, recordFor, type WitnessAsset, type WitnessHeir, type WitnessStep } from './witness';

/**
 * The record scene's view of a witness (spec §18.4.3 T7b; WOW plan Pick 1): three knots on the vault's own thread, the
 * block and the chain clock between its creation and the first payment, and the facts each knot states. Every number
 * comes from the witness, so from the chain; recordView returns null for any story it cannot tell truthfully, and the
 * page then shows no scene and no link.
 */

/** The seconds the scene takes to show the chain's time between the creation and the payment (home.css, `--rec-play`). */
export const PLAY_SECONDS = 12;

export type BeatKey = 'owner' | 'alarm' | 'paid';

export interface RecordKnot {
  key: BeatKey;
  /** Share of the played time, 0–1, at which the knot ties: its chain time between the creation and the payment. */
  f: number;
  /** Where it sits on the Thread's box, in percent. */
  left: number;
  top: number;
}

export interface RecordBeat {
  key: BeatKey;
  /** The transactions of the beat, in chain order: the owner's creation and approvals, the alarm, the payment. */
  steps: WitnessStep[];
  /** The step whose block and time the beat is dated by: the owner's last, the alarm, the payment. */
  at: WitnessStep;
}

/** An amount of one asset of the plan: its base units, the token's decimals, and its symbol read from the chain. */
export interface Money {
  amount: bigint;
  decimals: number | null;
  symbol: string;
  /** A digital dollar the scene can name as such: decided by the token's address, never by its symbol. */
  dollar: boolean;
}

/**
 * USD₮0 on X Layer mainnet, one of the factory's fee tokens (`feeTokens` of deployments/xlayer.json): the scene adds
 * "(a digital dollar)" after its amount, for a reader who has never met the symbol.
 */
const DIGITAL_DOLLARS = new Set(['0x779Ded0c9e1022225f8E0630b35a9b54bE713736']);

export interface RecordView {
  vault: string;
  /** Chain time of the creation and of the first payment, unix seconds. */
  t0: bigint;
  t1: bigint;
  /** t1 − t0, in seconds. */
  span: number;
  b0: bigint;
  b1: bigint;
  /** Seconds of the UTC day at t0 and t1; null when the story crosses midnight (the clock then stands still). */
  clock: { s0: number; s1: number } | null;
  /** YYYY-MM-DD, UTC, of the creation. */
  day: string;
  axis: ThreadAxis;
  branches: number[];
  /** Where the Thread's gate stands, in percent of its box: the payment's moment. */
  gateLeft: number;
  knots: RecordKnot[];
  beats: RecordBeat[];
  owner: string;
  keeper: string | null;
  heir: WitnessHeir;
  /** What the owner let the vault move (its one Approval before the alarm), or null when it approved nothing. */
  approval: Money | null;
  /** What the first heir received. */
  payment: Money;
  /** drill() of the vault: its rules run in minutes instead of months, and the scene says so. */
  drill: boolean;
}

const ROLES_NO_ONE = new Set(['keeper', 'anyone']);

/** An approval past this many base units is "unlimited" in all but name: no sentence of the scene can state it. */
const STATED_MAX = 2n ** 128n;

const p2 = (n: number) => String(n).padStart(2, '0');

/** An asset's decimals, and its symbol from the chain, cleaned (untrusted()). */
const unitsOf = (a: WitnessAsset): Omit<Money, 'amount'> => ({
  decimals: a.decimals === null ? null : Number(a.decimals),
  symbol: untrusted(a.untrusted.symbol, 24).value,
  dollar: DIGITAL_DOLLARS.has(a.token),
});

/** hh:mm:ss in UTC. */
export function utcClock(ts: bigint): string {
  const d = new Date(Number(ts) * 1000);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
}

/** An amount in the reader's way: 1.1 in English, 1,1 in Vietnamese (formatCount's grouping). */
export function amountIn(raw: bigint, decimals: number | null, lang: Lang): string {
  const en = formatAmount(raw, decimals);
  return lang === 'vi' ? en.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.')) : en;
}

/**
 * The scene of a witness, or null. Beyond beatsOf (created, the owner falls silent, the alarm, an heir paid), the
 * scene's sentences hold only when the chain says so: no step of the owner after its last one, no guardian in the
 * story, the alarm and the payment sent by the keeper or by anyone else (never the owner: "nobody pressed a button"),
 * the payment made to one of the vault's heirs, in an asset of the plan, and the owner's approval (at most one) of an
 * asset of the plan, by an amount a sentence can state.
 */
export function recordView(raw: unknown, chainId: number): RecordView | null {
  const w = recordFor(raw, chainId);
  if (!w) return null;
  const b = beatsOf(w);
  if (!b) return null;
  const ownerBlock = BigInt(b.owner.block);
  if (w.steps.some((s) => s.senderRole === 'owner' && BigInt(s.block) > ownerBlock)) return null;
  if (w.steps.some((s) => s.senderRole === 'guardian')) return null;
  if (!ROLES_NO_ONE.has(b.alarm.senderRole) || !ROLES_NO_ONE.has(b.paid.senderRole)) return null;
  const heir = w.heirs.find((h) => h.address === b.payment.to);
  const asset = w.assets.find((a) => a.index === b.payment.assetIndex);
  if (!heir || !asset) return null;
  const ownerSteps = w.steps.filter((s) => s.senderRole === 'owner' && BigInt(s.block) <= ownerBlock);
  const approvals = ownerSteps.filter((s) => s.kind === 'approved');
  if (approvals.length > 1) return null;
  let approval: Money | null = null;
  if (approvals.length === 1) {
    const { token, amount } = approvals[0].fields;
    const approved = w.assets.find((a) => a.token === token);
    if (!approved || !amount || !/^(0|[1-9]\d*)$/.test(amount) || BigInt(amount) >= STATED_MAX) return null;
    approval = { amount: BigInt(amount), ...unitsOf(approved) };
  }

  const t0 = BigInt(b.start.at);
  const t1 = BigInt(b.paid.at);
  const span = Number(t1 - t0);
  if (!(span > 0)) return null;
  const day0 = t0 / 86_400n;
  const clock = day0 === t1 / 86_400n ? { s0: Number(t0 % 86_400n), s1: Number(t1 % 86_400n) } : null;

  const axis: ThreadAxis = { from: t0, to: t1, now: t1, releaseAt: t1 };
  const drawn = drawnAxis(axis);
  const sig = threadSignature(w.vault);
  const place = (key: BeatKey, step: WitnessStep): RecordKnot => {
    const t = BigInt(step.at);
    const x = courseX(t, drawn);
    return { key, f: Number(t - t0) / span, left: pctX(x), top: pctY(waveY(x, sig)) };
  };
  return {
    vault: w.vault,
    t0,
    t1,
    span,
    b0: BigInt(b.start.block),
    b1: BigInt(b.paid.block),
    clock,
    day: new Date(Number(t0) * 1000).toISOString().slice(0, 10),
    axis,
    branches: w.heirs.map((h) => Number(h.bps)),
    gateLeft: pctX(courseX(t1, drawn)),
    knots: [place('owner', b.owner), place('alarm', b.alarm), place('paid', b.paid)],
    beats: [
      { key: 'owner', steps: ownerSteps, at: b.owner },
      { key: 'alarm', steps: [b.alarm], at: b.alarm },
      { key: 'paid', steps: [b.paid], at: b.paid },
    ],
    owner: w.owner,
    keeper: w.keeper,
    heir,
    approval,
    payment: { amount: BigInt(b.payment.amount), ...unitsOf(asset) },
    drill: w.drill,
  };
}
