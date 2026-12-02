import { CIRCUIT } from '../../../web/src/home/hero-circuit';
import { DEPTHS, LATCHES, NANDS, NODES, THREAD, VIEW, WIRES } from '../../../web/src/home/netlist-geometry';
import { segment, threadPath } from '../../../web/src/home/weave-path';
import { PROGRAM } from '../../../web/src/netlist/program';
import { signalDepths, wireValues } from '../../../web/src/netlist/wire-values';

/**
 * The circuit the Loom weaves: the hero's own drawing of the policy netlist (apps/web/src/home), split into its 39
 * NAND layers, with the wire values of one real decision of the processor on X Layer.
 */

/**
 * The decision the film lights: the Drill A payout, tx 0x16702040…5357 in block 77,144,967. The trace of that tx
 * carries step(3, state 0x01, inputs 0x250040) and the answer next 0x05, out 0x04 (packages/sdk/test/unit/fixtures/
 * decision-drill-a.json; the SDK reads the input bytes little-endian, so the 23 bits are 0x400025). State 1 is the
 * alarm window, next state 5 is released to heirs, out bit 2 is the release output.
 */
export const DECISION = {
  tx: '0x1670204020064e6141dd6fb69bc29ba649c77b4d8f05b1d59b45095160995357',
  block: 77144967,
  state: 1,
  inputs: 0x400025,
  next: 5,
  out: 4,
} as const;

export { CIRCUIT, DEPTHS, LATCHES, NANDS, VIEW };

export interface LoomLayer {
  /** 1 … DEPTHS. */
  depth: number;
  /** Where the layer's gates stand, 0 at the left edge of the view and 1 at the right. */
  at: number;
  /** Every wire entering this layer's gates. */
  wires: string;
  /** The wires entering this layer that carry 1 in DECISION. */
  lit: string;
  /** This layer's NAND gates, as x, y pairs. */
  gates: number[];
}

/** x, y of signal s in the view (0 and 1 are the constants and have no node). */
export function nodeOf(s: number): [number, number] {
  return [NODES[(s - 2) * 2], NODES[(s - 2) * 2 + 1]];
}

export const VALUES = wireValues(PROGRAM, DECISION.state, DECISION.inputs);
const DEPTH = signalDepths(PROGRAM);

function buildLayers(): LoomLayer[] {
  const layers: LoomLayer[] = Array.from({ length: DEPTHS }, (_, i) => ({
    depth: i + 1,
    at: 0,
    wires: '',
    lit: '',
    gates: [],
  }));
  const seen = new Set<string>();
  for (let i = 0, w = 0; i < WIRES.length; i += 5, w++) {
    const [x1, y1, x2, y2, depth] = [WIRES[i], WIRES[i + 1], WIRES[i + 2], WIRES[i + 3], WIRES[i + 4]];
    const part = `M${x1} ${y1}${segment(x1, y1, x2, y2)}`;
    if (seen.has(part)) continue;
    seen.add(part);
    const layer = layers[depth - 1];
    layer.wires += part;
    if (VALUES.wires[w] === 1) layer.lit += part;
  }
  const ops = PROGRAM.ops;
  for (let j = 0; j < ops.length; j += 4) {
    if (ops[j] !== 0) continue;
    const s = ops[j + 1];
    layers[DEPTH[s] - 1].gates.push(...nodeOf(s));
  }
  for (const layer of layers) {
    let x = 0;
    for (let k = 0; k < layer.gates.length; k += 2) x += layer.gates[k];
    layer.at = layer.gates.length ? x / (layer.gates.length / 2) / VIEW.w : layer.depth / DEPTHS;
  }
  return layers;
}

export const LAYERS: readonly LoomLayer[] = buildLayers();

/** The 23 input bits of DECISION, top to bottom, with the node each one enters at. */
export const INPUT_BITS: readonly { i: number; v: number; x: number; y: number }[] = Array.from(
  { length: PROGRAM.nIn },
  (_, i) => {
    const [x, y] = nodeOf(2 + i);
    return { i, v: (DECISION.inputs >>> i) & 1, x, y };
  },
);

/** The three state bits (the latches), with their value before the step. */
export const STATE_BITS: readonly { i: number; v: number; x: number; y: number }[] = Array.from(
  { length: PROGRAM.nState },
  (_, i) => {
    const [x, y] = nodeOf(2 + PROGRAM.nIn + i);
    return { i, v: (DECISION.state >> i) & 1, x, y };
  },
);

/** The gold thread of the hero, edge to edge. */
export const THREAD_D = threadPath();

/** The release output, where the thread ends: its last node before the right edge (as weave-svg.tsx places the pin). */
export const PIN = { x: THREAD[THREAD.length - 4], y: THREAD[THREAD.length - 3] } as const;

/** The NAND gates drawn once every layer is in: one per NAND op of the program. */
export function gatesIn(layers: readonly LoomLayer[]): number {
  return layers.reduce((n, l) => n + l.gates.length / 2, 0);
}
