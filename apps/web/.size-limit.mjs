import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Global Constraints of Plan 7A and spec §11: first-load JS of `/` and of every other route, and all JS of the site.
// Ruling R23 set `/` to 200 kB and other routes to 240 kB: Next 16 + React 19 alone measure about 136 kB.
// Simplified Chinese, the third language (src/i18n/core.ts), raised other routes to 247 kB: every message a route's
// client code reads now carries a Chinese copy too, and /vault/, the route with the most words, measured 244.82 kB on
// the vercel build of feat/web-zh (4 Dec 2026). `/` stays at 200 kB (198.11 kB): its story is in the HTML, not in JS.
const HOME_LIMIT = '200 kB';
const ROUTE_LIMIT = '247 kB';
// WOW Pick 2 raised the total from 900 to 920 kB: the Decision X-ray (/verify/#tx=) is a lazy chunk of about 11 kB
// (its report, both languages, the policy program and the drawing's nodes) that no first load carries, and its
// shared modules add a few copies (next.config.mjs, minChunkSize). The site measured 890.9 kB before it.
// WOW Pick 3 raised it to 930 kB: Sabotage (/proof/#sabotage=) adds about 19 kB, of which the lab is a lazy chunk of
// about 8.7 kB (the drawing, the map of the broken copy, the verdict, both languages and the 34 stories in Vietnamese),
// the run of a break grows the proof worker and its circuits chunk by about 4.5 kB (mutate, faultPath, storyOf and
// mutantDiff), and the frame and controls add 4.6 kB to the first load of /proof/ only; `/` gains nothing. The site
// measured 907.8 kB before it, 927.0 kB after.
// WOW Pick 5 keeps 930 kB: the site's own succession is a lazy chunk of about 2.7 kB (the footer line, the /proof/
// section, both languages and the chain check), in a build that has a showcase vault only. The vercel build of
// `npm run test:build` has one (test/build/paths.ts), as production will once deployments/deweb.json is committed,
// so CI measures that case: 929.95 kB on 2 Dec 2026. Then it raised it to 932 kB: on `/` the SDK may load only after
// the reader's intent (R18.18), so the slot waits until its place nears the viewport (src/succession/slot.tsx), which
// brought the site to 930.09 kB once the showcase vault went live on chain; 932 kB leaves about 1.9 kB of headroom.
// The vault page in plain words raised it to 933.5 kB: a status sentence for every state, who gets what per heir, each
// asset in sentences (a circuit NFT named for what it is) and the Drill and keeper explained, in both languages, in
// src/messages/vault-plain.messages.ts, which only /vault/ loads. It adds about 1.35 kB (931.36 to 932.71 kB on
// cb6418b); with the plain-words pages of #50, #51 and #52 the site measured 932.85 kB on 3 Dec 2026.
// Simplified Chinese raised it to 1012 kB: a Chinese copy of every message of the site (46 files, about 1,700
// strings), in every chunk that carries the English and the Vietnamese. Ideographs are three bytes each in UTF-8 and
// gzip shrinks them less than Latin text. The vercel build of feat/web-zh measured 1,010.25 kB on 4 Dec 2026, from
// 932.85 kB on main.
const TOTAL_LIMIT = '1012 kB';

/**
 * The build to measure, relative to apps/web: out/ by default. CI also measures the vercel build of
 * `npm run test:build` with SIZE_OUT=test/build/.out/vercel, since only that bundle carries the backend client.
 */
const DIR = process.env.SIZE_OUT?.trim() || 'out';
const OUT = resolve(fileURLToPath(new URL('./', import.meta.url)), DIR);
/** size-limit globs every path; staged copies get plain names, whatever characters the bundler put in its own. */
const STAGE = fileURLToPath(new URL('./.size/', import.meta.url));

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

const REBUILD =
  DIR === 'out' ? '`npm run build -w apps/web`' : '`npm run test:build -w apps/web` or the build of SIZE_OUT';
if (!existsSync(join(OUT, 'index.html'))) {
  throw new Error(`apps/web/${DIR} holds no build: run ${REBUILD} first.`);
}
if (existsSync(join(OUT, 'e2e'))) {
  throw new Error(`apps/web/${DIR} holds the e2e build: run ${REBUILD} first.`);
}

/** `/` for out/index.html, `/x/` for out/x/index.html, `/404` for out/404.html. */
function routeOf(file) {
  const rel = relative(OUT, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel.slice(0, -'.html'.length)}`;
}

/** The script files a page loads before it is interactive: every <script src>, except the nomodule fallback. */
function scriptsOf(file) {
  const files = [];
  for (const [tag] of readFileSync(file, 'utf8').matchAll(/<script\b[^>]*>/gi)) {
    const src = /\ssrc="([^"]+)"/i.exec(tag)?.[1];
    if (!src || /\snomodule\b/i.test(tag)) continue;
    if (!src.startsWith('/_next/')) throw new Error(`${routeOf(file)} loads a script from outside /_next/: ${src}`);
    const path = join(OUT, ...decodeURIComponent(src.split('?')[0]).split('/'));
    if (!existsSync(path)) throw new Error(`${routeOf(file)} loads ${src}, which is not in out/`);
    files.push(path);
  }
  if (files.length === 0) throw new Error(`${routeOf(file)} loads no script: the HTML of Next changed shape`);
  return files;
}

function stage(name, files) {
  const dir = join(STAGE, name);
  mkdirSync(dir, { recursive: true });
  return files.map((file, i) => {
    copyFileSync(file, join(dir, `${i}.js`));
    return `.size/${name}/${i}.js`;
  });
}

rmSync(STAGE, { recursive: true, force: true });
const pages = walk(OUT)
  .filter((f) => f.endsWith('.html'))
  .sort();

export default [
  ...pages.map((file, i) => ({
    name: `first load of ${routeOf(file)}`,
    path: stage(`route-${i}`, scriptsOf(file)),
    limit: routeOf(file) === '/' ? HOME_LIMIT : ROUTE_LIMIT,
    gzip: true,
  })),
  {
    name: 'all JavaScript of the site',
    path: stage(
      'all',
      walk(join(OUT, '_next', 'static')).filter((f) => f.endsWith('.js')),
    ),
    limit: TOTAL_LIMIT,
    gzip: true,
  },
];
