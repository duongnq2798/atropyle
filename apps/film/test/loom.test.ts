import { readFileSync } from 'node:fs';
import { decodeAbiParameters } from 'viem';
import { describe, expect, it } from 'vitest';
import { WIRES } from '../../web/src/home/netlist-geometry';
import { PROGRAM } from '../../web/src/netlist/program';
import { DECISION, DEPTHS, gatesIn, INPUT_BITS, LATCHES, LAYERS, NANDS, STATE_BITS, VALUES } from '../src/loom/circuit';
import {
  casesSealed,
  DOTS_PER_REGION,
  dotsChecked,
  FULL,
  gatesDrawn,
  LOOP,
  layersDone,
  PROOF_RUN,
  soundCues,
  TOTAL_CASES,
} from '../src/loom/timeline';

const frames = (n: number) => Array.from({ length: n }, (_, f) => f);

describe('the loom weaves the real circuit', () => {
  it('draws 196 NAND gates in 39 layers, and 3 latches', () => {
    expect(NANDS).toBe(196);
    expect(LATCHES).toBe(3);
    expect(LAYERS).toHaveLength(39);
    expect(DEPTHS).toBe(39);
    expect(gatesIn(LAYERS)).toBe(196);
    const nandOps = Array.from({ length: PROGRAM.ops.length / 4 }, (_, k) => PROGRAM.ops[4 * k]).filter(
      (op) => op === 0,
    );
    expect(nandOps).toHaveLength(196);
    expect(WIRES.length / 5).toBe(2 * 196);
    expect(STATE_BITS).toHaveLength(3);
    expect(INPUT_BITS).toHaveLength(23);
  });

  it('counts the gates up to 196 and the layers up to 39, never down', () => {
    for (const t of [FULL, LOOP]) {
      let last = 0;
      for (const f of frames(t.frames)) {
        const n = gatesDrawn(t, f);
        expect(n).toBeGreaterThanOrEqual(last);
        last = n;
      }
      expect(gatesDrawn(t, 0)).toBe(0);
      expect(gatesDrawn(t, t.frames - 1)).toBe(196);
      expect(layersDone(t, t.frames - 1)).toBe(39);
    }
  });

  it('clicks once per layer', () => {
    expect(soundCues(FULL).clicks).toHaveLength(39);
    expect(soundCues(FULL).bell).toBeGreaterThan(soundCues(FULL).clicks.at(-1) ?? 0);
  });
});

describe('the decision it lights is the Drill A payout', () => {
  it('decodes the step() call of the trace into state 0x01 and the 23 input bits', () => {
    const fixture = readFileSync(
      new URL('../../../packages/sdk/test/unit/fixtures/decision-drill-a.json', import.meta.url),
      'utf8',
    );
    expect(fixture).toContain(DECISION.tx);
    const input = /"input":\s*"(0xe8281a1a[0-9a-f]+)"/.exec(fixture)?.[1];
    expect(input).toBeDefined();
    const [policyId, state, inputs] = decodeAbiParameters(
      [{ type: 'uint256' }, { type: 'bytes' }, { type: 'bytes' }],
      `0x${(input as string).slice(10)}`,
    );
    expect(policyId).toBe(3n);
    expect(state).toBe('0x01');
    expect(inputs).toBe('0x250040');
    // The SDK packs the input bytes little-endian (packages/sdk/src/read/decision.ts wordOf).
    const word = [0, 1, 2].reduce(
      (w, i) => w | (Number.parseInt(inputs.slice(2 + 2 * i, 4 + 2 * i), 16) << (8 * i)),
      0,
    );
    expect(word).toBe(DECISION.inputs);
  });

  it('runs to next state 5 (released to heirs) with the release output set', () => {
    expect(VALUES.next).toBe(DECISION.next);
    expect(VALUES.out).toBe(DECISION.out);
    expect(VALUES.out & 4).toBe(4);
  });
});

describe('the proof field', () => {
  it('replays a real run that checked every case and found nothing', () => {
    expect(PROOF_RUN.combos).toBe(67_108_864);
    expect(PROOF_RUN.combos).toBe(TOTAL_CASES);
    expect(PROOF_RUN.mismatches).toBe(0);
    expect(PROOF_RUN.violations).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(PROOF_RUN.marks.at(-1)?.[0]).toBe(2 ** 21);
  });

  it('counts up to 67,108,864 and stops there', () => {
    let last = 0;
    for (const f of frames(FULL.frames)) {
      const n = casesSealed(FULL, PROOF_RUN, f);
      expect(n).toBeGreaterThanOrEqual(last);
      expect(n).toBeLessThanOrEqual(67_108_864);
      last = n;
    }
    expect(casesSealed(FULL, PROOF_RUN, FULL.frames - 1)).toBe(67_108_864);
    expect(dotsChecked(FULL, FULL.frames - 1)).toBe(DOTS_PER_REGION);
    // The whole field is checked before the camera stops.
    expect(casesSealed(FULL, PROOF_RUN, (FULL.field as [number, number])[1])).toBe(67_108_864);
  });

  it('counts nothing for a run that failed', () => {
    const bad = { ...PROOF_RUN, mismatches: 1 };
    expect(casesSealed(FULL, bad, FULL.frames - 1)).toBe(0);
  });
});
