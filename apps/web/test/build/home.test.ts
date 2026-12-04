import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { GEOMETRY_FILE } from '../../scripts/lib/netlist-layout';
import { XLAYER_EXPLORER } from '../../src/config/env';
import { MAINNET_FACTORY, MAINNET_SINCE } from '../../src/config/facts';
import witnessFile from '../../src/content/witness.json';
import { FILM_CAPTIONS, FILM_POSTER, FILM_SRC, FILM_YOUTUBE } from '../../src/home/film-src';
import { CIRCUIT } from '../../src/home/hero-circuit';
import { ASK } from '../../src/home/impl/ask-calls';
import { DEPTHS, NODES, THREAD, WIRE_V, WIRES } from '../../src/home/netlist-geometry';
import { recordView } from '../../src/home/record';
import { AGENT_INSTALL, AGENT_TOOLS } from '../../src/home/story-lines';
import { wirePaths } from '../../src/home/weave-path';
import { witnessOf } from '../../src/home/witness';
import { format } from '../../src/i18n/core';
import { formatCount } from '../../src/lib/count';
import { formatDay } from '../../src/lib/format';
import { explorerAddress } from '../../src/lib/links';
import { messages as home } from '../../src/messages/home.messages';
import { messages as rec } from '../../src/messages/record.messages';
import { messages as story } from '../../src/messages/story.messages';
import { outOf } from './paths';

/** The text a reader sees: tags and React's `<!-- -->` separators removed. */
const textOf = (html: string) => html.replace(/<[^>]*>/g, '');
const jsFiles = (root: string): string[] =>
  readdirSync(join(root, '_next'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.js'))
    .map((f) => join(root, '_next', f));
/** The first two dots of the weave: a string only the drawing has, once it is drawn. */
const MARKER = `M${NODES[0]} ${NODES[1]}h0M${NODES[2]} ${NODES[3]}h0`;
/**
 * The geometry and the wires' value signatures, as a minifier prints an array of whole numbers: what a chunk would
 * hold if a client module imported weave-svg, weave-path or netlist-geometry. MARKER cannot catch that, since the path
 * strings only exist once the code has run.
 */
const DATA = [
  NODES.slice(0, 16).join(','),
  WIRES.slice(0, 15).join(','),
  THREAD.join(','),
  WIRE_V.slice(0, 48).join(','),
];
/** gzip of index.html after the merge of 7B T5 into 7C (7C-T6-report.md, Step 0): the baseline of Task 6. */
const MERGE_GZIP = { vercel: 15_936, deweb: 15_465 } as const;
/**
 * Task 6's stage: its HTML (about 3 kB gzip), and the weave's second copy (Next's payload), which the stage pushes
 * past gzip's 32 KB window from its first copy, so it no longer compresses against it (about 3.3 kB; ruling R18 of
 * 7C-T6).
 */
const T6_GZIP = 7_000;
/**
 * Task 7a's story after the stage, written by server components in both languages (src/i18n/say.tsx): its words are
 * in the HTML twice (the DOM and Next's payload, past gzip's window from each other), in English and in Chinese,
 * with the closing Thread and the spine (about 5 kB). Set before the first build, from the copy's own gzip (ruling
 * R-T7a-3): a build over it trims words or markup, never this number.
 */
const T7A_GZIP = 6_000;
/**
 * Task 7b's record scene: three receipts with four transaction hashes and three addresses in full (hex, which gzip
 * cannot shrink), the vault's own thread and its knots, in both languages and twice (the DOM and Next's payload).
 * Measured against the same build without the scene (origin/main c6f730c): +6,493 B gzip on vercel (28,625 to
 * 35,118), +6,437 B on deweb. A build over it trims words or markup, never this number.
 */
const T7B_GZIP = 6_600;
/**
 * The plain-home pass: the three numbers under the hero, the two endings of a wallet after the stage, the trust band's
 * "For engineers" (with the netlist keccak in full, hex) and the plain words of the hero and the record, in both
 * languages and twice (the DOM and Next's payload), less the hero's facts and the record's addresses now short.
 * Measured on 3 Dec 2026 against the same builds from main (cb6418b): +3,683 B gzip on vercel (35,151 to 38,834),
 * +3,558 B on deweb (34,412 to 37,970). A build over it trims words or markup, never this number.
 */
const PLAIN_GZIP = 3_800;
/**
 * The film under the three numbers (src/home/film.tsx): its title and line in both languages, and the browser's own
 * player on vercel or the poster and the pending YouTube link on DeWEB, in the DOM and in Next's payload. Measured on
 * 4 Dec 2026 on the builds of feat/home-film: without the band's DOM, index.html drops 329 B gzip on vercel (39,523 to
 * 39,194) and 388 B on deweb (38,730 to 38,342); its copy in the payload stays. A build over it trims words or markup,
 * never this number.
 */
const FILM_GZIP = 700;
/**
 * Simplified Chinese, the third language: every Say of the home page writes a Chinese span too (src/i18n/say.tsx), in
 * the DOM and in Next's payload, and the settings carry a third language. Measured on 4 Dec 2026 on the builds of
 * feat/web-zh: 46,432 B gzip on vercel and 45,726 B on deweb, from about 39,500 and 38,700 B on main with the film.
 * A build over it trims words or markup, never this number.
 */
const ZH_GZIP = 7_000;
/**
 * The committed witness, read as unknown: `{}` (src/home/witness.ts, "no record") builds too, and the page then has
 * no scene and no hero link. Both builds read X Layer mainnet, the witness's own chain.
 */
const WITNESS = recordView(witnessFile, 196) ? witnessOf(witnessFile) : null;
/** The hero's section, from its <section> to its </section>: the stage below it has radios of its own. */
const hero = (page: string) => {
  const at = page.indexOf('<section class="hero');
  expect(at).toBeGreaterThanOrEqual(0);
  return page.slice(at, page.indexOf('</section>', at));
};

for (const target of ['vercel', 'deweb'] as const) {
  describe(`${target} home`, () => {
    const html = () => readFileSync(join(outOf(target), 'index.html'), 'utf8');
    /** The three numbers under the hero, from their <section> to its </section>. */
    const facts = () => {
      const page = html();
      const at = page.indexOf('data-testid="home-numbers"');
      expect(at).toBeGreaterThan(0);
      return page.slice(page.lastIndexOf('<section', at), page.indexOf('</section>', at) + 10);
    };

    it('prerenders the weave of the real netlist and ships none of its numbers as JavaScript', () => {
      const page = html();
      expect(page).toMatch(/<div class="weave" aria-hidden="true">/);
      expect(page.match(/class="weave-col"/g)).toHaveLength(DEPTHS);
      expect(page).toContain(
        '<div data-weave="thread" class="weave-layer" style="view-transition-name:atropyle-thread">',
      );
      // Once in the DOM and once in Next's payload of the same page, never a third time.
      const copies = page.split(MARKER).length - 1;
      expect(copies).toBeGreaterThanOrEqual(1);
      expect(copies).toBeLessThanOrEqual(2);
      // The data markers are written as the generated module writes them, so a chunk that bundled it would hold them.
      const source = readFileSync(GEOMETRY_FILE, 'utf8');
      for (const m of DATA) expect(source).toContain(m);
      let xray = 0;
      for (const file of jsFiles(outOf(target))) {
        const js = readFileSync(file, 'utf8');
        expect(js, file).not.toContain(MARKER);
        // WOW Pick 2: the Decision X-ray redraws the hero's nodes for a transaction's own inputs, so its lazy chunk
        // (only /verify/#tx= loads it: first-load.test.ts) holds NODES, and nothing else of the hero.
        const own = /["'`]xray-figure["'`]/.test(js);
        if (own) xray++;
        for (const m of own ? DATA.slice(1) : DATA) expect(js, file).not.toContain(m);
      }
      expect(xray).toBe(1);
      // The weave's CSS is in the layout's stylesheets (globals.css, src/home/home.css): still one render-blocking
      // stylesheet, as the two modules stay under Turbopack's 100 kB cap on merging a CSS chunk.
      expect(page.match(/<link[^>]*rel="stylesheet"/g)).toHaveLength(1);
      const gz = gzipSync(page).length;
      const first = page.indexOf(MARKER);
      const apart = page.indexOf(MARKER, first + 1) - first;
      console.info(
        `${target} index.html: ${page.length} B, ${gz} B gzip (merge ${MERGE_GZIP[target]} B, +${gz - MERGE_GZIP[target]}, ` +
          `T7a and T7b +${gz - MERGE_GZIP[target] - T6_GZIP}); ` +
          `the weave's two copies ${apart} B apart (gzip reaches 32 768 B back)`,
      );
      expect(gz).toBeLessThanOrEqual(
        MERGE_GZIP[target] + T6_GZIP + T7A_GZIP + T7B_GZIP + PLAIN_GZIP + FILM_GZIP + ZH_GZIP,
      );
    });

    it('asks the circuit without JavaScript: three native radios, three answers, the wires split by value', () => {
      const page = html();
      const radios = [...hero(page).matchAll(/<input[^>]*type="radio"[^>]*>/g)].map((m) => m[0]);
      expect(radios.map((r) => /value="([a-z])"/.exec(r)?.[1])).toEqual(['a', 's', 'l']);
      expect(radios.map((r) => /\schecked=""/.test(r))).toEqual([true, false, false]);
      expect(page.match(/data-for="[asl]"/g)).toHaveLength(3);
      // Once in the DOM (the RSC payload writes "data-v":…): one per lit signature of each layer.
      expect(page.match(/ data-v="[asl ]+"/g)).toHaveLength(wirePaths().filter((p) => p.v !== 0).length);
      expect(page).toMatch(/<span class="weave-pin" data-open="s"/);
      // Both builds read chain 196 with the SDK's deployment: the ask is there, invisible until hydration (R19).
      const ask = /<div[^>]*data-testid="ask-x-layer"[^>]*>/.exec(page)?.[0] ?? '';
      expect(ask).toMatch(/class="[^"]*\binvisible\b/);
      // The calldata stays in its lazy chunk (first-load.test.ts).
      for (const data of Object.values(ASK)) expect(page).not.toContain(data.slice(10, 74));
    });

    it('opens on the question with no eyebrow, the door for heirs, then three numbers with their evidence', () => {
      const page = html();
      const main = page.slice(page.indexOf('<main'));
      expect(main.slice(main.indexOf('<section'))).toMatch(/^<section[^>]*><div[^>]*><div[^>]*><h1/);
      const door = /<p data-testid="hero-door"[^>]*>(.*?)<\/p>/.exec(hero(page))?.[1] ?? '';
      expect(textOf(door)).toContain(home.en.heroHeirDoor);
      expect(door).toContain('href="/verify/"');
      // Right under the hero, before the story: server text in both languages, and in no script.
      expect(main.indexOf('data-testid="home-numbers"')).toBeLessThan(main.indexOf('class="story"'));
      const strip = facts();
      // \s matches the no-break spaces of glue(): both sides are read with every space as one.
      const text = textOf(strip).replace(/\s/g, ' ');
      for (const lang of ['en', 'zh'] as const) {
        const say = (k: keyof (typeof story)['en'], p = {}) => format(story[lang][k], p).replace(/\s/g, ' ');
        expect(text, lang).toContain(say('numKeysSay'));
        expect(text, lang).toContain(say('numKeysDoor', { date: formatDay(MAINNET_SINCE, lang) }));
        expect(text, lang).toContain(say('numCases', { none: 0, cases: formatCount(CIRCUIT.cases, lang) }));
        expect(text, lang).toContain(say('numKeys', { none: 0 }));
        if (WITNESS) expect(text, lang).toContain(say('numPaid', { min: 5, sec: 31 }));
      }
      expect(strip).toContain('href="/proof/"');
      expect(strip.includes('href="#record"')).toBe(WITNESS !== null);
      for (const file of jsFiles(outOf(target))) {
        const js = readFileSync(file, 'utf8');
        for (const k of ['numKeysSay', 'numCasesSay', 'compareYes3', 'trustCircuit'] as const) {
          expect(js, file).not.toContain(story.en[k]);
        }
      }
      const factory = explorerAddress(XLAYER_EXPLORER, MAINNET_FACTORY);
      if (target === 'vercel') {
        expect(strip).toContain(`href="${factory}"`);
      } else {
        // DeWEB: text until mount, no external href in the HTML (Quyết định 16, html-purity.test.ts).
        expect(strip).not.toContain(factory);
        expect(strip).toContain('data-external="pending"');
      }
    });

    it('shows the film under the three numbers: played from the site on vercel, its poster and a YouTube link on DeWEB', () => {
      const page = html();
      const main = page.slice(page.indexOf('<main'));
      const at = main.indexOf('data-testid="home-film"');
      expect(at).toBeGreaterThan(main.indexOf('data-testid="home-numbers"'));
      expect(at).toBeLessThan(main.indexOf('class="story"'));
      const film = main.slice(main.lastIndexOf('<section', at), main.indexOf('</section>', at) + 10);
      const text = textOf(film).replace(/\s/g, ' ');
      for (const lang of ['en', 'zh'] as const) {
        expect(text, lang).toContain(story[lang].filmTitle.replace(/\s/g, ' '));
        expect(text, lang).toContain(story[lang].filmSay.replace(/\s/g, ' '));
      }
      if (target === 'vercel') {
        const video = /<video[^>]*>/.exec(film)?.[0] ?? '';
        // Nothing loads before the reader presses play: no autoplay, no preload, and the browser's own controls.
        expect(video).toContain('preload="none"');
        expect(video).toContain('controls=""');
        expect(video).not.toContain('autoplay');
        expect(video).toContain(`poster="${FILM_POSTER}"`);
        expect(film).toContain(`<source src="${FILM_SRC}" type="video/mp4"/>`);
        expect(film).toMatch(
          new RegExp(`<track kind="captions" src="${FILM_CAPTIONS}" srcLang="en" label="English" default=""/>`, 'i'),
        );
        expect(film).not.toContain(FILM_YOUTUBE);
      } else {
        expect(film).not.toContain('<video');
        expect(film).not.toContain(FILM_SRC);
        expect(film).not.toContain(FILM_YOUTUBE);
        expect(film).toContain(`src="${FILM_POSTER}"`);
        expect(film).toContain('data-external="pending"');
      }
    });

    it('prerenders the stage: the default story, dated, with its controls inert until the page runs', () => {
      const page = html();
      const at = page.indexOf('data-testid="home-stage"');
      expect(at).toBeGreaterThan(0);
      const stage = page.slice(page.lastIndexOf('<section', at), page.indexOf('</section>', at));
      expect(stage).toContain('data-engine="prerender"');
      expect(stage).toContain('data-story="confirm"');
      const text = textOf(stage);
      for (const stamp of [
        'Day 0 · You make a vault',
        'Day 0 · Your first check-in',
        'Days 1–179 · No check-in comes',
        'Day 180 · Silence. The alarm',
        'Day 183 · A guardian confirms',
        'Day 194 · Through the gate',
      ]) {
        expect(text.replaceAll(' ', ' ')).toContain(stamp);
      }
      const inputs = [...stage.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
      expect(inputs).toHaveLength(4);
      for (const input of inputs) expect(input).toMatch(/\sdisabled=""/);
      expect(stage.match(/<button[^>]*\sdisabled=""/g)).toHaveLength(5);
      // Ruling R2: the stage's code is in the first load, its simulator is not.
      expect(stage).not.toContain('data-testid="home-stage-scrubber');
    });

    it('tells the story after the stage in server HTML, in order and in both languages, with no word of it in a script', () => {
      const page = html();
      const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
      const order = [
        'data-testid="home-quiet1"',
        'id="stage"',
        'id="compare"',
        'data-testid="home-quiet2"',
        'id="trust"',
        ...(WITNESS ? ['id="record"'] : []),
        'id="agent"',
        'id="rehearse"',
      ].map((marker) => main.indexOf(marker));
      for (const at of order) expect(at).toBeGreaterThan(0);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      const text = textOf(main).replaceAll('\u00A0', ' ');
      for (const lang of ['en', 'zh'] as const) {
        for (const k of [
          'quiet1',
          'compareTitle',
          'compareNo1',
          'compareYes3',
          'quiet2',
          'trustEdges',
          'trustEngineers',
          'agentTitle',
          'agentLine4',
          'closeTitle',
        ] as const) {
          expect(text, `${lang}.${k}`).toContain(story[lang][k].replaceAll('\u00A0', ' '));
        }
      }
      // The count reads the same in English and Chinese, so it stands once, in no language span.
      expect(formatCount(CIRCUIT.cases, 'zh')).toBe(formatCount(CIRCUIT.cases, 'en'));
      expect(main).toContain(`</span>${formatCount(CIRCUIT.cases, 'en')}</span>`);
      for (const tool of AGENT_TOOLS) expect(main).toContain(`>${tool}</code>`);
      expect(main).toContain(AGENT_INSTALL);
      for (const href of ['/proof/#limits', '/status/', '/developers/', '/create/#drill']) {
        expect(main).toContain(`href="${href}"`);
      }
      // Server text only: / has no JavaScript to spare (7C-T6 report), and Say needs none.
      for (const file of jsFiles(outOf(target))) {
        const js = readFileSync(file, 'utf8');
        for (const k of ['quiet2', 'agentLine4', 'closeTitle', 'trustLine'] as const) {
          expect(js, file).not.toContain(story.en[k]);
        }
      }
    });

    it('replays one real vault after the trust band: its final frame in the HTML, the hero linked to it (T7b)', () => {
      const page = html();
      const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
      const witness = WITNESS;
      if (!witness) {
        // No record: no scene, and no way to it from the hero.
        expect(main).not.toContain('id="record"');
        expect(page).not.toContain('data-testid="hero-record"');
        return;
      }
      const plain = (s: string) => s.replaceAll('\u00A0', ' ');
      // The hero's way in for a reader with no wallet, in both languages.
      const link = /<a href="#record" data-testid="hero-record"[^>]*>(.*?)<\/a>/.exec(hero(page))?.[1] ?? '';
      for (const lang of ['en', 'zh'] as const) expect(plain(textOf(link))).toContain(plain(rec[lang].link));
      const at = main.indexOf('id="record"');
      const scene = main.slice(main.lastIndexOf('<section', at), main.indexOf('</section>', at));
      expect(scene).toContain(`data-vault="${witness.vault}"`);
      const text = plain(textOf(scene));
      for (const k of ['title', 'ownerTitle', 'alarmTitle', 'none'] as const) {
        for (const lang of ['en', 'zh'] as const) expect(text, `${lang}.${k}`).toContain(plain(rec[lang][k]));
      }
      // The final frame: the payment's block and chain time, and every transaction of the story in full.
      expect(scene).toContain('>77,144,967<');
      expect(scene).toContain('>01:00:03<');
      expect(scene).toContain('--v0:77144636;--v1:77144967');
      for (const s of witness.steps) expect(scene).toContain(s.tx);
      if (target === 'vercel') {
        for (const s of witness.steps) expect(scene).toContain(`href="https://www.oklink.com/xlayer/tx/${s.tx}"`);
      } else {
        expect(scene).not.toContain('oklink.com');
      }
      expect(scene).toContain(`href="/vault/#${witness.vault}"`);
      expect(scene).toContain(`href="/verify/#${witness.vault}"`);
      // The vault's own thread (threadSignature).
      expect(scene).toMatch(/data-thread=""[^>]*data-state="releasedInherit"[^>]*data-signed="true"/);
      // Server text only: the record's words are in no script.
      for (const file of jsFiles(outOf(target))) {
        const js = readFileSync(file, 'utf8');
        for (const k of ['lead', 'paidNew', 'none', 'link'] as const) expect(js, file).not.toContain(rec.en[k]);
        expect(js, file).not.toContain(witness.steps[0].tx);
      }
    });

    it('prints the text read from the chain only inside [data-untrusted] (R18.6)', () => {
      const page = html();
      const witness = WITNESS;
      if (!witness) {
        expect(page).not.toContain('data-untrusted');
        return;
      }
      const words = [...new Set(witness.assets.flatMap((a) => [a.untrusted.symbol, a.untrusted.name]))];
      expect(words.length).toBeGreaterThan(0);
      const scripts = /<script\b[^>]*>[\s\S]*?<\/script>/g;
      // The DOM: every occurrence is the whole text of a <bdi data-untrusted>.
      const dom = page.replace(scripts, '');
      const marked = dom.replace(/<bdi data-untrusted=""[^>]*>[^<]*<\/bdi>/g, '');
      for (const w of words) {
        expect(dom, w).toContain(`>${w}</bdi>`);
        expect(marked, w).not.toContain(w);
      }
      // Next's payload: every occurrence is the child of an element marked the same way.
      const payload = (page.match(scripts) ?? []).join('\n');
      for (const w of words) {
        const esc = JSON.stringify(w).slice(1, -1);
        let i = payload.indexOf(esc);
        expect(i, w).toBeGreaterThan(0);
        while (i >= 0) {
          expect(payload.slice(Math.max(0, i - 160), i), w).toContain('data-untrusted');
          i = payload.indexOf(esc, i + 1);
        }
      }
    });
  });
}
