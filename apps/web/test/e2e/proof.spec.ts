import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  expectAccessible,
  expectAccessibleInBothThemes,
  openSettings,
  setStoredLang,
  setStoredTheme,
} from './helpers.ts';
import { captureScreens, SCREEN_MATRIX, shouldCapture } from './screens.ts';

const XLAYER = JSON.parse(readFileSync(new URL('../../../../deployments/xlayer.json', import.meta.url), 'utf8')) as {
  circuits: { netlistKeccak: { policy: string } };
};
const KECCAK = XLAYER.circuits.netlistKeccak.policy;
/** All 2^26 cases in the production worker: about 20 s on a laptop, a few minutes on a loaded machine. */
const FULL_RUN_MS = 300_000;
const ROWS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9'] as const;
const PLATE = 1024 * 1024;
/** PROOF_BLOCKS of src/proof/paint.ts: blocks of 32 cases in the full proof. */
const FULL_BLOCKS = 2 ** 21;

/** The phone of R18.13's shots. */
const PHONE = { width: 390, height: 844 };

const proofUrl = (siteUrl: string) => new URL('proof/', siteUrl).href;
const harnessUrl = (siteUrl: string, hash = '') => new URL(`e2e/proof/${hash}`, siteUrl).href;

/** True when the page is wider than the window: a reader on a 390 px phone would scroll sideways. */
const scrollsSideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

/** The map's plate: the role="img" that holds the canvas, named by its count of cases. */
const mapPlate = (page: Page) => page.getByTestId('proof-map').getByRole('img', { name: /situations checked/ });

/**
 * The reader reaches the rows: they light only once the list is on screen (useRowsSeen), and a run that '#auto'
 * started, with no press to bring the map up, ends with the rows under the fold.
 */
async function readRows(page: Page): Promise<void> {
  await page.locator('#proof-props-title').evaluate((e) => e.scrollIntoView({ block: 'start' }));
}

/**
 * A passed full proof, every row lit (the stagger takes about 1.3 s once the reader reaches the rows), then back at the
 * top: the rows stay lit, and a full-page shot shows the sticky map where it starts.
 */
async function passed(page: Page): Promise<void> {
  await expect(page.getByTestId('proof-verdict')).toHaveAttribute('data-ok', 'true', { timeout: FULL_RUN_MS });
  await expect(page.getByTestId('proof-verdict')).toHaveAttribute('data-full', 'true');
  await readRows(page);
  for (const row of ROWS) await expect(page.getByTestId(`proof-prop-${row}`)).toHaveAttribute('data-state', 'holds');
  await page.evaluate(() => window.scrollTo(0, 0));
}

test('/proof/ on the devnet reads, passes axe in both themes, and a run ends in the typed error', async ({
  page,
  state,
}) => {
  await page.goto(proofUrl(state.siteUrl));
  const h1 = page.getByRole('heading', { level: 1, name: 'Every situation, checked in your browser' });
  await expect(h1).toBeVisible();
  await expect(page.locator('#limits').getByTestId('proof-limit')).toHaveCount(6);
  for (const row of ROWS) await expect(page.getByTestId(`proof-prop-${row}`)).toHaveAttribute('data-state', 'pending');
  await expect(page.getByTestId('proof-seal')).toHaveAttribute('data-match', 'pending');
  await expectAccessibleInBothThemes(page, h1);
  await page.getByTestId('proof-start').click();
  // The devnet processor holds no netlist (tapeout: null): the SDK refuses the bundle before any enumeration.
  await expect(page.getByTestId('error')).toHaveAttribute('data-code', 'POLICY_UNAVAILABLE');
  const run = page.getByTestId('proof-run');
  await expect(run).toHaveAttribute('data-status', 'error');
  await expect(run).toHaveAttribute('data-wake', 'off');
  await expect(page.getByTestId('proof-verdict')).toHaveCount(0);
  await expect(page.getByTestId('proof-certificate')).toHaveCount(0);
});

test('at 390 px the Run button is on the first screen, and nothing scrolls sideways', async ({ page, state }) => {
  await page.setViewportSize(PHONE);
  await page.goto(proofUrl(state.siteUrl));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId('proof-start')).toBeInViewport({ ratio: 1 });
  expect(await scrollsSideways(page)).toBe(false);
});

test('at 390 px a press on Run brings the whole map up, with the count under its title', async ({ page, state }) => {
  await page.setViewportSize(PHONE);
  await page.goto(proofUrl(state.siteUrl));
  const plate = mapPlate(page);
  await expect(plate).not.toBeInViewport({ ratio: 0.5 });
  await page.getByTestId('proof-start').click();
  // The devnet run ends in its typed error at once; the map came up on the press, with the count under its title.
  await expect(plate).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('proof-map-progress')).toBeInViewport();
});

test('on a laptop a press on Run brings the whole map on screen, and P1 lights beside it without a scroll', async ({
  page,
  state,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'a laptop screen');
  // A MacBook's 1440 x 900 and the most common laptop screen, 1366 x 768 (the 7C-T3 review, round 2): before, the
  // plate ran past the fold and no row was on screen.
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(size);
    // A fresh document each time: the same URL again would only be a same-page hash change, on the finished run.
    await page.goto('about:blank');
    await page.goto(harnessUrl(state.siteUrl, '#blocks=4096'));
    const plate = mapPlate(page);
    await expect(page.getByTestId('proof-start')).toBeVisible();
    await expect(plate, `${size.width}x${size.height} before the press`).not.toBeInViewport({ ratio: 1 });
    await page.getByTestId('proof-start').click();
    await expect(plate, `${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('proof-prop-P1'), `${size.width}x${size.height}`).toBeInViewport();
    // The run lights the rows where the reader looks, and the button to run again stays on screen.
    await expect(page.getByTestId('proof-prop-P1')).toHaveAttribute('data-state', 'holds', { timeout: 60_000 });
    await expect(page.getByTestId('proof-prop-P1')).toBeInViewport();
    await expect(page.getByTestId('proof-again')).toBeInViewport({ ratio: 1 });
  }
});

test('on a phone the rows light only once the reader reaches them, after the map', async ({ page, state }) => {
  await page.setViewportSize(PHONE);
  await page.goto(harnessUrl(state.siteUrl, '#blocks=4096'));
  await page.getByTestId('proof-start').click();
  await expect(page.getByTestId('proof-verdict')).toHaveAttribute('data-ok', 'true', { timeout: 60_000 });
  // The rows sit under the map and its key: off screen, they wait, longer than the whole stagger (9 x 140 ms) takes.
  await expect(page.getByTestId('proof-prop-P1')).not.toBeInViewport();
  await page.waitForTimeout(2_000);
  for (const row of ROWS) await expect(page.getByTestId(`proof-prop-${row}`)).toHaveAttribute('data-state', 'pending');
  await page.locator('#proof-props-title').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await expect(page.getByTestId('proof-prop-P1')).toHaveAttribute('data-state', 'holds');
  await expect(page.getByTestId('proof-prop-P9')).toHaveAttribute('data-state', 'holds');
});

test('from lg the sticky map keeps its key on screen, and a short screen lets it scroll', async ({
  page,
  state,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'the sticky map is a desktop layout');
  const map = page.getByTestId('proof-map');
  // A MacBook's browser window, a 1280 x 720 one, the smallest lg width, the shot height; English and Vietnamese.
  for (const lang of ['en', 'vi'] as const) {
    if (lang === 'vi') await setStoredLang(page, 'vi');
    for (const size of [
      { width: 1440, height: 789 },
      { width: 1280, height: 720 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(size);
      if (lang === 'en') await page.goto(proofUrl(state.siteUrl));
      await expect(page.getByTestId('proof-start')).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 700));
      await expect
        .poll(() => map.evaluate((e) => e.getBoundingClientRect().top), {
          message: `${lang} ${size.width}x${size.height}`,
        })
        .toBe(80);
      const bottom = await map.evaluate((e) => e.getBoundingClientRect().bottom);
      expect(bottom, `the map's key falls off a ${size.width}x${size.height} screen (${lang})`).toBeLessThanOrEqual(
        size.height,
      );
    }
  }
  await setStoredLang(page, 'en');
  // Below 45rem of height the block would not fit beside a useful plate: it scrolls with the page.
  await page.setViewportSize({ width: 1366, height: 657 });
  expect(await map.evaluate((e) => getComputedStyle(e).position)).toBe('static');
});

test('/ prefetches /proof/ from the proof line, and no prefetch file is missing', async ({ page, state }) => {
  const missing: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/__next.') && r.status() >= 400) missing.push(`${r.status()} ${r.url()}`);
  });
  const segment = page.waitForResponse((r) => new URL(r.url()).pathname === '/proof/__next.proof.__PAGE__.txt');
  await page.goto(state.siteUrl);
  expect((await segment).status()).toBe(200);
  expect(missing).toEqual([]);
});

test('the footer link "Known limits" opens /proof/ at #limits', async ({ page, state }) => {
  await page.goto(state.siteUrl);
  await page.getByRole('contentinfo').locator('a[href="/proof/#limits"]').click();
  await expect(page).toHaveURL(/\/proof\/#limits$/);
  await expect(page.locator('#limits')).toBeInViewport();
  await expect(page.getByTestId('proof-limits-close')).toHaveText(
    'Start with a Drill; approve only what you mean to leave.',
  );
});

test('proves all 67,108,864 cases in the worker, lights P1 to P9, seals and certifies', async ({
  page,
  state,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one full run is enough; the phone layout is covered by the fast runs');
  test.setTimeout(FULL_RUN_MS + 120_000);
  await page.goto(harnessUrl(state.siteUrl));
  const run = page.getByTestId('proof-run');
  await expect(run).toHaveAttribute('data-status', 'idle');
  await page.getByTestId('proof-start').click();
  await expect(run).toHaveAttribute('data-status', 'running');
  await passed(page);
  const canvas = page.getByTestId('proof-canvas');
  await expect(canvas).toHaveAttribute('data-key', 'done');
  await expect(canvas).toHaveAttribute('data-painted', String(PLATE));
  await expect(run).toHaveAttribute('data-wake', 'off');
  await expect(page.getByTestId('proof-seal')).toHaveAttribute('data-match', 'equal');
  await expect(page.getByTestId('proof-netlist')).toHaveCount(3);
  await expect(page.getByTestId('proof-code')).toHaveAttribute('data-pinned', 'true');

  const text = (await page.getByTestId('proof-certificate').locator('pre').textContent()) ?? '';
  const lines = text.split('\n');
  expect(lines).toHaveLength(8);
  expect(lines[1]).toContain(KECCAK);
  expect(lines[4]).toContain('67,108,864 / 67,108,864');
  expect(lines[5]).toMatch(/^\d+\.\d s of checking on this machine\.$/);
  expect(lines[6]).toBe('Check it again in a terminal: npx -y atropyle verify --p9-seed 20261125');
  info.annotations.push({ type: 'full-run', description: lines[5] });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy certificate' }).click();
  // Windows hands back the clipboard with CRLF line ends; the certificate itself is joined with LF.
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll('\r\n', '\n')).toBe(text);
  // The finished page, certificate included, in night (the partial run below checks both themes).
  await expectAccessible(page);

  // The finished page on a phone: the seal, the code hashes, the certificate and the cast command wrap, never scroll.
  await page.setViewportSize(PHONE);
  await expect(page.getByTestId('proof-certificate')).toBeVisible();
  expect(await scrollsSideways(page)).toBe(false);

  // Run again: a fresh run starts over from an empty map; leaving the page stops its worker (useProofRun, R14).
  await page.getByTestId('proof-again').click();
  await expect(run).not.toHaveAttribute('data-status', 'done');
  await expect.poll(async () => Number(await canvas.getAttribute('data-painted'))).toBeLessThan(PLATE);
});

test('a processor that answers one P9 case differently fails the proof, and nothing is certified', async ({
  page,
  state,
}) => {
  await page.goto(harnessUrl(state.siteUrl, '#auto&blocks=4096&lie'));
  const verdict = page.getByTestId('proof-verdict');
  await expect(verdict).toHaveAttribute('data-ok', 'false', { timeout: 60_000 });
  await readRows(page);
  await expect(page.getByTestId('proof-prop-P9')).toHaveAttribute('data-state', 'broken');
  await expect(page.getByTestId('proof-prop-P1')).toHaveAttribute('data-state', 'holds');
  await expect(verdict).toContainText('P9: 1 of 64 vectors differ between the simulator and step() on RPC operator #2');
  await expect(page.getByTestId('proof-seal')).toHaveAttribute('data-match', 'equal');
  await expect(page.getByTestId('proof-certificate')).toHaveCount(0);
});

test('a partial run with one operator and no P9 says so, and certifies nothing', async ({ page, state }) => {
  await page.goto(harnessUrl(state.siteUrl, '#auto&blocks=4096&nop9&rpcs=1'));
  const verdict = page.getByTestId('proof-verdict');
  await expect(verdict).toHaveAttribute('data-full', 'false', { timeout: 60_000 });
  await readRows(page);
  await expect(page.getByTestId('proof-prop-P9')).toHaveAttribute('data-state', 'not-run');
  await expect(verdict).toContainText('One operator only');
  await expect(page.getByTestId('proof-certificate')).toHaveCount(0);
});

test('a finished run passes axe in both themes, and in Vietnamese at 390 px nothing scrolls sideways', async ({
  page,
  state,
}) => {
  // '#auto' runs again after each reload of the theme and language switches; 4096 blocks keep each run short.
  await page.goto(harnessUrl(state.siteUrl, '#auto&blocks=4096'));
  const verdict = page.getByTestId('proof-verdict');
  const p9 = page.getByTestId('proof-prop-P9');
  // expectAccessibleInBothThemes, with the rows lit before each axe pass: they light once the reader reaches them.
  for (const theme of ['light', 'dark'] as const) {
    await setStoredTheme(page, theme);
    await expect(verdict).toBeVisible({ timeout: 60_000 });
    await readRows(page);
    await expect(p9).toHaveAttribute('data-state', 'holds');
    await expectAccessible(page);
  }
  await page.setViewportSize(PHONE);
  await setStoredLang(page, 'vi');
  await expect(verdict).toBeVisible({ timeout: 60_000 });
  await readRows(page);
  await expect(p9).toHaveAttribute('data-state', 'holds');
  // The longest words of the page are Vietnamese: the Run again row, the seal, the code hashes, the verdict.
  expect(await scrollsSideways(page)).toBe(false);
  await setStoredLang(page, 'en');
});

test('screens of /proof/: idle, failed on the devnet, passed', async ({ page, state }, info) => {
  test.skip(!shouldCapture(info.project.name), 'set SCREENS=1 to take the review screenshots');
  test.setTimeout(1_800_000);
  await page.goto(proofUrl(state.siteUrl));
  await captureScreens(page, 'proof-idle', {
    ready: (p) => expect(p.getByTestId('proof-canvas')).toHaveAttribute('data-painted', '0'),
  });
  await captureScreens(page, 'proof-error', {
    // Idempotent (R26): captureScreens reloads only when the theme or the language changes, so the 390 px shot that
    // follows the 1440 one finds the error on screen and no Run button. Press Run only on an idle page.
    ready: async (p) => {
      const run = p.getByTestId('proof-run');
      await expect(run).toHaveAttribute('data-status', /^(idle|error)$/);
      if ((await run.getAttribute('data-status')) === 'idle') await p.getByTestId('proof-start').click();
      const box = p.getByTestId('error');
      await expect(box).toBeVisible();
      await expect(box).toHaveAttribute('data-code', 'POLICY_UNAVAILABLE');
    },
  });
  await page.goto(harnessUrl(state.siteUrl, '#auto'));
  // No press: '#auto' starts the run after every reload, and a shot without a reload finds it finished.
  // And at 768 px, where the certificate's numbered rows wrap the most beside the copy button (7C-T3 review).
  await captureScreens(page, 'proof-done', {
    ready: passed,
    shots: [...SCREEN_MATRIX, { theme: 'dark', lang: 'en', width: 768 }],
  });
  // captureScreens ends with two reloads (English, then night), and '#auto' starts the run again after each one. Wait
  // for the finished map: the measurement below is about it, not about a map still painting (R26).
  await passed(page);

  // The 7C-T2 report, note 4: a theme change repaints the finished 1024² map in a layout effect. Event timing of the
  // click at 4x CPU, recorded for the report; not a gate.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => {
    const w = window as Window & { __eventMs?: number[] };
    w.__eventMs = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__eventMs?.push(e.duration);
    }).observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit);
  });
  const settings = await openSettings(page);
  await settings.getByText('Vellum', { exact: true }).click();
  await expect(page.getByTestId('proof-canvas')).toHaveAttribute('data-palette', 'light');
  const worst = await page.evaluate(() =>
    Math.max(0, ...((window as Window & { __eventMs?: number[] }).__eventMs ?? [])),
  );
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  info.annotations.push({ type: 'theme-change-event-ms-4x-cpu', description: String(worst) });
  console.log(`proof: theme change on the finished map, worst event at 4x CPU: ${worst} ms`);

  // Two more states for the review: the map part way through a full run, and a processor that lies on one P9 case.
  await page.goto(harnessUrl(state.siteUrl, '#auto'));
  await captureScreens(page, 'proof-running', {
    ready: (p) =>
      expect
        .poll(async () => Number(await p.getByTestId('proof-canvas').getAttribute('data-done')), {
          timeout: FULL_RUN_MS,
        })
        .toBeGreaterThanOrEqual(FULL_BLOCKS * 0.4),
  });
  await page.goto(harnessUrl(state.siteUrl, '#auto&blocks=4096&lie'));
  await captureScreens(page, 'proof-broken', {
    ready: async (p) => {
      await expect(p.getByTestId('proof-verdict')).toHaveAttribute('data-ok', 'false', { timeout: 60_000 });
      await readRows(p);
      await expect(p.getByTestId('proof-prop-P9')).toHaveAttribute('data-state', 'broken');
      await p.evaluate(() => window.scrollTo(0, 0));
    },
  });
});
