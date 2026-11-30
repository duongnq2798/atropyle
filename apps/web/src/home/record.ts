import type { Lang } from '@/i18n/core';
import { formatAmount } from '@/lib/format';
import { untrusted } from '@/lib/untrusted';
import { courseX, drawnAxis, pctX, pctY, type ThreadAxis, threadSignature, waveY } from '@/thread/geometry';
import { beatsOf, recordFor, type WitnessHeir, type WitnessStep } from './witness';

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
  payment: { amount: bigint; decimals: number | null; symbol: string };
  drill: boolean;
}

const ROLES_NO_ONE = new Set(['keeper', 'anyone']);

const p2 = (n: number) => String(n).padStart(2, '0');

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
 * the payment made to one of the vault's heirs, in an asset of the plan.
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
  const ownerSteps = w.steps.filter((s) => s.senderRole === 'owner' && BigInt(s.block) <= ownerBlock);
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
    payment: {
      amount: BigInt(b.payment.amount),
      decimals: asset.decimals === null ? null : Number(asset.decimals),
      symbol: untrusted(asset.untrusted.symbol, 24).value,
    },
    drill: w.drill,
  };
}
