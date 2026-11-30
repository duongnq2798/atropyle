import { describe, expect, it } from 'vitest';
import { type MutationKind, mutate } from '../src/mutate';
import { buildAll } from '../src/policy';
import { POLICY_SEED_BLOCKS } from '../src/seed-blocks';
import { type Program, stepBytes } from '../src/sim';
import { type Counterexample, firstViolation, mutantDiff } from '../src/verify';

const program = buildAll().program;

function step(p: Program, state: number, inputs: number): number {
  const r = stepBytes(p, Uint8Array.of(state), Uint8Array.of(inputs & 0xff, (inputs >>> 8) & 0xff, inputs >>> 16));
  return r.next[0] | (r.out[0] << 3);
}

/** The lanes of block `blk` where the two programs differ, one combination at a time. */
function slowMask(p: Program, ref: Program, blk: number): number {
  let mask = 0;
  for (let lane = 0; lane < 32; lane++) {
    const combo = (blk << 5) | lane;
    if (step(p, combo & 7, combo >>> 3) !== step(ref, combo & 7, combo >>> 3)) mask |= 1 << lane;
  }
  return mask;
}

const SAMPLE = [0, 1, 777, 65_535, 1_048_576, 2_097_151, ...POLICY_SEED_BLOCKS];

describe('mutantDiff', () => {
  it('finds no lane where the policy differs from itself', () => {
    const diff = mutantDiff(program, program);
    for (const blk of SAMPLE) expect(diff(blk)).toBe(0);
  });

  it('marks exactly the lanes where a mutant answers differently, for every kind', () => {
    const cases: readonly [number, MutationKind][] = [
      [0, 'stuck0'],
      [122, 'stuck1'],
      [57, 'rewire'],
      [150, 'and'],
      [195, 'stuck0'],
    ];
    for (const [gate, kind] of cases) {
      const m = mutate(program, { gate, kind });
      const diff = mutantDiff(m.program, program);
      for (const blk of SAMPLE)
        expect(diff(blk) | 0, `gate ${gate} ${kind}, block ${blk}`).toBe(slowMask(m.program, program, blk) | 0);
    }
  }, 120_000);

  it('marks the lane of the counterexample firstViolation shows', () => {
    const m = mutate(program, { gate: 122, kind: 'stuck1' });
    const cx = firstViolation(m.program, { reference: program, blocks: 0 }).counterexample as Counterexample;
    expect(cx).not.toBeNull();
    const combo = cx.state | (cx.inputs << 3);
    expect((mutantDiff(m.program, program)(combo >>> 5) >>> (combo & 31)) & 1).toBe(1);
  });

  it('finds no difference anywhere for a redundant gate (142 stuck at 1), on all 2^21 blocks', () => {
    const m = mutate(program, { gate: 142, kind: 'stuck1' });
    const diff = mutantDiff(m.program, program);
    let any = 0;
    for (let blk = 0; blk < 1 << 21; blk++) any |= diff(blk);
    expect(any).toBe(0);
  }, 120_000);

  it('rejects a block out of range and a program of another shape', () => {
    const diff = mutantDiff(program, program);
    expect(() => diff(-1)).toThrow(/out of range/);
    expect(() => diff(1 << 21)).toThrow(/out of range/);
    expect(() => mutantDiff({ ...program, nIn: 8 }, program)).toThrow(/policy-shaped/);
  });
});
