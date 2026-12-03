import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { expectAccessible, runningAnimations, setStoredLang } from './helpers.ts';

/**
 * Sabotage (WOW Pick 3) on /proof/: break one gate of a local copy of the policy circuit, in the proof worker, and
 * watch the proof catch it. Nothing here reads or writes the chain; the copy is the page's own.
 */

/** Every one of the 2^21 blocks of the copy: a few seconds on a laptop, longer on a loaded machine. */
const SCAN_MS = 180_000;
test.describe.configure({ timeout: SCAN_MS + 60_000 });
const CAUGHT = 'With this gate broken, your heir could claim while you are still checking in.';
const LOCAL = 'a local copy in your browser; the deployed circuit cannot change (beacon frozen)';

const proofUrl = (siteUrl: string, hash = '') => new URL(`proof/${hash}`, siteUrl).href;
const section = (page: Page) => page.getByTestId('sabotage');
const words = (text: string | null) => (text ?? '').replaceAll(' ', ' ');

/**
 * The layout shift so far, without recent input, of the elements inside the Sabotage section (CLS counts it the same
 * way). The section reserves the rows a break fills, so a `#sabotage=` link, which has no input, moves nothing.
 */
function sectionShift(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const root = document.getElementById('sabotage');
        let sum = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & {
              value: number;
              hadRecentInput: boolean;
              sources?: { node?: Node | null }[];
            };
            if (shift.hadRecentInput) continue;
            if (shift.sources?.some((s) => s.node && root?.contains(s.node))) sum += shift.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(Math.round(sum * 1000) / 1000), 250);
      }),
  );
}

/** The longest gap between two turns of the page's event loop over `ms`, measured in the page. */
function longestGap(page: Page, ms: number): Promise<number> {
  return page.evaluate(
    (span) =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        let last = start;
        let worst = 0;
        const tick = () => {
          const now = performance.now();
          worst = Math.max(worst, now - last);
          last = now;
          if (now - start < span) setTimeout(tick, 0);
          else resolve(worst);
        };
        setTimeout(tick, 0);
      }),
    ms,
  );
}

test('a reader breaks a gate from the keyboard, sees the case it gets wrong in red, and resets the copy', async ({
  page,
  state,
}) => {
  await page.goto(proofUrl(state.siteUrl));
  await expect(section(page)).toHaveAttribute('data-phase', 'idle');
  await expect(page.getByTestId('sabotage-local')).toHaveText(LOCAL);

  // The random break is the first press; picking a gate is folded under "Or choose the gate". Keyboard only: the
  // summary opens with Enter, the radios take the arrows, Tab walks the rest to the chosen gate's break.
  await expect(page.getByTestId('sabotage-random')).toBeVisible();
  await expect(page.getByTestId('sabotage-gate')).toBeHidden();
  await page.getByTestId('sabotage-choose').locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('sabotage-gate')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('sabotage-kind-stuck1')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('sabotage-kind-stuck0')).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('sabotage-kind-stuck1')).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('sabotage-gate')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('sabotage-gate')).toHaveValue('121');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('sabotage-gate')).toHaveValue('122');
  await expect(page.getByTestId('sabotage-break')).toHaveText('Break gate 122');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('sabotage-break')).toBeFocused();
  await page.keyboard.press('Enter');

  const verdict = page.getByTestId('sabotage-verdict');
  await expect(verdict).toHaveAttribute('data-phase', 'caught', { timeout: 60_000 });
  expect(words(await page.getByTestId('sabotage-story').textContent())).toBe(CAUGHT);
  await expect(page.getByTestId('sabotage-property')).toHaveAttribute('data-property', 'P3');
  await expect(page).toHaveURL(/#sabotage=122,stuck1$/);
  // The drawing: the broken gate, and the counterexample's path from it in red.
  const figure = page.getByTestId('sabotage-figure');
  await expect(figure).toHaveAttribute('data-broken', '122');
  expect(Number(await figure.getAttribute('data-fault'))).toBeGreaterThan(0);
  await expect(figure.locator('.xr-pin[data-fault]')).not.toHaveCount(0);

  // The map: every case checked, the copy's wrong answers in red, and the case shown ringed.
  const caption = page.getByTestId('sabotage-map-caption');
  await expect(caption).toHaveAttribute('data-complete', 'true', { timeout: SCAN_MS });
  await expect(caption).toContainText('12,722,176 of 67,108,864 situations break a rule.');
  // Every dot of the eight regions painted.
  await expect(page.getByTestId('sabotage-canvas')).toHaveAttribute('data-painted', String(2 ** 20));
  await expect(page.getByTestId('sabotage-ring')).toBeVisible();
  await expectAccessible(page);

  await page.getByTestId('sabotage-reset').focus();
  await page.keyboard.press('Enter');
  await expect(section(page)).toHaveAttribute('data-phase', 'idle');
  // Reset goes away with the break: the focus moves to the break button, not to the page.
  await expect(page.getByTestId('sabotage-break')).toBeFocused();
  await expect(page.getByTestId('sabotage-figure')).not.toHaveAttribute('data-broken', /.*/);
  await expect(page.getByTestId('sabotage-canvas')).toHaveCount(0);
  await expect(page.getByTestId('sabotage-story')).toHaveCount(0);
  expect(await page.evaluate(() => window.location.hash)).toBe('');
});

test('one press breaks a random gate, names it, and Reset gives the focus back to that press', async ({
  page,
  state,
}) => {
  await page.goto(proofUrl(state.siteUrl));
  await page.getByTestId('sabotage-random').click();
  await expect(page).toHaveURL(/#sabotage=\d{1,3},(stuck0|stuck1|rewire|and)$/);
  const [, gate] = /#sabotage=(\d+),/.exec(new URL(page.url()).hash) ?? [];
  await expect(page.getByTestId('sabotage-gate')).toHaveValue(gate);
  await expect(page.getByTestId('sabotage-break')).toHaveText(`Break gate ${gate}`);
  await expect(page.getByTestId('sabotage-figure')).toHaveAttribute('data-broken', gate, { timeout: 60_000 });
  await page.getByTestId('sabotage-reset').focus();
  await page.keyboard.press('Enter');
  await expect(section(page)).toHaveAttribute('data-phase', 'idle');
  await expect(page.getByTestId('sabotage-random')).toBeFocused();
});

test('a #sabotage= link breaks a redundant gate, and the proof still holds', async ({ page, state }) => {
  await page.goto(proofUrl(state.siteUrl, '#sabotage=142,stuck1'));
  await expect(section(page)).toBeInViewport();
  await expect(page.getByTestId('sabotage-gate')).toHaveValue('142');
  await expect(page.getByTestId('sabotage-verdict')).toHaveAttribute('data-phase', 'redundant', { timeout: SCAN_MS });
  await expect(page.getByTestId('sabotage-redundant')).toHaveText(
    'This break changes nothing; every rule still holds.',
  );
  await expect(page.getByTestId('sabotage-map-caption')).toHaveAttribute('data-complete', 'true');
  await expect(page.getByTestId('sabotage-map-caption').getByRole('progressbar')).toHaveAttribute('data-tone', 'ok');
  await expect(page.getByTestId('sabotage-story')).toHaveCount(0);
  expect(await sectionShift(page)).toBe(0);
  await expectAccessible(page);
});

test('the scan shows its progress, never blocks the page, and stops when asked', async ({ page, state }) => {
  await page.goto(proofUrl(state.siteUrl, '#sabotage=142,stuck1'));
  const stop = page.getByTestId('sabotage-stop');
  await expect(stop).toBeVisible({ timeout: 60_000 });
  // The scan runs in the worker: the page's own loop keeps turning.
  expect(await longestGap(page, 600)).toBeLessThan(150);
  const progress = page.getByTestId('sabotage-map-caption').getByRole('progressbar');
  const value = async () => Number(await progress.getAttribute('aria-valuenow'));
  const first = await value();
  await stop.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('sabotage-verdict')).toHaveAttribute('data-phase', 'stopped');
  await expect(stop).toHaveCount(0);
  // Stop goes away: the focus moves to Reset, not to the page.
  await expect(page.getByTestId('sabotage-reset')).toBeFocused();
  await expect(page.getByTestId('sabotage-map-caption')).toHaveAttribute('data-complete', 'false');
  // Stopped means stopped: the count no longer moves.
  const at = await value();
  expect(at).toBeGreaterThanOrEqual(first);
  await page.waitForTimeout(1_000);
  expect(await value()).toBe(at);
  await expect(page.getByTestId('sabotage-reset')).toBeVisible();
});

test('the lab loads only on intent: not with the first paint of /proof/', async ({ page, state, requests }) => {
  await page.goto(proofUrl(state.siteUrl));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(1_500);
  await expect(section(page)).toHaveAttribute('data-lab', 'idle');
  const before = requests.length;
  await page.getByTestId('sabotage-link').click();
  await expect(section(page)).toHaveAttribute('data-lab', 'ready');
  expect(requests.length).toBeGreaterThan(before);
});

test('with reduced motion, a break draws in place and nothing keeps moving', async ({ page, state }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(proofUrl(state.siteUrl, '#sabotage=122,stuck1'));
  await expect(page.getByTestId('sabotage-verdict')).toHaveAttribute('data-phase', 'caught', { timeout: 60_000 });
  await expect(page.getByTestId('sabotage-map-caption')).toHaveAttribute('data-complete', 'true', {
    timeout: SCAN_MS,
  });
  await expect.poll(() => runningAnimations(page), { timeout: 5_000 }).toEqual([]);
  await expect(page.getByTestId('sabotage-ring')).toHaveCSS('animation-name', 'none');
});

test('without reduced motion the ring of the case shown snaps in, so the test above can fail', async ({
  page,
  state,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(proofUrl(state.siteUrl, '#sabotage=122,stuck1'));
  await expect(page.getByTestId('sabotage-ring')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('sabotage-ring')).toHaveCSS('animation-name', 'sb-ring');
});

test('the copy speaks Vietnamese', async ({ page, state }) => {
  await page.goto(proofUrl(state.siteUrl));
  await setStoredLang(page, 'vi');
  await page.goto(proofUrl(state.siteUrl, '#sabotage=122,stuck1'));
  await expect(page.getByTestId('sabotage-verdict')).toHaveAttribute('data-phase', 'caught', { timeout: 60_000 });
  expect(words(await page.getByTestId('sabotage-story').textContent())).toBe(
    'Khi cổng này hỏng, người thừa kế có thể nhận tài sản ngay lúc bạn vẫn đang điểm danh.',
  );
  expect(words(await page.getByTestId('sabotage-local').textContent())).toContain('beacon đã đóng băng');
});
