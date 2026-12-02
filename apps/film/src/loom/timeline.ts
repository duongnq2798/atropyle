import proofRun from '../data/proof-run.json';
import { CIRCUIT, DEPTHS, LAYERS } from './circuit';

/**
 * When each part of the Loom happens, in frames at 30 fps. FULL is the cold open of the film (12.5 s), LOOP the 6 s
 * loop for a post: it weaves, lights and opens the gate, then fades back to bare paper so its last frame meets its
 * first.
 */
export interface LoomTiming {
  frames: number;
  /** Black to vellum. */
  dawn: [number, number];
  /** Layer 1 starts to weave at layer0; each next layer perLayer frames later; each takes layerDraw frames. */
  layer0: number;
  perLayer: number;
  layerDraw: number;
  /** The 23 input bits light from bits0, one every perBit frames. */
  bits0: number;
  perBit: number;
  /** The gold thread runs through, and the wires that carry 1 light, layer by layer. */
  sweep: [number, number];
  /** The release pin opens like a gate. */
  gate: [number, number];
  /** The camera pulls back over the proof field as it fills; null in the loop. */
  field: [number, number] | null;
  title: [number, number] | null;
  /** Back to bare paper (the loop only). */
  dusk: [number, number] | null;
}

export const FPS = 30;

export const FULL: LoomTiming = {
  frames: 375,
  dawn: [0, 24],
  layer0: 18,
  perLayer: 4,
  layerDraw: 10,
  bits0: 176,
  perBit: 2,
  sweep: [204, 252],
  gate: [250, 268],
  field: [262, 322],
  title: [316, 375],
  dusk: null,
};

export const LOOP: LoomTiming = {
  frames: 180,
  dawn: [0, 1],
  layer0: 2,
  perLayer: 2,
  layerDraw: 8,
  bits0: 84,
  perBit: 1,
  sweep: [100, 136],
  gate: [134, 148],
  field: null,
  title: null,
  dusk: [160, 180],
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** 0 → 1 across [a, b]. */
export function progress(frame: number, [a, b]: [number, number]): number {
  return b <= a ? (frame >= a ? 1 : 0) : clamp01((frame - a) / (b - a));
}

/** Smooth 0 → 1 → 1 (cubic in and out). */
export function inOut(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** How far layer `depth` (1 … DEPTHS) is drawn at `frame`, 0 → 1. */
export function layerProgress(t: LoomTiming, frame: number, depth: number): number {
  const a = t.layer0 + (depth - 1) * t.perLayer;
  return progress(frame, [a, a + t.layerDraw]);
}

/** The frame each layer starts to weave: one loom click each. */
export function layerStarts(t: LoomTiming): number[] {
  return Array.from({ length: DEPTHS }, (_, i) => t.layer0 + i * t.perLayer);
}

/** Layers fully drawn at `frame`. */
export function layersDone(t: LoomTiming, frame: number): number {
  let n = 0;
  for (let d = 1; d <= DEPTHS; d++) if (layerProgress(t, frame, d) >= 1) n++;
  return n;
}

/** NAND gates fully drawn at `frame`: the counter of the weave. */
export function gatesDrawn(t: LoomTiming, frame: number): number {
  let n = 0;
  for (const l of LAYERS) if (layerProgress(t, frame, l.depth) >= 1) n += l.gates.length / 2;
  return n;
}

/** The input bits lit at `frame`, 0 … 23. */
export function bitsLit(t: LoomTiming, frame: number): number {
  return Math.max(0, Math.min(23, Math.floor((frame - t.bits0) / t.perBit) + 1));
}

/** One real run of the proof (src/data/proof-run.json): its total, its result, and [blocks done, ms] marks. */
export interface ProofRun {
  combos: number;
  mismatches: number;
  violations: number[];
  ms: number;
  marks: [number, number][];
}

/** Dots per region of the proof map: 2^26 cases / 8 starting states / 64 cases a dot. */
export const DOTS_PER_REGION = 2 ** 17;
/** Cases one dot index covers across the eight regions: 64 cases in each starting state. */
export const CASES_PER_INDEX = 64 * 8;

/**
 * The camera over the proof field: screen pixels per dot, from a close-up of single dots (Z0) back to the whole map
 * (Z1: 1024 dots in 820 px), at an even pace in log scale across t.field.
 */
export const Z0 = 36;
export const Z1 = 820 / 1024;
export function zoomAt(t: LoomTiming, frame: number): number {
  if (!t.field) return Z1;
  return Z0 * (Z1 / Z0) ** inOut(progress(frame, t.field));
}

/**
 * Dot indices checked at `frame`, in the order the proof runs them: dot p of every starting state is done at block
 * 16p + 15, and verifyPolicy runs the blocks in order. The checked square of each region stays about FRONT px wide on
 * screen as the camera pulls back, so the fill shows at every zoom; it covers the whole region before the camera
 * stops.
 */
export const FRONT = 560;
export function dotsChecked(t: LoomTiming, frame: number): number {
  if (!t.field || frame < t.field[0]) return 0;
  return Math.min(DOTS_PER_REGION, Math.floor((FRONT / zoomAt(t, frame)) ** 2));
}

/**
 * The counter of the field: cases checked at `frame`. It stops at the run's total, 67,108,864; a run with a mismatch
 * or a violation counts nothing.
 */
export function casesSealed(t: LoomTiming, run: ProofRun, frame: number): number {
  if (run.mismatches !== 0 || run.violations.some((n) => n !== 0)) return 0;
  return Math.min(run.combos, dotsChecked(t, frame) * CASES_PER_INDEX);
}

/** Where the sound goes, in frames: a loom click per layer, a low bell when the gate opens. */
export function soundCues(t: LoomTiming): { clicks: number[]; bell: number } {
  return { clicks: layerStarts(t), bell: t.gate[0] + 2 };
}

export const TOTAL_CASES = CIRCUIT.cases;

/** The run behind the field: src/data/proof-run.json (npm run proof-run -w apps/film). */
export const PROOF_RUN: ProofRun = {
  ...proofRun,
  marks: proofRun.marks.map(([b, ms]) => [b, ms] as [number, number]),
};
