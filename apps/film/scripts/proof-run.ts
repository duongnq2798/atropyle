// Runs the exhaustive proof of the policy circuit in Node, with @atropyle/circuits, and writes what the film draws of
// it to src/data/proof-run.json: how many blocks of 32 cases were done at each moment of the real run, the total, and
// the result. The proof field of the Loom fills in this order and at this pace: no random noise.
// Usage: npm run proof-run -w apps/film   (needs `npm run build -w circuits` first)
import { writeFileSync } from 'node:fs';
import { buildAll, verifyPolicy } from '@atropyle/circuits';

const EVERY = 1 << 14;
const program = buildAll().program;
const marks: [number, number][] = [[0, 0]];
const t0 = performance.now();
const report = verifyPolicy(program, {
  progressEvery: EVERY,
  onProgress: (done) => marks.push([done, Math.round(performance.now() - t0)]),
});
if (report.mismatches !== 0 || report.violations.some((n) => n !== 0)) {
  throw new Error(`the proof failed: ${report.mismatches} mismatches, violations ${report.violations.join(',')}`);
}
const out = {
  note: 'One real run of verifyPolicy(buildAll().program) in Node: [blocks of 32 cases done, ms since the start]. Written by apps/film/scripts/proof-run.ts.',
  node: process.version,
  combos: report.combos,
  mismatches: report.mismatches,
  violations: report.violations,
  ms: Math.round(report.ms),
  marks,
};
writeFileSync(new URL('../src/data/proof-run.json', import.meta.url), `${JSON.stringify(out)}\n`);
console.log(
  `${report.combos} cases, ${report.mismatches} mismatches, ${Math.round(report.ms)} ms, ${marks.length} marks`,
);
