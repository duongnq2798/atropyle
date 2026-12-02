// npm run readme:hero -w apps/web: writes the README hero, docs/assets/hero-light.svg and hero-dark.svg, and the
// GitHub social preview, docs/assets/social-preview.png (the light hero at rest, 1280 × 640).
// The hero is the site's own drawing of the real policy circuit (src/home/netlist-geometry.ts, weave-path.ts): its 39
// NAND layers weave in, the wires that carry 1 when the owner goes silent light up (the hero's "silent" question,
// WIRE_V), the gold thread runs through and the release pin opens. CSS keyframes only, in the SVG itself; with
// prefers-reduced-motion the drawing shows at rest. Every letter is a path, from the site's font files through
// fontkit, so the SVG needs no font and loads nothing. test/unit/readme-hero.test.ts checks the committed files.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import * as fontkit from 'fontkit';
import { decompress } from 'wawoff2';
import { HERO_CASES } from '../src/home/hero-cases';
import { CIRCUIT } from '../src/home/hero-circuit';
import { THREAD, VIEW } from '../src/home/netlist-geometry';
import { dotsPath, threadPath, wirePaths } from '../src/home/weave-path';
import { themeTokens } from './lib/tokens';

/** 2:1, the GitHub social preview's shape. */
export const HERO = { w: 1200, h: 600 } as const;
const ASSETS = new URL('../../../docs/assets/', import.meta.url);
const SILENT = 1 << HERO_CASES.indexOf('silent');
/** The circuit at its own proportions under the title. */
const K = 0.76;
const CX = (HERO.w - VIEW.w * K) / 2;
const CY = 178;
/** One cycle of the loop, seconds. */
const CYCLE = 9;

type Font = fontkit.Font;
/** One instance of a variable font file of the site: WOFF2 decoded to TTF first (fontkit cannot vary a WOFF2 font). */
async function load(file: string, axes: Record<string, number>): Promise<Font> {
  const ttf = await decompress(readFileSync(new URL(`../src/fonts/files/${file}`, import.meta.url)));
  return (fontkit.create(Buffer.from(ttf)) as Font).getVariation(axes);
}

const r1 = (s: string) => s.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n) * 10) / 10));

/** `text` as one SVG path at (x, baseline y), `size` px, letter-spacing `track` px; returns its width too. */
function textPath(font: Font, text: string, x: number, y: number, size: number, track = 0): { d: string; w: number } {
  const run = font.layout(text);
  const s = size / font.unitsPerEm;
  let pen = 0;
  let d = '';
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i];
    const path = g.path.scale(s, -s).translate(x + pen + p.xOffset * s, y - p.yOffset * s);
    d += path.toSVG();
    pen += p.xAdvance * s + track;
  });
  return { d: r1(d), w: pen - track };
}

async function svg(theme: 'light' | 'dark'): Promise<string> {
  const t = themeTokens(theme);
  const display = await load('fraunces-latin-standard-normal.woff2', { opsz: 144, wght: 520 });
  const serif = await load('fraunces-latin-standard-normal.woff2', { opsz: 72, wght: 420 });
  const italic = await load('fraunces-latin-standard-italic.woff2', { opsz: 72, wght: 420 });
  const mono = await load('jetbrains-mono-latin-wght-normal.woff2', { wght: 460 });

  const title = textPath(display, 'Atropyle', 64, 92, 68, -0.8);
  const not = textPath(serif, 'Not a promise.', 64, 146, 38, -0.3);
  const circuit = textPath(italic, 'A circuit.', 64 + not.w + 14, 146, 38, -0.3);
  const facts = `${CIRCUIT.nands} NAND GATES · ${CIRCUIT.latches} LATCHES · ${CIRCUIT.depths} LAYERS · ${CIRCUIT.cases.toLocaleString('en-US')} CASES, EVERY ONE CHECKED`;
  const foot = textPath(mono, facts, 64, 578, 13.5, 0.9);

  const layers = new Map<number, { all: string; lit: string }>();
  for (const p of wirePaths()) {
    const l = layers.get(p.depth) ?? { all: '', lit: '' };
    l.all += p.d;
    if (p.v & SILENT) l.lit += p.d;
    layers.set(p.depth, l);
  }
  const pin = { x: THREAD[THREAD.length - 4], y: THREAD[THREAD.length - 3] };
  const pct = (s: number) => `${Math.round((s / CYCLE) * 1000) / 10}%`;
  const css = [
    `.w{animation:weave ${CYCLE}s infinite both}`,
    `.l{animation:lit ${CYCLE}s infinite both}`,
    `.t{stroke-dasharray:1 1;animation:thread ${CYCLE}s infinite both}`,
    `.p{animation:pin ${CYCLE}s infinite both}`,
    `.r{transform-box:fill-box;transform-origin:center;animation:ring ${CYCLE}s infinite both}`,
    `@keyframes weave{0%{opacity:0;transform:translateY(-8px)}${pct(0.35)}{opacity:1;transform:none}${pct(8.3)}{opacity:1}100%{opacity:0}}`,
    `@keyframes lit{0%,${pct(3.4)}{opacity:0}${pct(3.6)}{opacity:1}${pct(8.3)}{opacity:1}100%{opacity:0}}`,
    `@keyframes thread{0%,${pct(3.3)}{stroke-dashoffset:1}${pct(5.3)}{stroke-dashoffset:0}${pct(8.3)}{stroke-dashoffset:0}100%{stroke-dashoffset:1}}`,
    `@keyframes pin{0%,${pct(5.2)}{fill:${t.ink}}${pct(5.5)}{fill:${t.release}}${pct(8.3)}{fill:${t.release}}100%{fill:${t.ink}}}`,
    `@keyframes ring{0%,${pct(5.2)}{opacity:0;transform:scale(.3)}${pct(5.3)}{opacity:.9}${pct(6.4)}{opacity:0;transform:scale(2.4)}100%{opacity:0}}`,
    '@media (prefers-reduced-motion:reduce){.w,.l,.t,.p,.r{animation:none}.r{opacity:0}}',
  ].join('');
  const g: string[] = [];
  for (const [depth, l] of [...layers.entries()].sort(([a], [b]) => a - b)) {
    const delay = `animation-delay:${Math.round(depth * 0.055 * 1000) / 1000}s`;
    g.push(`<path class="w" style="${delay}" d="${l.all}" stroke="${t['line-strong']}" stroke-opacity=".75"/>`);
    if (l.lit) {
      const lit = `animation-delay:${Math.round(depth * 0.04 * 1000) / 1000}s`;
      g.push(`<path class="l" style="${lit}" d="${l.lit}" stroke="${t.thread}" stroke-width="1.5"/>`);
    }
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${HERO.w} ${HERO.h}" width="${HERO.w}" height="${HERO.h}" role="img" aria-labelledby="t">`,
    `<title id="t">Atropyle. Not a promise. A circuit. The real policy circuit: ${CIRCUIT.nands} NAND gates and ${CIRCUIT.latches} latches in ${CIRCUIT.depths} layers.</title>`,
    `<style>${css}</style>`,
    `<rect width="${HERO.w}" height="${HERO.h}" fill="${t.bg}"/>`,
    `<path d="${title.d}" fill="${t.ink}"/>`,
    `<path d="${not.d}" fill="${t.ink}"/>`,
    `<path d="${circuit.d}" fill="${t.thread}"/>`,
    `<g transform="translate(${CX} ${CY}) scale(${K})" fill="none" stroke-linecap="round">`,
    ...g,
    `<path d="${dotsPath()}" stroke="${t['ink-muted']}" stroke-width="3" opacity=".8"/>`,
    `<path d="${threadPath()}" stroke="${t.thread}" stroke-width="9" opacity=".22"/>`,
    `<path class="t" pathLength="1" d="${threadPath()}" stroke="${t.thread}" stroke-width="3"/>`,
    `<circle class="r" cx="${pin.x}" cy="${pin.y}" r="16" stroke="${t.release}" stroke-width="2.5"/>`,
    `<circle class="p" cx="${pin.x}" cy="${pin.y}" r="7" fill="${t.release}" stroke="none"/>`,
    '</g>',
    `<path d="${foot.d}" fill="${t['ink-muted']}"/>`,
    '</svg>',
    '',
  ].join('\n');
}

if (
  import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('readme-hero.ts')
) {
  for (const theme of ['light', 'dark'] as const) {
    const file = new URL(`hero-${theme}.svg`, ASSETS);
    const text = await svg(theme);
    writeFileSync(file, text);
    console.log(`wrote docs/assets/hero-${theme}.svg, ${(Buffer.byteLength(text) / 1024).toFixed(1)} kB`);
  }
  // The social preview: the light hero at rest (reduced motion), 1280 × 640.
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 }, reducedMotion: 'reduce' });
  await page.route('**/*', (route) => (route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  const light = readFileSync(new URL('hero-light.svg', ASSETS), 'utf8').replace(
    `width="${HERO.w}" height="${HERO.h}"`,
    'width="1280" height="640"',
  );
  await page.setContent(`<!doctype html><body style="margin:0">${light}</body>`);
  await page.screenshot({ path: new URL('social-preview.png', ASSETS).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await browser.close();
  console.log('wrote docs/assets/social-preview.png');
}
