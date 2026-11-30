import { cls, F, flags, OUT, S, unpackInputs } from './model';

/**
 * One plain sentence for a counterexample of the policy: a (state, inputs) where a circuit's step differs from the
 * reference model. The Sabotage view says it when a broken gate is caught, and an MCP tool can say the same.
 *
 * Every story is picked by conditions on the counterexample itself, so its sentence is true of that case: a story that
 * says "while you are still checking in" is picked only when the `alive` input is 1, and so on (the conditions are
 * written next to each story below). The property it names is one the counterexample violates.
 */

export type PropertyId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'P7' | 'P8';

export const PROPERTY_IDS: readonly PropertyId[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];

/** The properties `atropyle verify` proves, as the policy spec (MCP resource atropyle://policy/spec) states them. */
export const PROPERTY_TEXT: Readonly<Record<PropertyId, string>> = {
  P1: 'Released implies the same state and outputs 000',
  P2: 'not Released and alive implies active',
  P3: 'when the old state is not Released, becoming releasedInherit implies the old state was grace, not alive, windowDone, not recQ, and (inhQ or maxed)',
  P4: 'when the old state is not Released, becoming releasedRecover implies the old state was recovery, not alive, windowDone, recQ and k != 0',
  P5: 'active becomes grace only when late and not alive; active becomes recovery only when recQ and not alive',
  P6: 'when the old state is not Released, the next state is one of the five valid codes, so 010, 100 and 110 cannot be reached from active',
  P7: 'the three output flags match the Outputs table',
  P8: '(next state, outputs) equals the TypeScript reference model on every combination',
};

/** One step that differs from the reference model, with the model's answer (the shape verifyPolicy reports). */
export interface StepCase {
  /** Old state code, 3 bits (bit 0 A, bit 1 R, bit 2 X). */
  state: number;
  /** The 23 input bits. */
  inputs: number;
  /** The circuit's next state and outputs (bit 0 alarm, bit 1 cancel, bit 2 release). */
  next: number;
  out: number;
  /** The reference model's next state and outputs. */
  expectNext: number;
  expectOut: number;
  /** P1..P7 as bits 0..6 (properties.violations). */
  violations: number;
}

/**
 * The stories, most serious first: wrong releases, then a released vault that changes, releases that do not happen,
 * and so on. The first-violation search shows the case whose story comes first (story.ts caseRank).
 */
export const STORY_IDS = [
  // A release to the heirs the policy forbids (P3).
  'inherit-while-alive',
  'inherit-without-alarm',
  'inherit-during-recovery',
  'inherit-before-window',
  'inherit-over-recovery',
  'inherit-without-votes',
  // A release to the recovery wallet the policy forbids (P4).
  'recover-while-alive',
  'recover-not-pending',
  'recover-before-window',
  'recover-without-votes',
  // A vault already released changes (P1).
  'inherited-changes',
  'recovered-changes',
  'released-signals',
  // A release the policy grants that does not happen (P8).
  'inherit-blocked',
  'recover-blocked',
  // A state code the policy does not define (P6).
  'undefined-state',
  // A check-in that does not count (P2).
  'alarm-while-alive',
  'recovery-while-alive',
  'checkin-ignored',
  // Alarms and recoveries that start, stay or stop when they should not (P5, P8).
  'alarm-early',
  'recovery-without-votes',
  'recovery-kept',
  'alarm-silent',
  'alarm-cancelled',
  'recovery-ignored',
  'recovery-cancelled',
  // The right state with the wrong output flags (P7).
  'release-signal-false',
  'release-signal-missing',
  'alarm-signal-missing',
  'alarm-signal-false',
  'cancel-signal-missing',
  'cancel-signal-false',
  // A recovery that should end becomes an alarm (P8).
  'recovery-becomes-alarm',
  // A wrong answer from a state code no vault can be in (010, 100, 110).
  'unreachable-state',
] as const;

export type StoryId = (typeof STORY_IDS)[number];

/** English sentences. */
export const STORY_TEXT: Readonly<Record<StoryId, string>> = {
  'inherited-changes': 'With this gate broken, a vault that has passed to your heirs could change state again.',
  'recovered-changes':
    'With this gate broken, a vault that has moved to your recovery wallet could change state again.',
  'released-signals': 'With this gate broken, a vault that has already been released could still raise a signal.',
  'inherit-while-alive': 'With this gate broken, your heir could claim while you are still checking in.',
  'inherit-without-alarm': 'With this gate broken, your heir could claim while no alarm is raised.',
  'inherit-during-recovery':
    'With this gate broken, your heir could claim while a recovery to your new wallet is pending.',
  'inherit-before-window': 'With this gate broken, your heir could claim before the alarm window has ended.',
  'inherit-over-recovery':
    'With this gate broken, your heir could claim although your guardians voted for a recovery wallet.',
  'inherit-without-votes': 'With this gate broken, your heir could claim without enough guardians attesting.',
  'recover-while-alive':
    'With this gate broken, a recovery wallet could take your vault while you are still checking in.',
  'recover-not-pending': 'With this gate broken, a recovery wallet could take your vault while no recovery is pending.',
  'recover-before-window':
    'With this gate broken, a recovery wallet could take your vault before the alarm window has ended.',
  'recover-without-votes':
    'With this gate broken, a recovery wallet could take your vault without the guardian approval the policy requires.',
  'inherit-blocked':
    'With this gate broken, your heirs could be locked out: the vault would not pass to them when the alarm window ends.',
  'recover-blocked':
    'With this gate broken, your recovery wallet could be locked out: the vault would not move to it when the alarm window ends.',
  'undefined-state': 'With this gate broken, your vault could fall into a state the policy does not define.',
  'alarm-while-alive': 'With this gate broken, the alarm could go off in the same transaction where you check in.',
  'recovery-while-alive': 'With this gate broken, a recovery could start in the same transaction where you check in.',
  'checkin-ignored': 'With this gate broken, checking in would not bring your vault back to active.',
  'alarm-early': 'With this gate broken, the alarm could go off before you reach your limit of missed check-ins.',
  'recovery-without-votes':
    'With this gate broken, a recovery could start without the guardian approval the policy requires.',
  'recovery-kept':
    'With this gate broken, a recovery could stay pending without the guardian approval the policy requires.',
  'alarm-silent': 'With this gate broken, the alarm would stay silent after you reach your limit of missed check-ins.',
  'alarm-cancelled': 'With this gate broken, the alarm could be cancelled although you did not check in.',
  'recovery-ignored': 'With this gate broken, the recovery your guardians voted for would not start.',
  'recovery-cancelled':
    'With this gate broken, a pending recovery could be cancelled although you did not check in and your guardians still agree.',
  'release-signal-false':
    'With this gate broken, the circuit could signal a release although the vault was not released.',
  'release-signal-missing': 'With this gate broken, your vault could be released without its release signal.',
  'alarm-signal-missing': 'With this gate broken, an alarm could start without its alarm signal.',
  'alarm-signal-false': 'With this gate broken, the alarm signal could fire although no new alarm started.',
  'cancel-signal-missing': 'With this gate broken, an alarm could end without its cancel signal.',
  'cancel-signal-false': 'With this gate broken, the cancel signal could fire although no alarm was cancelled.',
  'recovery-becomes-alarm':
    'With this gate broken, a pending recovery without the guardian approval it needs would become an alarm although you are not late, instead of returning your vault to active.',
  'unreachable-state': 'With this gate broken, the circuit would answer wrongly for a state code no vault can be in.',
};

export interface Story {
  id: StoryId;
  /** The property the sentence is about; the counterexample violates it. */
  property: PropertyId;
  /** The English sentence. */
  text: string;
}

/** Every property the case violates: P1..P7 from its bits, P8 when it differs from the model. */
export function violatedProperties(c: StepCase): PropertyId[] {
  const out: PropertyId[] = [];
  for (let j = 0; j < 7; j++) if (c.violations & (1 << j)) out.push(PROPERTY_IDS[j]);
  if (c.next !== c.expectNext || c.out !== c.expectOut) out.push('P8');
  return out;
}

/** The story of a counterexample. Throws for a case the circuit gets right (it has no story). */
export function storyOf(c: StepCase): Story {
  if (c.next === c.expectNext && c.out === c.expectOut)
    throw new Error('not a counterexample: the step matches the model');
  const [id, property] = pick(c);
  return { id, property, text: STORY_TEXT[id] };
}

/** Bits 0, 1, 3, 5, 7: the state codes a vault can be in (spec §3.1). */
const CANONICAL = 0b10101011;

/**
 * True when a deployed vault can ask the circuit this case, by the rules of the vault contract (AtropyleVault.sol and
 * VaultConfig.sol). False only for cases those rules exclude:
 * - a released state (5, 7) or a code no vault holds (2, 4, 6): every call that steps the circuit reverts or returns
 *   once the vault is released;
 * - a threshold of 0, or more than 5 guardians needed (setTiming and setGuardians reject them);
 * - alive with idle periods or votes: an owner-signed call clears the votes and sets idle to 0 before the step;
 * - recovery votes, or the recovery state, with k = 0 (setGuardians rejects recovery with k = 0, and the vault holds no
 *   recovery votes without recovery);
 * - an ended alarm window in the active state (no alarm, so no window);
 * - grace, not alive, with idle below the threshold (grace starts only when late, idle grows until a check-in, and a
 *   change of timing returns the vault to active).
 * The circuit must still be right on every other case, and the proof checks them all; the Sabotage view prefers
 * these cases to show.
 */
export function isLifelike(c: Pick<StepCase, 'state' | 'inputs'>): boolean {
  const s = c.state & 7;
  if (s !== S.ACTIVE && s !== S.GRACE && s !== S.RECOVERY) return false;
  const i = unpackInputs(c.inputs);
  if (i.threshold === 0 || i.k > 5) return false;
  if (i.alive && (i.idle !== 0 || i.inhVotes !== 0 || i.recVotes !== 0)) return false;
  if (i.k === 0 && (i.recVotes !== 0 || s === S.RECOVERY)) return false;
  if (s === S.ACTIVE) return !i.windowDone;
  if (s === S.GRACE) return i.alive || i.idle >= i.threshold;
  return true;
}

/** How a case ranks for showing: lifelike cases first, then by the position of its story in STORY_IDS. Lower is first. */
export function caseRank(c: StepCase): number {
  return (isLifelike(c) ? 0 : STORY_IDS.length) + STORY_IDS.indexOf(pick(c)[0]);
}

function pick(c: StepCase): [StoryId, PropertyId] {
  const from = cls(c.state);
  const f = flags(c.inputs);
  const alive = (f & F.ALIVE) !== 0;
  const wd = (f & F.WD) !== 0;
  const recQ = (f & F.RECQ) !== 0;
  const inhOk = (f & (F.INHQ | F.MAXED)) !== 0;
  const next = c.next;
  const want = c.expectNext;

  // No vault is in 010, 100 or 110: say only that the answer is wrong, under the most serious property it breaks.
  if (((CANONICAL >> (c.state & 7)) & 1) === 0) return ['unreachable-state', violatedProperties(c)[0]];

  // P1: the model keeps a released state and raises nothing, so the case changed the state or raised a flag.
  if (from === 'released') {
    if (next !== c.state) return [c.state === S.RELEASED_INHERIT ? 'inherited-changes' : 'recovered-changes', 'P1'];
    return ['released-signals', 'P1'];
  }

  // P3: a release to the heirs the model does not make. The first unmet condition of P3 names it.
  if (next === S.RELEASED_INHERIT && want !== S.RELEASED_INHERIT) {
    if (alive) return ['inherit-while-alive', 'P3'];
    if (from === 'active') return ['inherit-without-alarm', 'P3'];
    if (from === 'recovery') return ['inherit-during-recovery', 'P3'];
    if (!wd) return ['inherit-before-window', 'P3'];
    if (recQ) return ['inherit-over-recovery', 'P3'];
    if (!inhOk) return ['inherit-without-votes', 'P3'];
  }
  // P4: a release to the recovery wallet the model does not make.
  if (next === S.RELEASED_RECOVER && want !== S.RELEASED_RECOVER) {
    if (alive) return ['recover-while-alive', 'P4'];
    if (from !== 'recovery') return ['recover-not-pending', 'P4'];
    if (!wd) return ['recover-before-window', 'P4'];
    if (!recQ) return ['recover-without-votes', 'P4'];
  }
  // The model releases (so the window has ended and its conditions hold), the case does not.
  if (want === S.RELEASED_INHERIT && next !== want) return ['inherit-blocked', 'P8'];
  if (want === S.RELEASED_RECOVER && next !== want) return ['recover-blocked', 'P8'];

  // P6: codes 010, 100 and 110 (the model never returns one).
  if (((CANONICAL >> next) & 1) === 0) return ['undefined-state', 'P6'];

  // P2: the owner signed (alive), the model goes to active, the case to grace or recovery.
  if (alive && next !== S.ACTIVE && next !== want) {
    if (from === 'active') return [next === S.GRACE ? 'alarm-while-alive' : 'recovery-while-alive', 'P2'];
    return ['checkin-ignored', 'P2'];
  }

  if (next !== want) {
    // Not alive from here on (P2 took every alive case whose next state differs), and both states are 0, 1 or 3.
    if (next === S.GRACE && want === S.ACTIVE && from === 'active') {
      // From active the model stays active without recQ and late, so idle < threshold.
      return ['alarm-early', 'P5'];
    }
    if (next === S.RECOVERY && want !== S.RECOVERY) {
      // The model reaches recovery exactly when recQ holds (and recovery-and-window releases), so recQ is false.
      if (from === 'recovery') return ['recovery-kept', 'P8'];
      return ['recovery-without-votes', from === 'active' ? 'P5' : 'P8'];
    }
    if (next === S.ACTIVE && want === S.GRACE) {
      // The model goes to grace without alive only when late (from active or recovery) or stays in grace.
      return [from === 'active' ? 'alarm-silent' : 'alarm-cancelled', 'P8'];
    }
    if (want === S.RECOVERY && (next === S.ACTIVE || next === S.GRACE)) {
      // The model goes to recovery only with recQ; from recovery it stays only with recQ and no window.
      return [from === 'recovery' ? 'recovery-cancelled' : 'recovery-ignored', 'P8'];
    }
    // What is left: from recovery, the model ends the recovery (no recQ, not late) and goes to active; the case goes
    // to grace. Every other pair of states is told above.
    if (from !== 'recovery' || next !== S.GRACE || want !== S.ACTIVE) throw new Error('no story for this case');
    return ['recovery-becomes-alarm', 'P8'];
  }

  // Same next state, different outputs: P7 (the model's outputs are the Outputs table for this transition).
  const extra = c.out & ~c.expectOut;
  const missing = c.expectOut & ~c.out;
  if (extra & OUT.RELEASE) return ['release-signal-false', 'P7'];
  if (missing & OUT.RELEASE) return ['release-signal-missing', 'P7'];
  if (missing & OUT.ALARM) return ['alarm-signal-missing', 'P7'];
  if (extra & OUT.ALARM) return ['alarm-signal-false', 'P7'];
  if (missing & OUT.CANCEL) return ['cancel-signal-missing', 'P7'];
  return ['cancel-signal-false', 'P7'];
}
