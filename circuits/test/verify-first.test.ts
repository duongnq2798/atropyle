import { describe, expect, it } from 'vitest';
import { refStepCode } from '../src/model';
import { mutate } from '../src/mutate';
import { buildAll } from '../src/policy';
import { violations } from '../src/properties';
import { POLICY_SEED_BLOCKS } from '../src/seed-blocks';
import { stepBytes } from '../src/sim';
import { storyOf } from '../src/story';
import { type Counterexample, firstViolation } from '../src/verify';

const program = buildAll().program;

function step(p: typeof program, state: number, inputs: number): { next: number; out: number } {
  const r = stepBytes(p, Uint8Array.of(state), Uint8Array.of(inputs & 0xff, (inputs >>> 8) & 0xff, inputs >>> 16));
  return { next: r.next[0], out: r.out[0] };
}

/** The counterexample is what the program does, the model disagrees, and the fields agree with the story. */
function expectReal(p: typeof program, cx: Counterexample): void {
  expect(step(p, cx.state, cx.inputs)).toEqual({ next: cx.next, out: cx.out });
  const code = refStepCode(cx.state, cx.inputs);
  expect({ next: cx.expectNext, out: cx.expectOut }).toEqual({ next: code & 7, out: code >>> 3 });
  expect(code).not.toBe(cx.next | (cx.out << 3));
  expect(cx.violations).toBe(violations(cx.state, cx.inputs, cx.next, cx.out));
  const story = storyOf(cx);
  expect([cx.story, cx.property]).toEqual([story.id, story.property]);
  expect(cx.properties).toContain(cx.property);
}

describe('firstViolation', () => {
  it('finds nothing in the policy itself, among the seeds and the blocks scanned', () => {
    const r = firstViolation(program, { blocks: 2048 });
    expect(r.counterexample).toBeNull();
    expect(r.phase).toBeNull();
    expect(r.blocksVisited).toBe(POLICY_SEED_BLOCKS.length + 2048);
    expect(r.complete).toBe(false);
  });

  it('stops at the first block that breaks the policy', () => {
    const m = mutate(program, { gate: 195, kind: 'stuck0' });
    const r = firstViolation(m.program, { reference: program, seeds: [] });
    expect(r.phase).toBe('scan');
    expect(r.counterexample).not.toBeNull();
    const cx = r.counterexample as Counterexample;
    expect(r.blocksVisited).toBe((cx.inputs >>> 2) + 1);
    expectReal(m.program, cx);
    expect(cx.story).toBe('release-signal-missing');
  }, 60_000);

  it('gives the same answer with and without a reference program', () => {
    for (const [gate, kind] of [
      [40, 'stuck1'],
      [100, 'stuck0'],
      [150, 'and'],
      [7, 'rewire'],
    ] as const) {
      const m = mutate(program, { gate, kind });
      const fast = firstViolation(m.program, { reference: program, seeds: [], blocks: 1 << 14 });
      const slow = firstViolation(m.program, { seeds: [], blocks: 1 << 14 });
      expect(fast).toMatchObject({
        counterexample: slow.counterexample,
        phase: slow.phase,
        blocksVisited: slow.blocksVisited,
      });
      if (fast.counterexample) expectReal(m.program, fast.counterexample);
    }
  });

  it('visits the seeds first and keeps the most serious lifelike case among them', () => {
    const m = mutate(program, { gate: 100, kind: 'stuck0' });
    const r = firstViolation(m.program, { reference: program });
    expect(r.phase).toBe('seeds');
    expect(r.blocksVisited).toBe(POLICY_SEED_BLOCKS.length);
    expectReal(m.program, r.counterexample as Counterexample);
    expect(r.counterexample?.lifelike).toBe(true);
  });

  it('reports progress and stops on an abort signal', () => {
    const calls: [number, number][] = [];
    firstViolation(program, { seeds: [0, 1], blocks: 10, progressEvery: 4, onProgress: (d, t) => calls.push([d, t]) });
    expect(calls).toEqual([
      [4, 12],
      [8, 12],
      [12, 12],
    ]);
    const ctrl = new AbortController();
    ctrl.abort();
    expect(() => firstViolation(program, { seeds: [], blocks: 10, progressEvery: 1, signal: ctrl.signal })).toThrow();
  });

  it('refuses bad options', () => {
    expect(() => firstViolation(program, { progressEvery: 0 })).toThrow('progressEvery');
    expect(() => firstViolation(program, { seeds: [1 << 21] })).toThrow('seed block');
    expect(() => firstViolation({ ...program, nIn: 22 })).toThrow('policy-shaped');
  });
});
