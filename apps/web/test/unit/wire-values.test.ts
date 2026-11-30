// @vitest-environment node
import { readFileSync } from 'node:fs';
import { buildAll, lanes, runLanes, stepBytes } from '@atropyle/circuits';
import { describe, expect, it } from 'vitest';
import { heroAsk } from '../../scripts/lib/hero-ask';
import { PROGRAM_FILE, renderProgramModule } from '../../scripts/lib/netlist-layout';
import { NODES, WIRE_V, WIRES } from '../../src/home/netlist-geometry';
import { PROGRAM } from '../../src/netlist/program';
import { signalLanes, wireValues } from '../../src/netlist/wire-values';
import { wireList, xrayDrawing, xrayPins } from '../../src/netlist/xray-paths';

const program = buildAll().program;

/**
 * The Drill A payout on X Layer mainnet (tx 0x16702040…5357, block 77,144,967), as the processor received it in its
 * step() call (packages/sdk/test/unit/fixtures/decision-drill-a.json): state grace (1), inputs 0x400025 (idle 5,
 * threshold 2, no votes, k 0, not alive, window done). The processor answered next 5 (released to the heirs), out 4.
 */
const DRILL_A = { state: 1, inputs: 0x400025, next: 5, out: 4 };

/** A small deterministic generator, so a failure names the same vector every run. */
function* vectors(n: number): Generator<{ state: number; inputs: number }> {
  let x = 0x9e3779b9;
  for (let i = 0; i < n; i++) {
    x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + i) >>> 0;
    yield { state: x & 7, inputs: (x >>> 3) & 0x7fffff };
  }
}

describe('the program of the wire-values chunk', () => {
  it('is the policy netlist of this repository (run `npm run geometry -w apps/web` after a circuit change)', () => {
    expect(readFileSync(PROGRAM_FILE, 'utf8').replace(/\r\n/g, '\n')).toBe(renderProgramModule(program));
    expect(PROGRAM.nIn).toBe(23);
    expect(PROGRAM.nState).toBe(3);
  });
});

describe('wireValues', () => {
  it('gives what the circuits package simulator gives, signal by signal, for 500 questions', () => {
    for (const v of vectors(500)) {
      const own = signalLanes(PROGRAM, [v]);
      const state = Int32Array.from({ length: program.nState }, (_, i) => ((v.state >> i) & 1 ? -1 : 0));
      const inputs = Int32Array.from({ length: program.nIn }, (_, i) => ((v.inputs >>> i) & 1 ? -1 : 0));
      const b = lanes(program);
      runLanes(program, state, inputs, b);
      expect(Array.from(own, (x) => x & 1)).toEqual(Array.from(b.v, (x) => x & 1));
    }
  });

  it('answers as the on-chain encoding does (stepBytes), next state and outputs', () => {
    for (const v of vectors(200)) {
      const ref = stepBytes(
        program,
        Uint8Array.of(v.state),
        Uint8Array.of(v.inputs & 0xff, (v.inputs >>> 8) & 0xff, v.inputs >>> 16),
      );
      const own = wireValues(PROGRAM, v.state, v.inputs);
      expect([own.next, own.out]).toEqual([ref.next[0], ref.out[0]]);
    }
  });

  it("gives every wire the hero's own values for its three questions (WIRE_V)", () => {
    heroAsk(program).vectors.forEach((q, j) => {
      const own = wireValues(PROGRAM, q.state, q.inputs);
      expect(own.wires).toHaveLength(WIRE_V.length);
      expect(Array.from(own.wires)).toEqual(WIRE_V.map((v) => (v >> j) & 1));
    });
  });

  it('decides the Drill A payout as the processor did on mainnet: grace to released, release out', () => {
    const v = wireValues(PROGRAM, DRILL_A.state, DRILL_A.inputs);
    expect([v.next, v.out]).toEqual([DRILL_A.next, DRILL_A.out]);
  });
});

describe('the X-ray drawing', () => {
  it('rebuilds WIRES from NODES and the program, wire for wire', () => {
    expect(wireList()).toEqual([...WIRES]);
  });

  it('lights exactly the wires that carry 1, layer by layer from the left, each wire once', () => {
    const v = wireValues(PROGRAM, DRILL_A.state, DRILL_A.inputs);
    const d = xrayDrawing(v);
    const depths = d.lit.map((l) => l.depth);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
    expect(new Set(depths).size).toBe(depths.length);
    for (let i = 1; i < d.lit.length; i++) expect(d.lit[i].at).toBeGreaterThan(d.lit[i - 1].at);
    // The release output sits in the last column: the sweep reaches it last.
    expect(d.lit.at(-1)?.depth).toBe(39);
    const segments = (s: string) => s.split('M').length - 1;
    const lit = d.lit.reduce((n, l) => n + segments(l.d), 0);
    expect(lit).toBeGreaterThan(0);
    expect(lit).toBeLessThan(segments(d.base));
    expect(segments(d.base)).toBeLessThanOrEqual(WIRES.length / 5);
  });

  it('marks the 23 input pins, the 3 latches and the 3 outputs where the hero draws their nodes', () => {
    const v = wireValues(PROGRAM, DRILL_A.state, DRILL_A.inputs);
    const pins = xrayPins(v);
    expect(pins.filter((p) => p.kind === 'input')).toHaveLength(23);
    expect(pins.filter((p) => p.kind === 'state')).toHaveLength(3);
    expect(pins.filter((p) => p.kind === 'output').map((p) => p.on)).toEqual([false, false, true]);
    const onInputs = pins.filter((p) => p.kind === 'input' && p.on).map((p) => p.bit);
    // 0x400025: idle 5 (bits 0 and 2), threshold 2 (bit 5), window done (bit 22).
    expect(onInputs).toEqual([0, 2, 5, 22]);
    expect(pins.filter((p) => p.kind === 'state' && p.on).map((p) => p.bit)).toEqual([0]);
    const first = pins[0];
    expect([first.left, first.top]).toEqual([
      Math.round((NODES[0] / 1200) * 100_000) / 1000,
      Math.round((NODES[1] / 520) * 100_000) / 1000,
    ]);
  });
});
