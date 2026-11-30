import { NODES, VIEW } from '@/home/netlist-geometry';
import { segment } from '@/home/weave-path';
import { PROGRAM } from './program';
import { signalDepths, type WireValues } from './wire-values';

/**
 * The hero's drawing of the policy circuit, rebuilt at runtime for one question: the same nodes (NODES), the same
 * wires in the same curves (segment of weave-path.ts), and the values wireValues computed. Every wire runs from its
 * source's node to its NAND's node, as netlistGeometry draws WIRES (test/unit/wire-values.test.ts checks the two
 * agree), so only NODES and the program ship: WIRES would add four times their size.
 */

/** NAND layer of every signal (0 for inputs and latches). */
export const DEPTH: Int32Array = signalDepths(PROGRAM);

/** x, y of a signal in the view (0 and 1 are the constants and have no node). */
export function nodeOf(s: number): [number, number] {
  return [NODES[(s - 2) * 2], NODES[(s - 2) * 2 + 1]];
}

/** x1, y1, x2, y2 and the target's depth for both inputs of every NAND, in op order: WIRES, from NODES. */
export function wireList(): number[] {
  const out: number[] = [];
  const ops = PROGRAM.ops;
  for (let j = 0; j < ops.length; j += 4) {
    if (ops[j] !== 0) continue;
    const to = nodeOf(ops[j + 1]);
    for (const src of [ops[j + 2], ops[j + 3]]) out.push(...nodeOf(src), ...to, DEPTH[ops[j + 1]]);
  }
  return out;
}

export interface XrayLayer {
  depth: number;
  /** Where the layer's gates stand, 0 at the left edge and 1 at the right: when the sweep reaches it. */
  at: number;
  /** The wires entering this layer that carry 1. */
  d: string;
}

export interface XrayDrawing {
  /** Every wire, once. */
  base: string;
  /** The wires that carry 1, one path per layer, left to right. */
  lit: XrayLayer[];
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** The paths of the drawing for one step's values. A wire drawn twice (both inputs of a NAND tied) is drawn once. */
export function xrayDrawing(v: WireValues): XrayDrawing {
  const wires = wireList();
  const seen = new Set<string>();
  let base = '';
  const lit = new Map<number, XrayLayer>();
  for (let i = 0, w = 0; i < wires.length; i += 5, w++) {
    const [x1, y1, x2, y2, depth] = wires.slice(i, i + 5);
    const part = `M${x1} ${y1}${segment(x1, y1, x2, y2)}`;
    if (seen.has(part)) continue;
    seen.add(part);
    base += part;
    if (v.wires[w] !== 1) continue;
    const layer = lit.get(depth) ?? { depth, at: round3(x2 / VIEW.w), d: '' };
    layer.d += part;
    lit.set(depth, layer);
  }
  return { base, lit: [...lit.values()].sort((a, b) => a.depth - b.depth) };
}

export type PinKind = 'input' | 'state' | 'output';

export interface XrayPin {
  kind: PinKind;
  /** The input bit, the state bit, or the output bit (0 alarm, 1 cancel, 2 release). */
  bit: number;
  on: boolean;
  /** Percent of the view, for an HTML mark that keeps its size however the view stretches. */
  left: number;
  top: number;
  /** As XrayLayer.at. */
  at: number;
}

/** The marks of the drawing: the 23 input pins and 3 latches of column 0, and the 3 outputs. */
export function xrayPins(v: WireValues): XrayPin[] {
  const pin = (kind: PinKind, bit: number, s: number): XrayPin => {
    const [x, y] = nodeOf(s);
    return {
      kind,
      bit,
      on: v.signals[s] === 1,
      left: round3((x / VIEW.w) * 100),
      top: round3((y / VIEW.h) * 100),
      at: round3(x / VIEW.w),
    };
  };
  const pins: XrayPin[] = [];
  for (let i = 0; i < PROGRAM.nIn; i++) pins.push(pin('input', i, 2 + i));
  const ops = PROGRAM.ops;
  for (let j = 0; j < ops.length; j += 4) if (ops[j] === 1) pins.push(pin('state', ops[j + 2], ops[j + 1]));
  for (let i = 0; i < PROGRAM.nOut; i++) pins.push(pin('output', i, PROGRAM.outIdx[i]));
  return pins;
}
