/**
 * The witness (spec §18.4.3 Task 7b, R18.6): one real vault on X Layer mainnet, step by step, as
 * scripts/witness.ts read it from the chain and wrote it to src/content/witness.json with JSON.stringify. Every
 * bigint is a decimal string, every address is checksummed, and text the chain returned (a token's name and symbol)
 * sits in an `untrusted` block that the page renders only inside [data-untrusted]. Only server components read it:
 * the home page's record scene (record-scene.tsx) and the hero's link to it.
 *
 * `{}` is the file's "no record" value: write it to pull the scene (a Drill that did not happen, a story to retell).
 * The site then builds with no scene and no hero link, and every test that reads the file checks that instead.
 */

/** What a step did, from the events of its transaction (scripts/witness.ts, kindOf). */
export const STEP_KINDS = [
  'created',
  'approved',
  'checkedIn',
  'alarm',
  'cancelled',
  'confirmed',
  'released',
  'delivered',
  'other',
] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** Who sent the step's transaction: the vault's owner, one of its guardians, the team's keeper, or anyone else. */
export const SENDER_ROLES = ['owner', 'guardian', 'keeper', 'anyone'] as const;
export type SenderRole = (typeof SENDER_ROLES)[number];

export interface WitnessLog {
  address: string;
  topics: string[];
  data: string;
  logIndex: string;
}

/** One asset a step moved to an heir (Distributed), or failed to (TransferFailed: `amount` is null). */
export interface WitnessPayment {
  assetIndex: string;
  to: string;
  amount: string | null;
}

export interface WitnessStep {
  kind: StepKind;
  tx: string;
  block: string;
  blockHash: string;
  /** The block's timestamp, unix seconds. */
  at: string;
  sender: string;
  senderRole: SenderRole;
  /** Every log of the transaction's receipt, as the chain returned it. */
  logs: WitnessLog[];
  /** Decoded values: `from` and `to` of a StateChanged, `amount` of an Approval. */
  fields: Record<string, string>;
  payments: WitnessPayment[];
}

export interface WitnessAsset {
  index: string;
  token: string;
  /** decimals() of the token, a whole number as a string; null when it has none. */
  decimals: string | null;
  untrusted: { symbol: string; name: string };
}

export interface WitnessHeir {
  address: string;
  bps: string;
  /** deployments/team.json lists the heir's address as a team wallet (getTeam of the SDK, when the script ran). */
  team: boolean;
  /** eth_getTransactionCount of the heir at the block of the last step: transactions it had ever sent by then. */
  txCount: string;
}

export interface Witness {
  v: 1;
  chainId: number;
  vault: string;
  owner: string;
  /** The keeper of deployments/team.json (role "keeper") on this chain, or null when it lists none. */
  keeper: string | null;
  drill: boolean;
  heirs: WitnessHeir[];
  assets: WitnessAsset[];
  steps: WitnessStep[];
  /** The block the script read up to. */
  readTo: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isDec = (v: unknown): v is string => isStr(v) && /^(0|[1-9]\d*)$/.test(v);
const isAddr = (v: unknown): v is string => isStr(v) && /^0x[0-9a-fA-F]{40}$/.test(v);
const isHash = (v: unknown): v is string => isStr(v) && /^0x[0-9a-f]{64}$/.test(v);

/**
 * The witness when `raw` has its shape and at least one step, else null: no scene and no link (spec §18.4.3 T7b,
 * "an empty file has no scene"). The shape only; test/unit/witness.test.ts holds the file to the whole schema.
 */
export function witnessOf(raw: unknown): Witness | null {
  if (!isObj(raw) || raw.v !== 1 || typeof raw.chainId !== 'number' || !isAddr(raw.vault)) return null;
  if (!Array.isArray(raw.steps) || raw.steps.length === 0 || !Array.isArray(raw.heirs) || !Array.isArray(raw.assets)) {
    return null;
  }
  const stepOk = (s: unknown) =>
    isObj(s) &&
    (STEP_KINDS as readonly unknown[]).includes(s.kind) &&
    (SENDER_ROLES as readonly unknown[]).includes(s.senderRole) &&
    isHash(s.tx) &&
    isHash(s.blockHash) &&
    isDec(s.block) &&
    isDec(s.at) &&
    isAddr(s.sender) &&
    Array.isArray(s.logs) &&
    isObj(s.fields) &&
    Array.isArray(s.payments);
  if (!raw.steps.every(stepOk)) return null;
  const heirOk = (h: unknown) =>
    isObj(h) && isAddr(h.address) && isDec(h.bps) && typeof h.team === 'boolean' && isDec(h.txCount);
  const assetOk = (a: unknown) =>
    isObj(a) && isDec(a.index) && isAddr(a.token) && isObj(a.untrusted) && isStr(a.untrusted.symbol);
  if (!raw.heirs.every(heirOk) || !raw.assets.every(assetOk)) return null;
  return raw as unknown as Witness;
}

/** The record scene shows a witness only on a build that reads its chain (spec §18.4.3 T7b). */
export function recordFor(raw: unknown, chainId: number): Witness | null {
  const w = witnessOf(raw);
  return w && w.chainId === chainId ? w : null;
}

/** The three moments the scene ties as knots: the owner's last signature, the alarm, the first payment. */
export interface RecordBeats {
  /** The vault's creation: where the thread and the clock start. */
  start: WitnessStep;
  /** The owner's last step before the alarm (its approval, a check-in, or the creation itself). */
  owner: WitnessStep;
  alarm: WitnessStep;
  /** The first step that paid an heir. */
  paid: WitnessStep;
  payment: WitnessPayment & { amount: string };
}

/**
 * The beats of a witness whose story the scene tells: created, the owner falls silent, someone raises the alarm, an
 * heir is paid. null for any other story (a recovery, a vault still running): the scene then shows nothing.
 */
export function beatsOf(w: Witness): RecordBeats | null {
  const start = w.steps[0];
  if (start?.kind !== 'created') return null;
  const alarmAt = w.steps.findIndex((s) => s.kind === 'alarm');
  if (alarmAt < 0) return null;
  const before = w.steps.slice(0, alarmAt).filter((s) => s.senderRole === 'owner');
  const owner = before[before.length - 1];
  const paid = w.steps.slice(alarmAt).find((s) => s.payments.some((p) => p.amount !== null));
  const payment = paid?.payments.find((p): p is WitnessPayment & { amount: string } => p.amount !== null);
  if (!owner || !paid || !payment) return null;
  return { start, owner, alarm: w.steps[alarmAt], paid, payment };
}
