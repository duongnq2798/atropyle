import { lanes, type Program, runLanes } from './sim';

/**
 * Single-gate mutations of a flattened program, for the Sabotage view and the mutation score. Everything here works on
 * a copy: a mutant is a local program in memory, never a netlist anyone deploys.
 *
 * Gates are numbered 0 … n-1 in run order, over the NAND ops only (LATCH ops are skipped): gate g of the policy is the
 * g-th NAND of `buildAll().program.ops`, which drives signal 2 + nIn + nState + g, and whose two input wires are
 * entries 2g and 2g + 1 of the web app's WIRES.
 */

/**
 * - `stuck0`: the gate's output is always 0 (its inputs are tied to the constant 1).
 * - `stuck1`: the gate's output is always 1 (its inputs are tied to the constant 0).
 * - `rewire`: one input pin is wired to another, earlier signal.
 * - `and`: the gate computes AND instead of NAND (an inverter is added after it).
 */
export const MUTATION_KINDS = ['stuck0', 'stuck1', 'rewire', 'and'] as const;
export type MutationKind = (typeof MUTATION_KINDS)[number];

export interface Mutation {
  /** Gate index in run order, NAND ops only. */
  gate: number;
  kind: MutationKind;
  /** `rewire` only: the pin that moves, 0 (a) or 1 (b). Default 0. */
  pin?: 0 | 1;
  /** `rewire` only: the signal the pin moves to, an input, a latch or an earlier gate. Default: see rewireTarget. */
  to?: number;
}

export interface Mutant {
  /** The mutation with every default filled in. */
  mutation: Required<Pick<Mutation, 'gate' | 'kind'>> & Pick<Mutation, 'pin' | 'to'>;
  /** The mutated copy. Signal numbers of the original keep their meaning; `and` adds one signal at the end. */
  program: Program;
  /** The signal the broken gate drives (the same number as in the original). */
  out: number;
  /** The two signals that feed the broken gate in the original. */
  was: readonly [number, number];
  /** The two signals that feed it in the copy (for `and`, the inputs of its NAND before the added inverter). */
  pins: readonly [number, number];
}

/** Op offsets (into `ops`, stride 4) of every NAND, in run order: gateOps(p)[g] is gate g. */
export function gateOps(p: Program): Int32Array {
  const at: number[] = [];
  for (let j = 0; j < p.ops.length; j += 4) if (p.ops[j] === 0) at.push(j);
  return Int32Array.from(at);
}

/** Number of NAND gates (196 for AtropylePolicy v1). */
export function nandCount(p: Program): number {
  let n = 0;
  for (let j = 0; j < p.ops.length; j += 4) if (p.ops[j] === 0) n++;
  return n;
}

/**
 * The default `rewire` target of a gate's pin: the nearest earlier signal (counting down from the gate's own output)
 * that is not a constant and does not already feed the gate. For a gate whose inputs are both the signal just before
 * it, that is the one before that. Undefined only when no such signal exists.
 */
export function rewireTarget(p: Program, gate: number): number | undefined {
  const j = opOf(p, gate);
  const out = p.ops[j + 1];
  const a = p.ops[j + 2];
  const b = p.ops[j + 3];
  for (let s = out - 1; s >= 2; s--) if (s !== a && s !== b) return s;
  return undefined;
}

/** A mutated copy of `p`; `p` is not changed. Throws on a gate or target out of range. */
export function mutate(p: Program, m: Mutation): Mutant {
  if (!(MUTATION_KINDS as readonly string[]).includes(m.kind)) throw new Error(`unknown mutation kind ${m.kind}`);
  const j = opOf(p, m.gate);
  const out = p.ops[j + 1];
  const was = [p.ops[j + 2], p.ops[j + 3]] as const;
  let ops = p.ops.slice();
  let nSignals = p.nSignals;
  let gateCount = p.gateCount;
  let pins: readonly [number, number];
  let mutation: Mutant['mutation'] = { gate: m.gate, kind: m.kind };

  if (m.kind === 'stuck0') {
    pins = [1, 1];
  } else if (m.kind === 'stuck1') {
    pins = [0, 0];
  } else if (m.kind === 'rewire') {
    const pin = m.pin ?? 0;
    if (pin !== 0 && pin !== 1) throw new Error(`pin must be 0 or 1, got ${pin}`);
    const to = m.to ?? rewireTarget(p, m.gate);
    if (to === undefined) throw new Error(`gate ${m.gate} has no signal to rewire to`);
    // Straight-line order: a pin may read only a signal computed before the gate (or an input or a latch).
    if (!Number.isInteger(to) || to < 0 || to >= out || !isDefinedBefore(p, j, to)) {
      throw new Error(`gate ${m.gate} cannot read signal ${to}`);
    }
    pins = pin === 0 ? [to, was[1]] : [was[0], to];
    mutation = { gate: m.gate, kind: m.kind, pin, to };
  } else {
    // AND: the NAND drives a new signal at the end, and an added inverter drives the gate's own output from it.
    const tmp = nSignals++;
    gateCount++;
    pins = was;
    const grown = new Int32Array(p.ops.length + 4);
    grown.set(p.ops.subarray(0, j), 0);
    grown.set([0, tmp, was[0], was[1], 0, out, tmp, tmp], j);
    grown.set(p.ops.subarray(j + 4), j + 8);
    ops = grown;
  }
  if (m.kind !== 'and') {
    ops[j + 2] = pins[0];
    ops[j + 3] = pins[1];
  }
  return {
    mutation,
    program: { ...p, ops, nSignals, gateCount, latchD: p.latchD.slice(), outIdx: p.outIdx.slice() },
    out,
    was,
    pins,
  };
}

/** Values of every signal (0 or 1) of one step of `p`, constants included. */
export function signalValues(p: Program, state: number, inputs: number): Uint8Array {
  const st = new Int32Array(p.nState);
  const inp = new Int32Array(p.nIn);
  for (let i = 0; i < p.nState; i++) st[i] = (state >>> i) & 1 ? -1 : 0;
  for (let i = 0; i < p.nIn; i++) inp[i] = (inputs >>> i) & 1 ? -1 : 0;
  const b = lanes(p);
  runLanes(p, st, inp, b);
  return Uint8Array.from(b.v, (x) => x & 1);
}

export interface FaultPath {
  /** Signal values of the original program, for the original's signals. */
  original: Uint8Array;
  /** Signal values of the mutant, for the original's signals (the mutant's extra `and` signal is left out). */
  mutant: Uint8Array;
  /** Gates (original numbering) whose output differs between the two: the path the fault takes, in run order. */
  gates: number[];
  /** State bits (0 A, 1 R, 2 X) whose next value differs. */
  state: number[];
  /** Outputs (0 alarm, 1 cancel, 2 release) that differ. */
  outputs: number[];
}

/** Where a mutant's step differs from the original's for one (state, inputs): the counterexample's path. */
export function faultPath(original: Program, mutant: Mutant, state: number, inputs: number): FaultPath {
  const a = signalValues(original, state, inputs);
  const b = signalValues(mutant.program, state, inputs).subarray(0, original.nSignals);
  const at = gateOps(original);
  const gates: number[] = [];
  for (let g = 0; g < at.length; g++) {
    const s = original.ops[at[g] + 1];
    if (a[s] !== b[s]) gates.push(g);
  }
  // The mutant keeps the original's latchD and outIdx, so both read the same signal numbers.
  const differs = (idx: Int32Array) => Array.from(idx.keys()).filter((i) => a[idx[i]] !== b[idx[i]]);
  return {
    original: a,
    mutant: Uint8Array.from(b),
    gates,
    state: differs(original.latchD),
    outputs: differs(original.outIdx),
  };
}

function opOf(p: Program, gate: number): number {
  if (!Number.isInteger(gate) || gate < 0) throw new Error(`gate ${gate} out of range`);
  let n = 0;
  for (let j = 0; j < p.ops.length; j += 4) {
    if (p.ops[j] !== 0) continue;
    if (n === gate) return j;
    n++;
  }
  throw new Error(`gate ${gate} out of range (the program has ${n} gates)`);
}

/** True when signal `s` is a constant, an input, or the output of an op before offset `j`. */
function isDefinedBefore(p: Program, j: number, s: number): boolean {
  if (s < 2 + p.nIn) return true;
  for (let k = 0; k < j; k += 4) if (p.ops[k + 1] === s) return true;
  return false;
}
