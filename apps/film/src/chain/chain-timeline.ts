import WITNESS from '../../../web/src/content/witness.json';
import { progress } from '../loom/timeline';

/**
 * The chain sequence of the film: Drill A as X Layer recorded it, read only from the web app's witness.json (written
 * read-only from mainnet receipts by apps/web/scripts/witness.ts). The thread advances with the real blocks: the
 * vault is made, the keeper's poke raises the alarm (a heartbeat), and 1.1 USD₮0 goes from the owner to the heir.
 */
export const CHAIN_FRAMES = 270;
/** The 331 s of chain time run across these frames (6 s): "331 s, shown in 6". */
export const RUN: [number, number] = [24, 204];
/** The payment pulse, owner → heir. */
export const PULSE: [number, number] = [198, 218];
/** The payment's tx hash types itself out. */
export const TYPE: [number, number] = [204, 236];
/** "Nobody pressed a button.", under the voice saying it (7.25 s into the scene in the v3 cut). */
export const LAST_LINE: [number, number] = [212, 228];
/** Frame where the thread's head reaches a knot: the sound of the alarm's heartbeat goes there. */
export function knotFrame(at: number): number {
  return RUN[0] + ((RUN[1] - RUN[0]) * (at - START)) / SPAN;
}

export type KnotKind = 'created' | 'alarm' | 'released';

export interface Knot {
  kind: KnotKind;
  tx: string;
  block: number;
  /** Unix seconds of the block. */
  at: number;
  sender: string;
  senderRole: string;
}

const pick = (kind: KnotKind): Knot => {
  const s = WITNESS.steps.find((x) => x.kind === kind);
  if (!s) throw new Error(`witness.json has no ${kind} step`);
  return { kind, tx: s.tx, block: Number(s.block), at: Number(s.at), sender: s.sender, senderRole: s.senderRole };
};

export const KNOTS: readonly Knot[] = [pick('created'), pick('alarm'), pick('released')];
export const START = KNOTS[0].at;
export const SPAN = KNOTS[2].at - KNOTS[0].at;

const released = WITNESS.steps.find((x) => x.kind === 'released');
const payment = released?.payments[0];
const asset = WITNESS.assets.find((a) => a.index === payment?.assetIndex);
if (!payment || !asset) throw new Error('witness.json has no payment in its released step');
/** What reached the heir: 1100000 at 6 decimals = 1.1. The symbol is chain text, from the `untrusted` block. */
export const PAYMENT = {
  to: payment.to,
  amount: Number(payment.amount) / 10 ** Number(asset.decimals),
  symbol: asset.untrusted.symbol,
} as const;
export const OWNER = WITNESS.owner;
export const VAULT = WITNESS.vault;
export const HEIR_TX_COUNT = Number(WITNESS.heirs[0].txCount);

/** Seconds of chain time since the vault was made, at `frame`. */
export function chainSeconds(frame: number): number {
  return Math.round(SPAN * progress(frame, RUN));
}

/** The block at `frame`: the recorded block at each knot, linear between two knots. */
export function blockAt(frame: number): number {
  const at = START + chainSeconds(frame);
  for (let i = 1; i < KNOTS.length; i++) {
    const a = KNOTS[i - 1];
    const b = KNOTS[i];
    if (at <= b.at) return Math.round(a.block + ((b.block - a.block) * (at - a.at)) / (b.at - a.at));
  }
  return KNOTS[KNOTS.length - 1].block;
}

/** UTC clock time hh:mm:ss at `frame`. */
export function clockAt(frame: number): string {
  return new Date((START + chainSeconds(frame)) * 1000).toISOString().slice(11, 19);
}

/** The characters of the payment's tx hash typed by `frame`. */
export function typedHash(frame: number): string {
  const tx = KNOTS[2].tx;
  return tx.slice(0, Math.round(tx.length * progress(frame, TYPE)));
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
