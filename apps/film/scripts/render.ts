// Renders the film's compositions to apps/film/out/ (gitignored): <id>.mp4, or one still with --still <frame>.
// It also writes out/loom-cues.json, where the sound of the Loom goes (a loom click per layer, a bell at the gate).
// Usage: npm run render -w apps/film -- [Loom] [LoomLoop] [Chain] [--still <frame>[,<frame>…]] [--browser <chrome path>]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { KNOTS, knotFrame, PULSE } from '../src/chain/chain-timeline';
import { FPS, FULL, LOOP, soundCues } from '../src/loom/timeline';

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const still = flag('--still');
const browserExecutable = flag('--browser') ?? null;
const ids = args.length ? args : ['Loom', 'LoomLoop', 'Chain'];
const out = fileURLToPath(new URL('../out/', import.meta.url));
mkdirSync(out, { recursive: true });
writeFileSync(
  `${out}loom-cues.json`,
  `${JSON.stringify(
    {
      fps: FPS,
      full: soundCues(FULL),
      loop: soundCues(LOOP),
      chain: { heartbeat: Math.round(knotFrame(KNOTS[1].at)), pulse: PULSE[0] },
    },
    null,
    1,
  )}\n`,
);

// The web app's sources import each other through `@/` (apps/web/tsconfig.json); the film imports a few of them.
const webSrc = fileURLToPath(new URL('../../web/src/', import.meta.url));
const serveUrl = await bundle({
  entryPoint: fileURLToPath(new URL('../src/index.ts', import.meta.url)),
  webpackOverride: (c) => ({
    ...c,
    resolve: { ...c.resolve, alias: { ...(c.resolve?.alias as Record<string, string>), '@': webSrc } },
  }),
});
for (const id of ids) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable });
  if (still !== undefined) {
    for (const frame of still.split(',')) {
      const file = `${out}${id}-${frame}.png`;
      await renderStill({ composition, serveUrl, frame: Number(frame), output: file, browserExecutable });
      console.log('wrote', file);
    }
    continue;
  }
  const file = `${out}${id}.mp4`;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    crf: 12,
    pixelFormat: 'yuv420p',
    outputLocation: file,
    browserExecutable,
    concurrency: 4,
    onProgress: ({ progress }) => {
      if (Math.round(progress * 100) % 25 === 0) process.stdout.write(`${id} ${Math.round(progress * 100)}%\r`);
    },
  });
  console.log('wrote', file);
}
