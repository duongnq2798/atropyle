/**
 * Writes src/seed-blocks.ts: the blocks firstViolation visits first. Run with `npm run seeds -w circuits` after a
 * change to the policy circuit; test/mutation-score.test.ts fails when a caught mutation is no longer caught among them.
 *
 * Method: every single-gate mutation of every kind is run on a fixed sample of blocks (deterministic, no randomness at
 * run time): a walk over all blocks, plus every block of an owner check-in a vault can send (alive, idle 0, no votes).
 * Each mutation's target is the best case (story.ts caseRank) the sample shows for it. When the sample shows no
 * lifelike case (story.ts isLifelike), every block is scanned with mutantDiff, and the best lifelike case anywhere
 * becomes the target; a mutation with no lifelike failing case keeps the sample's best case, or the scan's first one.
 * So a mutation is shown with a lifelike case exactly when it has one. A greedy cover then picks, best first, the
 * fewest blocks that give every mutation its target.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MUTATION_KINDS, mutate, nandCount } from './mutate';
import { buildAll } from './policy';
import { caseRank, isLifelike, STORY_IDS } from './story';
import { firstViolation, mutantDiff } from './verify';

const SAMPLE = 8192;
const FULL_BLOCKS = 1 << 21;

const original = buildAll().program;
const gates = nandCount(original);

// A fixed sample of distinct blocks: a 21-bit LCG walk, then the all-zero and all-one blocks.
const sample: number[] = [0, FULL_BLOCKS - 1];
{
  const seen = new Set(sample);
  let x = 0x1d872b;
  while (sample.length < SAMPLE) {
    x = (Math.imul(x, 1103515245) + 12345) & (FULL_BLOCKS - 1);
    if (!seen.has(x)) {
      seen.add(x);
      sample.push(x);
    }
  }
  // Every owner check-in a vault can send: alive, idle 0, no votes; each threshold, k and window (the 32 lanes of a
  // block hold the state and idle bits 0 and 1).
  for (let t = 1; t <= 15; t++) {
    for (let k = 0; k <= 5; k++) {
      for (let wd = 0; wd <= 1; wd++) {
        const blk = ((t << 4) | (k << 18) | (1 << 21) | (wd << 22)) >>> 2;
        if (!seen.has(blk)) {
          seen.add(blk);
          sample.push(blk);
        }
      }
    }
  }
}

/** Ranks below this are lifelike cases (story.ts caseRank). */
const LIFELIKE = STORY_IDS.length;

interface Row {
  name: string;
  /** Best rank per sample index, Infinity when the block does not catch it. */
  ranks: Map<number, number>;
  target: number;
}

const rows: Row[] = [];
const extra = new Set<number>();
const noLifelike: string[] = [];
let redundant = 0;
const t0 = performance.now();
for (const kind of MUTATION_KINDS) {
  for (let gate = 0; gate < gates; gate++) {
    const m = mutate(original, { gate, kind });
    const ranks = new Map<number, number>();
    let target = Number.POSITIVE_INFINITY;
    for (const blk of sample) {
      const r = firstViolation(m.program, { reference: original, seeds: [blk], blocks: 0 }).counterexample;
      if (!r) continue;
      const rank = caseRank(r);
      ranks.set(blk, rank);
      if (rank < target) target = rank;
    }
    if (target >= LIFELIKE) {
      // No lifelike case in the sample: look at every block for one.
      const diff = mutantDiff(m.program, original);
      let first = -1;
      for (let blk = 0; blk < FULL_BLOCKS; blk++) {
        const mask = diff(blk);
        if (mask === 0) continue;
        if (first < 0) first = blk;
        let lifelike = false;
        for (let lane = 0; lane < 32 && !lifelike; lane++) {
          const combo = (blk << 5) | lane;
          if ((mask >>> lane) & 1 && isLifelike({ state: combo & 7, inputs: combo >>> 3 })) lifelike = true;
        }
        if (!lifelike) continue;
        const r = firstViolation(m.program, { reference: original, seeds: [blk], blocks: 0 }).counterexample;
        if (!r) throw new Error(`${kind}:${gate}: block ${blk} differs but shows no counterexample`);
        const rank = caseRank(r);
        extra.add(blk);
        ranks.set(blk, rank);
        if (rank < target) target = rank;
      }
      if (first < 0) {
        redundant++;
        continue;
      }
      if (ranks.size === 0) {
        const r = firstViolation(m.program, { reference: original, seeds: [first], blocks: 0 }).counterexample;
        if (!r) throw new Error(`${kind}:${gate}: block ${first} differs but shows no counterexample`);
        extra.add(first);
        target = caseRank(r);
        ranks.set(first, target);
      }
      if (target >= LIFELIKE) noLifelike.push(`${kind}:${gate}`);
    }
    rows.push({ name: `${kind}:${gate}`, ranks, target });
  }
  process.stdout.write(`${kind} done (${((performance.now() - t0) / 1000).toFixed(0)} s)\n`);
}

// Greedy cover: the block that gives the most uncovered mutations their target, then the next.
const seeds: number[] = [];
const left = new Set(rows);
const candidates = [...sample, ...extra];
while (left.size > 0) {
  let bestBlk = -1;
  let bestGain = 0;
  for (const blk of candidates) {
    let gain = 0;
    for (const r of left) if (r.ranks.get(blk) === r.target) gain++;
    if (gain > bestGain) {
      bestGain = gain;
      bestBlk = blk;
    }
  }
  if (bestBlk < 0) throw new Error('no block covers what is left');
  seeds.push(bestBlk);
  for (const r of [...left]) if (r.ranks.get(bestBlk) === r.target) left.delete(r);
}

/** Eight numbers to a line, so the file stays readable. */
function rows8(xs: number[]): string {
  const lines: string[] = [];
  for (let i = 0; i < xs.length; i += 8) lines.push(`  ${xs.slice(i, i + 8).join(', ')},`);
  return lines.join('\n');
}

const file = join(import.meta.dirname, 'seed-blocks.ts');
writeFileSync(
  file,
  `// Generated by \`npm run seeds -w circuits\` (src/seeds.ts). Do not edit by hand.

/**
 * Blocks of 32 combinations (block b holds the inputs whose bits 2 … 22 are b) that expose every caught single-gate
 * mutation of AtropylePolicy v1 (${MUTATION_KINDS.join(', ')}), each with the best case a sample of ${sample.length} blocks
 * shows for it, or the best lifelike case of all blocks when the sample shows none. Best first.
 */
export const POLICY_SEED_BLOCKS: readonly number[] = [
${rows8(seeds)}
];
`,
);
console.log(
  `${rows.length} caught, ${redundant} redundant; ${seeds.length} seed blocks; ${((performance.now() - t0) / 1000).toFixed(0)} s`,
);
console.log(`caught with no lifelike failing case: ${noLifelike.join(', ') || 'none'}`);
