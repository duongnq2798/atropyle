import { describe, expect, it } from 'vitest';
import { cls, F, flags, refStepCode, S } from '../src/model';
import { violations } from '../src/properties';
import {
  caseRank,
  isLifelike,
  PROPERTY_TEXT,
  type StepCase,
  STORY_IDS,
  STORY_TEXT,
  type StoryId,
  storyOf,
  violatedProperties,
} from '../src/story';

/** A case where the circuit answers (next, out) and the model its own answer. */
function caseOf(state: number, inputs: number, next: number, out: number): StepCase {
  const code = refStepCode(state, inputs);
  return {
    state,
    inputs,
    next,
    out,
    expectNext: code & 7,
    expectOut: code >>> 3,
    violations: violations(state, inputs, next, out),
  };
}

const has = (c: StepCase, flag: number) => (flags(c.inputs) & flag) !== 0;
const idle = (c: StepCase) => c.inputs & 15;
const threshold = (c: StepCase) => (c.inputs >>> 4) & 15;
const fromAlarm = (c: StepCase) => cls(c.state) === 'grace' || cls(c.state) === 'recovery';

/**
 * What each sentence says, written as a check on the case. A story may be told only where its claim holds: the test
 * below runs every story over a large sample of wrong answers and checks the claim each time.
 */
const CLAIMS: Record<StoryId, (c: StepCase) => boolean> = {
  'inherited-changes': (c) => c.state === S.RELEASED_INHERIT && c.next !== c.state,
  'recovered-changes': (c) => c.state === S.RELEASED_RECOVER && c.next !== c.state,
  'released-signals': (c) => cls(c.state) === 'released' && c.out !== 0,
  'inherit-while-alive': (c) => c.next === S.RELEASED_INHERIT && has(c, F.ALIVE),
  'inherit-without-alarm': (c) => c.next === S.RELEASED_INHERIT && c.state === S.ACTIVE,
  'inherit-during-recovery': (c) => c.next === S.RELEASED_INHERIT && c.state === S.RECOVERY,
  'inherit-before-window': (c) => c.next === S.RELEASED_INHERIT && !has(c, F.WD),
  'inherit-over-recovery': (c) => c.next === S.RELEASED_INHERIT && has(c, F.RECQ),
  'inherit-without-votes': (c) => c.next === S.RELEASED_INHERIT && !has(c, F.INHQ) && !has(c, F.MAXED),
  'recover-while-alive': (c) => c.next === S.RELEASED_RECOVER && has(c, F.ALIVE),
  'recover-not-pending': (c) => c.next === S.RELEASED_RECOVER && c.state !== S.RECOVERY,
  'recover-before-window': (c) => c.next === S.RELEASED_RECOVER && !has(c, F.WD),
  'recover-without-votes': (c) => c.next === S.RELEASED_RECOVER && !has(c, F.RECQ),
  'inherit-blocked': (c) => c.expectNext === S.RELEASED_INHERIT && c.next !== S.RELEASED_INHERIT && has(c, F.WD),
  'recover-blocked': (c) => c.expectNext === S.RELEASED_RECOVER && c.next !== S.RELEASED_RECOVER && has(c, F.WD),
  'undefined-state': (c) => [2, 4, 6].includes(c.next),
  'alarm-while-alive': (c) => has(c, F.ALIVE) && c.state === S.ACTIVE && c.next === S.GRACE,
  'recovery-while-alive': (c) => has(c, F.ALIVE) && c.state === S.ACTIVE && c.next === S.RECOVERY,
  'checkin-ignored': (c) => has(c, F.ALIVE) && c.next !== S.ACTIVE,
  'alarm-early': (c) => c.state === S.ACTIVE && c.next === S.GRACE && idle(c) < threshold(c),
  'recovery-without-votes': (c) => c.state !== S.RECOVERY && c.next === S.RECOVERY && !has(c, F.RECQ),
  'recovery-kept': (c) => c.state === S.RECOVERY && c.next === S.RECOVERY && !has(c, F.RECQ),
  'alarm-silent': (c) => c.state === S.ACTIVE && c.next === S.ACTIVE && !has(c, F.ALIVE) && idle(c) >= threshold(c),
  'alarm-cancelled': (c) => fromAlarm(c) && c.next === S.ACTIVE && !has(c, F.ALIVE),
  'recovery-ignored': (c) => c.state !== S.RECOVERY && c.next !== S.RECOVERY && has(c, F.RECQ) && !has(c, F.ALIVE),
  'recovery-cancelled': (c) =>
    c.state === S.RECOVERY &&
    c.next !== S.RECOVERY &&
    has(c, F.RECQ) &&
    !has(c, F.ALIVE) &&
    c.next !== S.RELEASED_RECOVER,
  'release-signal-false': (c) => (c.out & 4) !== 0 && cls(c.next) !== 'released',
  'release-signal-missing': (c) => (c.out & 4) === 0 && cls(c.next) === 'released' && cls(c.state) !== 'released',
  'alarm-signal-missing': (c) =>
    (c.out & 1) === 0 && fromAlarm({ ...c, state: c.next }) && cls(c.next) !== cls(c.state),
  'alarm-signal-false': (c) =>
    (c.out & 1) !== 0 && !(fromAlarm({ ...c, state: c.next }) && cls(c.next) !== cls(c.state)),
  'cancel-signal-missing': (c) => (c.out & 2) === 0 && fromAlarm(c) && c.next === S.ACTIVE,
  'cancel-signal-false': (c) => (c.out & 2) !== 0 && !(fromAlarm(c) && c.next === S.ACTIVE),
  'recovery-becomes-alarm': (c) =>
    c.state === S.RECOVERY &&
    c.next === S.GRACE &&
    c.expectNext === S.ACTIVE &&
    !has(c, F.RECQ) &&
    !has(c, F.LATE) &&
    !has(c, F.ALIVE),
  'unreachable-state': (c) => [2, 4, 6].includes(c.state),
};

/** Every wrong (next, out) for a fixed sample of (state, inputs): 8 states x 512 inputs x 63 wrong answers. */
function* wrongAnswers(): Generator<StepCase> {
  for (let i = 0; i < 512; i++) {
    const inputs = (Math.imul(i + 7, 0x9e3779b1) >>> 9) & 0x7fffff;
    for (let state = 0; state < 8; state++) {
      const right = refStepCode(state, inputs);
      for (let code = 0; code < 64; code++) {
        if (code !== right) yield caseOf(state, inputs, code & 7, code >>> 3);
      }
    }
  }
}

describe('storyOf', () => {
  it('tells only stories whose claim holds, about a property the case violates', () => {
    const told = new Set<StoryId>();
    for (const c of wrongAnswers()) {
      const s = storyOf(c);
      told.add(s.id);
      if (!CLAIMS[s.id](c)) throw new Error(`${s.id} told for ${JSON.stringify(c)}`);
      if (!violatedProperties(c).includes(s.property)) throw new Error(`${s.property} holds for ${JSON.stringify(c)}`);
    }
    // Every story can be told.
    expect([...told].sort()).toEqual([...STORY_IDS].sort());
  }, 60_000);

  it('tells the spec example for an heir who claims while the owner checks in', () => {
    const grace = S.GRACE;
    const inputs = (1 << 21) | (1 << 22) | 15 | (1 << 4);
    const s = storyOf(caseOf(grace, inputs, S.RELEASED_INHERIT, 4));
    expect(s).toEqual({
      id: 'inherit-while-alive',
      property: 'P3',
      text: 'With this gate broken, your heir could claim while you are still checking in.',
    });
  });

  it('tells a recovery that becomes an alarm where the policy ends it', () => {
    // From recovery the model goes to active (no recQ, not late); the case goes to grace.
    const inputs = 1 << 4; // idle 0, threshold 1
    const s = storyOf(caseOf(S.RECOVERY, inputs, S.GRACE, 0));
    expect(s.id).toBe('recovery-becomes-alarm');
    expect(s.property).toBe('P8');
  });

  it('refuses a case the circuit gets right', () => {
    const code = refStepCode(0, 0);
    expect(() => storyOf(caseOf(0, 0, code & 7, code >>> 3))).toThrow('not a counterexample');
  });

  it('has a sentence for every story and the spec text for every property', () => {
    for (const id of STORY_IDS) expect(STORY_TEXT[id]).toMatch(/^With this gate broken, .+\.$/);
    expect(Object.keys(PROPERTY_TEXT)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
  });
});

describe('caseRank and isLifelike', () => {
  it('ranks lifelike cases before the others, then by story', () => {
    const inputs = (1 << 21) | (1 << 22) | (1 << 4);
    const alive = caseOf(S.GRACE, inputs, S.RELEASED_INHERIT, 4);
    const flag = caseOf(S.GRACE, inputs, S.ACTIVE, 0);
    expect(isLifelike(alive)).toBe(true);
    expect(caseRank(alive)).toBeLessThan(caseRank(flag));
    const unreachable = caseOf(2, inputs, S.RELEASED_INHERIT, 4);
    expect(isLifelike(unreachable)).toBe(false);
    expect(caseRank(unreachable)).toBeGreaterThan(caseRank(flag));
  });

  it('is false for a threshold of 0, more than 5 guardians needed, or an ended window with no alarm', () => {
    expect(isLifelike({ state: 1, inputs: 1 << 21 })).toBe(false);
    expect(isLifelike({ state: 1, inputs: (1 << 4) | (6 << 18) | (1 << 21) })).toBe(false);
    expect(isLifelike({ state: 0, inputs: (1 << 4) | (1 << 22) })).toBe(false);
    expect(isLifelike({ state: 1, inputs: (1 << 4) | (1 << 22) | 1 })).toBe(true);
  });

  it('is false for a released state, which no call steps', () => {
    const inputs = (1 << 4) | 1;
    expect(isLifelike({ state: 0, inputs })).toBe(true);
    expect(isLifelike({ state: 5, inputs })).toBe(false);
    expect(isLifelike({ state: 7, inputs })).toBe(false);
  });

  it('is false for alive with idle periods or votes: an owner-signed call clears them first', () => {
    const alive = (1 << 4) | (1 << 21) | (2 << 18);
    expect(isLifelike({ state: 1, inputs: alive })).toBe(true);
    expect(isLifelike({ state: 1, inputs: alive | 3 })).toBe(false);
    expect(isLifelike({ state: 1, inputs: alive | (1 << 8) })).toBe(false);
    expect(isLifelike({ state: 1, inputs: alive | (1 << 13) })).toBe(false);
  });

  it('is false for recovery or recovery votes with k = 0', () => {
    const base = (1 << 4) | 1;
    expect(isLifelike({ state: 3, inputs: base | (1 << 18) })).toBe(true);
    expect(isLifelike({ state: 3, inputs: base })).toBe(false);
    expect(isLifelike({ state: 0, inputs: base | (1 << 13) })).toBe(false);
    expect(isLifelike({ state: 0, inputs: base | (1 << 13) | (1 << 18) })).toBe(true);
  });

  it('is false for grace, not alive, with idle below the threshold', () => {
    expect(isLifelike({ state: 1, inputs: (3 << 4) | 2 })).toBe(false);
    expect(isLifelike({ state: 1, inputs: (3 << 4) | 3 })).toBe(true);
    expect(isLifelike({ state: 1, inputs: (3 << 4) | (1 << 21) })).toBe(true);
  });
});
