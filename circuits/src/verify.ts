import { refStepCode } from './model';
import { violations } from './properties';
import { POLICY_SEED_BLOCKS } from './seed-blocks';
import { lanes, runLanes, type Program } from './sim';
import { caseRank, isLifelike, type PropertyId, type StoryId, storyOf, violatedProperties } from './story';

/** Bit j (0..4) of the lane index, as a 32-lane word. */
const LANE = [0xaaaaaaaa | 0, 0xcccccccc | 0, 0xf0f0f0f0 | 0, 0xff00ff00 | 0, 0xffff0000 | 0];
/** 2^26 combinations / 32 lanes. */
const FULL_BLOCKS = 1 << 21;

export interface Failure {
  state: number;
  inputs: number;
  next: number;
  out: number;
  expectNext: number;
  expectOut: number;
  violations: number;
}

export interface VerifyReport {
  combos: number;
  mismatches: number;
  /** Violation count per property P1..P7. */
  violations: number[];
  firstFailures: Failure[];
  ms: number;
}

export interface VerifyOptions {
  maxFailures?: number;
  onProgress?: (done: number, total: number) => void;
  /**
   * Blocks between two onProgress calls: a positive whole number, 65 536 by default (32 calls for the full proof).
   * The last block always reports, so a run ends at done === total.
   */
  progressEvery?: number;
  /** Test hook: enumerate only the first `blocks` blocks of 32 combinations. */
  blocks?: number;
}

/**
 * Checks P1–P7 and P8 (equality with the reference model) for every (state, inputs).
 * combo = state | inputs << 3; block `blk` holds combos (blk << 5) .. (blk << 5) + 31, one per lane.
 */
export function verifyPolicy(p: Program, opts: VerifyOptions = {}): VerifyReport {
  if (p.nIn !== 23 || p.nOut !== 3 || p.nState !== 3) throw new Error('not a policy-shaped program');
  const t0 = performance.now();
  const blocks = opts.blocks ?? FULL_BLOCKS;
  const maxFailures = opts.maxFailures ?? 16;
  const every = opts.progressEvery ?? 0x10000;
  if (!Number.isSafeInteger(every) || every < 1) {
    throw new Error(`progressEvery must be a positive whole number, got ${every}`);
  }
  const buf = lanes(p);
  const state = Int32Array.of(LANE[0], LANE[1], LANE[2]);
  const inputs = new Int32Array(23);
  inputs[0] = LANE[3];
  inputs[1] = LANE[4];
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const firstFailures: Failure[] = [];
  let mismatches = 0;

  for (let blk = 0; blk < blocks; blk++) {
    for (let i = 2; i < 23; i++) inputs[i] = (blk >>> (i - 2)) & 1 ? -1 : 0;
    runLanes(p, state, inputs, buf);
    const n0 = buf.next[0], n1 = buf.next[1], n2 = buf.next[2];
    const o0 = buf.out[0], o1 = buf.out[1], o2 = buf.out[2];
    for (let lane = 0; lane < 32; lane++) {
      const combo = (blk << 5) | lane;
      const s = combo & 7;
      const v = combo >>> 3;
      const next = ((n0 >>> lane) & 1) | (((n1 >>> lane) & 1) << 1) | (((n2 >>> lane) & 1) << 2);
      const out = ((o0 >>> lane) & 1) | (((o1 >>> lane) & 1) << 1) | (((o2 >>> lane) & 1) << 2);
      const code = refStepCode(s, v);
      const bad = code !== (next | (out << 3));
      const vio = violations(s, v, next, out);
      if (bad) mismatches++;
      for (let j = 0; vio !== 0 && j < 7; j++) if (vio & (1 << j)) counts[j]++;
      if ((bad || vio !== 0) && firstFailures.length < maxFailures) {
        firstFailures.push({ state: s, inputs: v, next, out, expectNext: code & 7, expectOut: code >>> 3, violations: vio });
      }
    }
    if (opts.onProgress && ((blk + 1) % every === 0 || blk + 1 === blocks)) opts.onProgress(blk + 1, blocks);
  }
  return { combos: blocks * 32, mismatches, violations: counts, firstFailures, ms: performance.now() - t0 };
}

/** One combination where a program breaks the policy, with the reference model's answer and the story to tell. */
export interface Counterexample extends Failure {
  /** Every property the case violates (P8 when it differs from the model, which a counterexample always does). */
  properties: PropertyId[];
  /** The property its story is about, one of `properties`. */
  property: PropertyId;
  story: StoryId;
  /** A vault can meet this case (story.ts isLifelike). */
  lifelike: boolean;
}

export interface FirstViolationOptions {
  /**
   * A program the full proof has shown equal to the reference model on every combination: the unmutated policy,
   * `buildAll().program`. With it, a block is checked by comparing the two programs' outputs, 32 lanes in one word,
   * and only the lanes that differ are checked against the model; without it, every lane is (as verifyPolicy does).
   */
  reference?: Program;
  /** Blocks visited first, before every block in order. Default: POLICY_SEED_BLOCKS. */
  seeds?: readonly number[];
  onProgress?: (done: number, total: number) => void;
  /** Blocks between two onProgress calls, 65 536 by default; the last block always reports. */
  progressEvery?: number;
  /** Stops the run at the next progress point with an AbortError. */
  signal?: AbortSignal;
  /** Test hook: scan only the first `blocks` blocks after the seeds. */
  blocks?: number;
}

export interface FirstViolationReport {
  /** The case to show, or null when the program is right on every combination checked. */
  counterexample: Counterexample | null;
  /** Where it was found: among the seed blocks, or in the scan of every block. */
  phase: 'seeds' | 'scan' | null;
  /** Blocks of 32 combinations run, the seeds included. */
  blocksVisited: number;
  /** True when no counterexample was found and every block was checked: all 67 108 864 combinations hold. */
  complete: boolean;
  ms: number;
}

/**
 * Looks for a combination where `p` breaks P1–P8 and stops at the first block that holds one. It visits the seed
 * blocks first (the blocks that expose single-gate faults of AtropylePolicy v1, see POLICY_SEED_BLOCKS) and keeps the
 * best case among them; then, if they hold none, every block in order. A program with no violation is checked on all
 * 2^26 combinations, like verifyPolicy. Among several cases it returns the most serious lifelike one (story.ts
 * caseRank). verifyPolicy is unchanged: this is a separate loop.
 */
export function firstViolation(p: Program, opts: FirstViolationOptions = {}): FirstViolationReport {
  if (p.nIn !== 23 || p.nOut !== 3 || p.nState !== 3) throw new Error('not a policy-shaped program');
  const ref = opts.reference;
  if (ref && (ref.nIn !== 23 || ref.nOut !== 3 || ref.nState !== 3)) throw new Error('not a policy-shaped reference');
  const t0 = performance.now();
  const seeds = opts.seeds ?? POLICY_SEED_BLOCKS;
  const blocks = opts.blocks ?? FULL_BLOCKS;
  const every = opts.progressEvery ?? 0x10000;
  if (!Number.isSafeInteger(every) || every < 1) {
    throw new Error(`progressEvery must be a positive whole number, got ${every}`);
  }
  for (const s of seeds) {
    if (!Number.isInteger(s) || s < 0 || s >= FULL_BLOCKS) throw new Error(`seed block ${s} out of range`);
  }
  const total = seeds.length + blocks;
  const run = blockRunner(p, ref);
  let done = 0;
  const tick = () => {
    done++;
    if (done % every === 0 || done === total) {
      if (opts.signal?.aborted) throw abortError(opts.signal);
      opts.onProgress?.(done, total);
    }
  };
  const report = (counterexample: Counterexample | null, phase: FirstViolationReport['phase']) => ({
    counterexample,
    phase,
    blocksVisited: done,
    complete: counterexample === null && blocks === FULL_BLOCKS,
    ms: performance.now() - t0,
  });

  let best: Counterexample | null = null;
  let bestRank = Number.POSITIVE_INFINITY;
  for (const blk of seeds) {
    const found = run(blk);
    tick();
    if (found && found.rank < bestRank) {
      best = found.cx;
      bestRank = found.rank;
    }
  }
  if (best) return report(best, 'seeds');
  for (let blk = 0; blk < blocks; blk++) {
    const found = run(blk);
    tick();
    if (found) return report(found.cx, 'scan');
  }
  return report(null, null);
}

/** Runs one block and returns its best counterexample, or null. */
function blockRunner(
  p: Program,
  ref: Program | undefined,
): (blk: number) => { cx: Counterexample; rank: number } | null {
  const buf = lanes(p);
  const rbuf = ref ? lanes(ref) : null;
  const cone = ref ? coneOps(p, ref) : null;
  const state = Int32Array.of(LANE[0], LANE[1], LANE[2]);
  const inputs = new Int32Array(23);
  inputs[0] = LANE[3];
  inputs[1] = LANE[4];
  return (blk) => {
    for (let i = 2; i < 23; i++) inputs[i] = (blk >>> (i - 2)) & 1 ? -1 : 0;
    const n = buf.next;
    const o = buf.out;
    if (ref && rbuf && cone) {
      // Start from the reference's values and recompute only the ops that differ from it, and what they feed.
      runLanes(ref, state, inputs, rbuf);
      const v = buf.v;
      const ops = p.ops;
      v.set(rbuf.v);
      for (let c = 0; c < cone.length; c++) {
        const j = cone[c];
        v[ops[j + 1]] = ops[j] === 0 ? ~(v[ops[j + 2]] & v[ops[j + 3]]) : state[ops[j + 2]];
      }
      for (let i = 0; i < 3; i++) {
        n[i] = v[p.latchD[i]];
        o[i] = v[p.outIdx[i]];
      }
    } else {
      runLanes(p, state, inputs, buf);
      if (ref && rbuf) runLanes(ref, state, inputs, rbuf);
    }
    let suspects = -1;
    if (ref && rbuf) {
      const rn = rbuf.next;
      const ro = rbuf.out;
      suspects = (n[0] ^ rn[0]) | (n[1] ^ rn[1]) | (n[2] ^ rn[2]) | (o[0] ^ ro[0]) | (o[1] ^ ro[1]) | (o[2] ^ ro[2]);
      if (suspects === 0) return null;
    }
    let best: { cx: Counterexample; rank: number } | null = null;
    for (let lane = 0; lane < 32; lane++) {
      if (((suspects >>> lane) & 1) === 0) continue;
      const combo = (blk << 5) | lane;
      const s = combo & 7;
      const v = combo >>> 3;
      const next = ((n[0] >>> lane) & 1) | (((n[1] >>> lane) & 1) << 1) | (((n[2] >>> lane) & 1) << 2);
      const out = ((o[0] >>> lane) & 1) | (((o[1] >>> lane) & 1) << 1) | (((o[2] >>> lane) & 1) << 2);
      const code = refStepCode(s, v);
      if (code === (next | (out << 3))) continue;
      const c = {
        state: s,
        inputs: v,
        next,
        out,
        expectNext: code & 7,
        expectOut: code >>> 3,
        violations: violations(s, v, next, out),
      };
      const rank = caseRank(c);
      if (best && best.rank <= rank) continue;
      const story = storyOf(c);
      best = {
        cx: {
          ...c,
          properties: violatedProperties(c),
          property: story.property,
          story: story.id,
          lifelike: isLifelike(c),
        },
        rank,
      };
    }
    return best;
  };
}

/**
 * Where `p` answers differently from `ref`, block by block: the returned function runs block `blk` (combos
 * blk << 5 … (blk << 5) + 31, one per lane, as verifyPolicy numbers them) on both programs and returns a 32-bit mask
 * with bit `lane` set when the next state or an output differs there. For a single-gate mutant of the policy and the
 * policy itself as `ref`, it recomputes only the broken gate and what it feeds, so all 2^21 blocks take about as long
 * as one run of the policy. `ref` should be a program the proof has shown equal to the model (`buildAll().program`):
 * then a lane that differs is a case where `p` breaks P8. The Sabotage map paints these lanes.
 */
export function mutantDiff(p: Program, ref: Program): (blk: number) => number {
  if (p.nIn !== 23 || p.nOut !== 3 || p.nState !== 3) throw new Error('not a policy-shaped program');
  if (ref.nIn !== 23 || ref.nOut !== 3 || ref.nState !== 3) throw new Error('not a policy-shaped reference');
  const buf = lanes(p);
  const rbuf = lanes(ref);
  const cone = coneOps(p, ref);
  const state = Int32Array.of(LANE[0], LANE[1], LANE[2]);
  const inputs = new Int32Array(23);
  inputs[0] = LANE[3];
  inputs[1] = LANE[4];
  return (blk) => {
    if (!Number.isInteger(blk) || blk < 0 || blk >= FULL_BLOCKS) throw new Error(`block ${blk} out of range`);
    for (let i = 2; i < 23; i++) inputs[i] = (blk >>> (i - 2)) & 1 ? -1 : 0;
    runLanes(ref, state, inputs, rbuf);
    const n = buf.next;
    const o = buf.out;
    if (cone) {
      const v = buf.v;
      const ops = p.ops;
      v.set(rbuf.v);
      for (let c = 0; c < cone.length; c++) {
        const j = cone[c];
        v[ops[j + 1]] = ops[j] === 0 ? ~(v[ops[j + 2]] & v[ops[j + 3]]) : state[ops[j + 2]];
      }
      for (let i = 0; i < 3; i++) {
        n[i] = v[p.latchD[i]];
        o[i] = v[p.outIdx[i]];
      }
    } else {
      runLanes(p, state, inputs, buf);
    }
    const rn = rbuf.next;
    const ro = rbuf.out;
    return (n[0] ^ rn[0]) | (n[1] ^ rn[1]) | (n[2] ^ rn[2]) | (o[0] ^ ro[0]) | (o[1] ^ ro[1]) | (o[2] ^ ro[2]);
  };
}

/**
 * The ops of `p` whose value can differ from `ref`'s: an op that `ref` does not have with the same output signal,
 * opcode and inputs, or that reads such an op's output. Null when `p` cannot start from `ref`'s signal values
 * (another shape, or fewer signals). For a single-gate mutant this is the broken gate and its fan-out.
 */
function coneOps(p: Program, ref: Program): Int32Array | null {
  if (p.nIn !== ref.nIn || p.nState !== ref.nState || p.nSignals < ref.nSignals) return null;
  const defined = new Int32Array(p.nSignals).fill(-1);
  for (let j = 0; j < ref.ops.length; j += 4) defined[ref.ops[j + 1]] = j;
  const tainted = new Uint8Array(p.nSignals);
  const cone: number[] = [];
  for (let j = 0; j < p.ops.length; j += 4) {
    const op = p.ops[j];
    const out = p.ops[j + 1];
    const a = p.ops[j + 2];
    const b = p.ops[j + 3];
    const r = defined[out];
    const same =
      r >= 0 &&
      ref.ops[r] === op &&
      ref.ops[r + 2] === a &&
      ref.ops[r + 3] === b &&
      (op !== 0 || (tainted[a] === 0 && tainted[b] === 0));
    if (!same) {
      tainted[out] = 1;
      cone.push(j);
    }
  }
  // A signal `p` drives twice would make the copied value wrong for ops between the two: run `p` in full instead.
  const seen = new Uint8Array(p.nSignals);
  for (let j = 0; j < p.ops.length; j += 4) {
    if (seen[p.ops[j + 1]]) return null;
    seen[p.ops[j + 1]] = 1;
  }
  return Int32Array.from(cone);
}

function abortError(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) return signal.reason;
  const e = new Error('The run was stopped.');
  e.name = 'AbortError';
  return e;
}
