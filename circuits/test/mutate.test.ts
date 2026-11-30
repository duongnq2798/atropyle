import { describe, expect, it } from 'vitest';
import { refStepCode } from '../src/model';
import { faultPath, gateOps, MUTATION_KINDS, mutate, nandCount, rewireTarget, signalValues } from '../src/mutate';
import { buildAll } from '../src/policy';
import { stepBytes } from '../src/sim';

const program = buildAll().program;
const FIRST_GATE_SIGNAL = 2 + program.nIn + program.nState;

/** A few fixed (state, inputs) pairs spread over the space. */
const VECTORS = Array.from({ length: 64 }, (_, i) => ({
  state: i & 7,
  inputs: (Math.imul(i + 1, 0x9e3779b1) >>> 9) & 0x7fffff,
}));

function step(p: typeof program, state: number, inputs: number): number {
  const r = stepBytes(p, Uint8Array.of(state), Uint8Array.of(inputs & 0xff, (inputs >>> 8) & 0xff, inputs >>> 16));
  return r.next[0] | (r.out[0] << 3);
}

describe('gate numbering', () => {
  it('has 196 NAND gates, gate g driving signal 28 + g', () => {
    expect(nandCount(program)).toBe(196);
    const at = gateOps(program);
    expect(at.length).toBe(196);
    at.forEach((j, g) => {
      expect(program.ops[j]).toBe(0);
      expect(program.ops[j + 1]).toBe(FIRST_GATE_SIGNAL + g);
    });
  });
});

describe('mutate', () => {
  it('leaves the original program unchanged', () => {
    const ops = program.ops.slice();
    for (const kind of MUTATION_KINDS) mutate(program, { gate: 40, kind });
    expect(program.ops).toEqual(ops);
  });

  it('stuck0 and stuck1 hold the gate output at 0 and 1', () => {
    for (const gate of [0, 77, 195]) {
      const out = FIRST_GATE_SIGNAL + gate;
      const zero = mutate(program, { gate, kind: 'stuck0' });
      const one = mutate(program, { gate, kind: 'stuck1' });
      expect(zero.pins).toEqual([1, 1]);
      expect(one.pins).toEqual([0, 0]);
      for (const v of VECTORS) {
        expect(signalValues(zero.program, v.state, v.inputs)[out]).toBe(0);
        expect(signalValues(one.program, v.state, v.inputs)[out]).toBe(1);
      }
    }
  });

  it('and computes the AND of the same two inputs, with one added gate and signal', () => {
    for (const gate of [0, 5, 120, 195]) {
      const m = mutate(program, { gate, kind: 'and' });
      expect(m.program.gateCount).toBe(program.gateCount + 1);
      expect(m.program.nSignals).toBe(program.nSignals + 1);
      expect(m.pins).toEqual(m.was);
      for (const v of VECTORS) {
        const s = signalValues(m.program, v.state, v.inputs);
        expect(s[m.out]).toBe(s[m.was[0]] & s[m.was[1]]);
      }
    }
  });

  it('rewire moves pin a to the nearest earlier signal that does not feed the gate', () => {
    for (let gate = 0; gate < 196; gate++) {
      const m = mutate(program, { gate, kind: 'rewire' });
      const to = rewireTarget(program, gate) as number;
      expect(to).toBeGreaterThanOrEqual(2);
      expect(to).toBeLessThan(m.out);
      expect(m.was).not.toContain(to);
      expect(m.mutation).toEqual({ gate, kind: 'rewire', pin: 0, to });
      expect(m.pins).toEqual([to, m.was[1]]);
    }
  });

  it('rewire takes an explicit pin and source, and refuses a signal not yet computed', () => {
    const m = mutate(program, { gate: 10, kind: 'rewire', pin: 1, to: 2 });
    expect(m.pins).toEqual([m.was[0], 2]);
    expect(() => mutate(program, { gate: 10, kind: 'rewire', to: FIRST_GATE_SIGNAL + 10 })).toThrow('cannot read');
    expect(() => mutate(program, { gate: 10, kind: 'rewire', to: FIRST_GATE_SIGNAL + 50 })).toThrow('cannot read');
  });

  it('refuses a gate out of range and an unknown kind', () => {
    expect(() => mutate(program, { gate: 196, kind: 'stuck0' })).toThrow('out of range');
    expect(() => mutate(program, { gate: -1, kind: 'stuck0' })).toThrow('out of range');
    expect(() => mutate(program, { gate: 0, kind: 'flip' as 'stuck0' })).toThrow('unknown mutation kind');
  });
});

describe('faultPath', () => {
  it('shows where a broken gate changes the step, from the gate to the outputs', () => {
    // Gate 195 is the last output buffer (release): stuck at 0 it drops the release flag.
    const m = mutate(program, { gate: 195, kind: 'stuck0' });
    const releasing = { state: 1, inputs: (1 << 22) | (15 << 0) | (1 << 4) };
    expect(refStepCode(releasing.state, releasing.inputs) >>> 3).toBe(4);
    const path = faultPath(program, m, releasing.state, releasing.inputs);
    expect(path.gates).toEqual([195]);
    expect(path.outputs).toEqual([2]);
    expect(path.state).toEqual([]);
    expect(step(m.program, releasing.state, releasing.inputs)).toBe(
      step(program, releasing.state, releasing.inputs) & 0x1f,
    );
  });

  it('is empty where the mutant agrees with the original', () => {
    const m = mutate(program, { gate: 195, kind: 'stuck0' });
    const path = faultPath(program, m, 0, 0);
    expect(path.gates).toEqual([]);
    expect(path.outputs).toEqual([]);
    expect(path.state).toEqual([]);
  });
});
