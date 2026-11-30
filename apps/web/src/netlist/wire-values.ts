/**
 * The wire values of the policy circuit for any question, at runtime (WOW Pick 2, the Decision X-ray; Pick 3 shares
 * it). It runs the circuit the hero draws, gate by gate, on the reader's own device: no SDK, no viem and no circuits
 * package, so the chunk that imports it stays small. Only lazy chunks import it; the home page and every first bundle
 * keep the values the build computed (WIRE_V of src/home/netlist-geometry.ts).
 *
 * The program is the circuits package's flattened `Program` (sim.ts), written out by `npm run geometry -w apps/web`
 * into ./program.ts (PROGRAM, which callers pass in: the build's own scripts import this file before it exists): test/unit/wire-values.test.ts fails when it no longer matches `buildAll().program`, and checks
 * that this simulator gives what the package's own simulator gives.
 */

/** The fields of the circuits package's `Program` this file reads; that type fits it. */
export interface NetlistProgram {
  readonly nIn: number;
  readonly nOut: number;
  readonly nState: number;
  readonly nSignals: number;
  /** Stride 4: [0, out, a, b] = NAND, [1, out, slot, 0] = LATCH (out = the state bit `slot` before the step). */
  readonly ops: ArrayLike<number>;
  /** The signal each state bit takes after the step. */
  readonly latchD: ArrayLike<number>;
  readonly outIdx: ArrayLike<number>;
}

/** One question to the policy: the 3 state bits, and the 23 input bits as the vault packs them (bit i = input i). */
export interface LaneVector {
  state: number;
  inputs: number;
}

/**
 * The value of every signal in each vector, 32 lanes at a time as the circuits package runs it: bit j of entry s is
 * signal s in vectors[j]. One to eight vectors, so a signature stays in 0 … 255; the hero asks three.
 */
export function signalLanes(p: NetlistProgram, vectors: readonly LaneVector[]): Int32Array {
  if (vectors.length < 1 || vectors.length > 8) {
    throw new Error(`signalLanes takes 1 to 8 vectors, got ${vectors.length}`);
  }
  const state = new Int32Array(p.nState);
  const v = new Int32Array(p.nSignals);
  vectors.forEach((x, lane) => {
    for (let i = 0; i < p.nState; i++) if ((x.state >> i) & 1) state[i] |= 1 << lane;
    for (let i = 0; i < p.nIn; i++) if ((x.inputs >>> i) & 1) v[2 + i] |= 1 << lane;
  });
  // Signal 0 is the constant 0 and signal 1 the constant 1 (every lane).
  v[0] = 0;
  v[1] = -1;
  const ops = p.ops;
  for (let j = 0; j < ops.length; j += 4) {
    v[ops[j + 1]] = ops[j] === 0 ? ~(v[ops[j + 2]] & v[ops[j + 3]]) : state[ops[j + 2]];
  }
  const mask = (1 << vectors.length) - 1;
  return v.map((x) => x & mask);
}

/** Depth of every signal: inputs and latch outputs 0, a NAND one more than its deeper input. Ops are in run order. */
export function signalDepths(p: NetlistProgram): Int32Array {
  const depth = new Int32Array(p.nSignals);
  for (let j = 0; j < p.ops.length; j += 4) {
    const out = p.ops[j + 1];
    depth[out] = p.ops[j] === 0 ? 1 + Math.max(depth[p.ops[j + 2]], depth[p.ops[j + 3]]) : 0;
  }
  return depth;
}

/** Every value of one step of the circuit, in the orders the drawing uses. */
export interface WireValues {
  /** 0 or 1 for every signal, constants included. */
  signals: Uint8Array;
  /**
   * 0 or 1 for every wire of WIRES (src/home/netlist-geometry.ts): both inputs of every NAND, in op order. A wire
   * carries its source's value.
   */
  wires: Uint8Array;
  /** The state after the step, as the 3 bits of the vault's state code. */
  next: number;
  /** The outputs, as the step's `out` byte: bit 0 alarm, bit 1 cancel, bit 2 release. */
  out: number;
}

/** One step of the policy for `state` (3 bits) and `inputs` (23 bits), with every wire's value. */
export function wireValues(p: NetlistProgram, state: number, inputs: number): WireValues {
  const lane = signalLanes(p, [{ state, inputs }]);
  const signals = Uint8Array.from(lane, (x) => x & 1);
  const wires: number[] = [];
  for (let j = 0; j < p.ops.length; j += 4) {
    if (p.ops[j] !== 0) continue;
    wires.push(signals[p.ops[j + 2]], signals[p.ops[j + 3]]);
  }
  let next = 0;
  for (let i = 0; i < p.nState; i++) next |= signals[p.latchD[i]] << i;
  let out = 0;
  for (let i = 0; i < p.nOut; i++) out |= signals[p.outIdx[i]] << i;
  return { signals, wires: Uint8Array.from(wires), next, out };
}
