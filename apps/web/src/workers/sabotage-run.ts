import {
  buildAll,
  faultPath,
  firstViolation,
  MUTATION_KINDS,
  type MutationKind,
  mutantDiff,
  mutate,
  nandCount,
  type Program,
  storyOf,
} from '@atropyle/circuits';
import type { SabotageOut } from './sabotage-protocol';

/**
 * A Sabotage run (WOW Pick 3), in the proof worker: break one gate of a local copy of the policy circuit, show the
 * first case it gets wrong, then check every one of the 2^26 cases and report, dot by dot of the map, where the copy
 * answers differently from the policy. The policy is the repository's own circuit (buildAll), the circuit the proof on
 * the same page reads from X Layer and checks; nothing here reads the chain or writes anywhere.
 */

/** Blocks of 32 cases in all: 2^21. */
export const SABOTAGE_BLOCKS = 1 << 21;
/** Blocks per dot of the map: 64 inputs of each starting state. */
const BLOCKS_PER_DOT = 16;
/** Dots per region of the map: 2^17. */
export const SABOTAGE_DOTS = SABOTAGE_BLOCKS / BLOCKS_PER_DOT;
/** Blocks between two looks at the clock: 256 dots. */
const CHUNK = 4096;
/** At most one progress message per this many milliseconds, and always the last. */
const THROTTLE_MS = 80;

let policy: Program | null = null;

/** The policy circuit, compiled once per worker. */
export function policyProgram(): Program {
  policy ??= buildAll().program;
  return policy;
}

function popcount(x: number): number {
  let v = x - ((x >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export interface SabotageRunOptions {
  /** Test hook: check only the first `blocks` blocks (the run then reports no `sabotage-done`). */
  blocks?: number;
  now?: () => number;
}

/** Runs one break and posts every message of it, in order. Throws on a gate or kind out of range. */
export function runSabotage(
  gate: number,
  kind: MutationKind,
  post: (m: SabotageOut, transfer?: Transferable[]) => void,
  opts: SabotageRunOptions = {},
): void {
  const now = opts.now ?? (() => performance.now());
  const t0 = now();
  const p = policyProgram();
  if (!(MUTATION_KINDS as readonly string[]).includes(kind)) throw new Error(`unknown mutation kind ${kind}`);
  if (!Number.isInteger(gate) || gate < 0 || gate >= nandCount(p)) throw new Error(`gate ${gate} out of range`);
  const m = mutate(p, { gate, kind });
  post({ type: 'sabotage-start', gate: { gate, kind, out: m.out, was: m.was, pins: m.pins } });

  const found = (cx: NonNullable<ReturnType<typeof firstViolation>['counterexample']>, phase: 'seeds' | 'scan') => {
    const f = faultPath(p, m, cx.state, cx.inputs);
    const path = { original: f.original, mutant: f.mutant, gates: f.gates, state: f.state, outputs: f.outputs };
    post({ type: 'sabotage-found', cx, story: storyOf(cx).text, path, phase, ms: now() - t0 }, [
      f.original.buffer,
      f.mutant.buffer,
    ]);
  };

  // The seed blocks catch every caught single-gate mutant of the policy in a few milliseconds (circuits seeds.ts).
  const seeded = firstViolation(m.program, { reference: p, blocks: 0 }).counterexample;
  if (seeded) found(seeded, 'seeds');
  let shown = seeded !== null;

  const blocks = Math.min(opts.blocks ?? SABOTAGE_BLOCKS, SABOTAGE_BLOCKS);
  const diff = mutantDiff(m.program, p);
  const dots = new Uint8Array(SABOTAGE_DOTS);
  let failing = 0;
  let sent = 0;
  let last = now();
  for (let start = 0; start < blocks; start += CHUNK) {
    const end = Math.min(start + CHUNK, blocks);
    for (let blk = start; blk < end; blk++) {
      const mask = diff(blk);
      if (mask === 0) continue;
      failing += popcount(mask);
      dots[blk >>> 4] |= (mask | (mask >>> 8) | (mask >>> 16) | (mask >>> 24)) & 0xff;
      if (!shown) {
        // No seed block broke: this block is the first that does. Its best case is the one to show.
        const cx = firstViolation(m.program, { reference: p, seeds: [blk], blocks: 0 }).counterexample;
        if (cx) {
          found(cx, 'scan');
          shown = true;
        }
      }
    }
    const t = now();
    if (t - last >= THROTTLE_MS || end === blocks) {
      last = t;
      // Whole dots only: a dot's 16 blocks are done when its last one is.
      const upTo = Math.floor(end / BLOCKS_PER_DOT);
      const masks = dots.slice(sent, upTo);
      post({ type: 'sabotage-progress', from: sent, masks, blocks: end, failing }, [masks.buffer]);
      sent = upTo;
    }
  }
  if (blocks === SABOTAGE_BLOCKS) post({ type: 'sabotage-done', failing, ms: now() - t0 });
}
