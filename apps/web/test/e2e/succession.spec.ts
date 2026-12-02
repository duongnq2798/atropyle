import { expect, test } from './fixtures.ts';

/** The event of src/app/e2e/succession/fixture.ts that makes the stand-in chain read answer. */
const CONFIRM_EVENT = 'atropyle:succession-confirm';

type Shift = { value: number; sources: string[] };

/**
 * WOW Pick 5: the footer's succession line appears after a chain read. On a page shorter than the screen the footer
 * sits at the bottom, and a line in the flow would lift it (0.0375 measured on /vault/ at 1024x768); a line below the
 * footer would make the page longer, and desktop Windows would then show a classic scrollbar that narrows the page
 * (headless Chromium hides it). The line hangs in the room the footer keeps for it, so neither happens.
 */
for (const viewport of [
  { width: 1280, height: 720 },
  { width: 320, height: 640 },
]) {
  test(`the succession line appears in the footer of a short page without moving anything (${viewport.width} px)`, async ({
    page,
    state,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      type Source = { node?: Node | null };
      type Entry = PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: Source[] };
      const w = window as unknown as { __shift: Shift };
      w.__shift = { value: 0, sources: [] };
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as Entry[]) {
          if (e.hadRecentInput) continue;
          w.__shift.value += e.value;
          for (const s of e.sources ?? []) {
            const n = s.node;
            w.__shift.sources.push(n instanceof Element ? `${n.tagName}.${String(n.className).slice(0, 60)}` : '?');
          }
        }
      }).observe({ type: 'layout-shift' });
    });
    await page.goto(new URL('e2e/succession-footer/', state.siteUrl).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const settle = () =>
      page.evaluate(
        () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 300)))),
      );
    await settle();
    const footer = page.getByTestId('short-footer');
    await expect(footer).toBeInViewport();
    const line = page.getByTestId('succession-line');
    await expect(line).toHaveCount(0);
    const before = await footer.boundingBox();
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const heightBefore = await height();
    // Only what moves from here on: the shell's own load is first-paint.spec.ts's.
    await page.evaluate(() => {
      (window as unknown as { __shift: Shift }).__shift = { value: 0, sources: [] };
    });
    await page.evaluate((name) => window.dispatchEvent(new Event(name)), CONFIRM_EVENT);
    await expect(line).toBeVisible();
    await expect(line).toContainText("will hand this circuit's NFT to an heir");
    await settle();
    expect(await footer.boundingBox()).toEqual(before);
    // The line fits in the footer's room, so the page is no longer than before.
    const box = await line.boundingBox();
    expect(box && before && box.y + box.height <= before.y + before.height).toBe(true);
    expect(await height()).toBe(heightBefore);
    const shift = await page.evaluate(() => (window as unknown as { __shift: Shift }).__shift);
    expect(shift.value, shift.sources.join('; ')).toBe(0);
  });
}
