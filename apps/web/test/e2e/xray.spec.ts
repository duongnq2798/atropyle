import { VERSION } from '@atropyle/sdk';
import type { Hash } from 'viem';
import { ANVIL, expect, test } from './fixtures.ts';
import { expectAccessibleInBothThemes, runningAnimations } from './helpers.ts';
import { walletFor } from './onchain.ts';
import { captureScreens, SCREEN_MATRIX, shouldCapture, VELLUM_MATRIX } from './screens.ts';
import { type E2EState, warp } from './state.ts';

/**
 * The Decision X-ray (WOW Pick 2) on the devnet: a keeper releases the seeded grace vault from Node, and /verify/#tx=
 * shows what the policy circuit decided in that transaction. anvil answers the trace (debug_traceTransaction), the
 * state at the block before, and the eth_call of step() again, all through the OKX origins the page fixture routes.
 */
const KEEPER = ANVIL[7];

type Atro = Parameters<Parameters<typeof test>[2]>[0]['atro'];

/** The keeper's poke that releases the seeded grace vault, once its alarm window is over (vault.spec.ts). */
async function release(atro: Atro, state: E2EState): Promise<{ hash: Hash; block: bigint }> {
  await warp(state, 200);
  const vault = state.seeded.grace;
  const sent = await atro.send(
    await atro.vault(vault).prepare({ type: 'poke' }, { as: KEEPER }),
    walletFor(state, KEEPER),
  );
  const step = sent.steps[0];
  return { hash: step.hash, block: step.blockNumber };
}

test('a keeper releases a vault: the X-ray lights the gates with its inputs, and every source agrees', async ({
  page,
  state,
  atro,
}) => {
  const { hash, block } = await release(atro, state);
  await page.goto(`${state.siteUrl}verify/#tx=${hash}`);
  const verdict = page.getByTestId('xray-verdict');
  await expect(verdict).toHaveAttribute('data-verdict', 'confirmed');
  await expect(page.getByTestId('xray-caption')).toContainText(
    `ATRO computed this in block ${block.toLocaleString('en-US')}`,
  );
  await expect(page.getByTestId('xray-caption')).toContainText('Your browser recomputed it.');
  await expect(page.getByTestId('xray-decided').locator('[data-state]').nth(0)).toHaveAttribute('data-state', 'grace');
  await expect(page.getByTestId('xray-decided').locator('[data-state]').nth(1)).toHaveAttribute(
    'data-state',
    'releasedInherit',
  );
  // This device's own run of the step gives the trace's answer, and the release pin carries 1.
  await expect(page.getByTestId('xray-drawing')).toHaveAttribute('data-agrees', 'true');
  await expect(page.getByTestId('xray-figure')).toHaveAttribute('data-release', 'true');
  await expect(
    page.getByTestId('xray-figure').locator('.xr-pin[data-kind="output"][data-bit="2"][data-on]'),
  ).toHaveCount(1);
  await expect(page.getByTestId('xray-bit-alive')).toHaveAttribute('data-value', 'false');
  await expect(page.getByTestId('xray-bit-windowDone')).toHaveAttribute('data-value', 'true');
  for (const id of ['trace', 'state', 'call', 'recompute']) {
    await expect(page.getByTestId(`xray-source-${id}`)).toHaveAttribute('data-status', 'ok');
  }
  await expect(page.getByTestId('xray-sources-lead')).toContainText('confirmed by');
  await expect(page.getByTestId('xray-sources-lead')).toContainText('through state and eth_call');
  await expect(page.getByTestId('xray-verify-vault')).toHaveAttribute('href', `/verify/#${state.seeded.grace}`);
  await expect(page.locator('body')).not.toContainText(/operators traced/i);

  if (shouldCapture(test.info().project.name)) {
    await captureScreens(page, 'xray', {
      shots: [...SCREEN_MATRIX, ...VELLUM_MATRIX],
      ready: (p) => expect(p.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'confirmed'),
    });
  }
  await expectAccessibleInBothThemes(page, verdict);
});

test('the history of the vault links its decision to the X-ray', async ({ page, state, atro }) => {
  const { hash } = await release(atro, state);
  await page.goto(`${state.siteUrl}vault/#${state.seeded.grace}`);
  await page.getByTestId('vault-history-load').click();
  const entry = page.locator(`li[data-hash="${hash}"]`);
  const link = entry.getByTestId(/-xray$/);
  await expect(link).toHaveText('See the decision, gate by gate');
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/verify/#tx=${hash}$`));
  await expect(page.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'confirmed');
});

test('a transaction hash pasted into /verify/ opens its X-ray', async ({ page, state, atro }) => {
  const { hash } = await release(atro, state);
  await page.goto(`${state.siteUrl}verify/`);
  await page.getByTestId('verify-open-input').fill(hash);
  await page.getByTestId('verify-open').click();
  await expect(page).toHaveURL(new RegExp(`/verify/#tx=${hash}$`));
  await expect(page.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'confirmed');
});

test('a transaction that asked the circuit nothing says so', async ({ page, state, atro }) => {
  // A plain transfer between two anvil accounts: mined, and no call to the processor.
  const wallet = walletFor(state, ANVIL[9]);
  const hash = await wallet.sendTransaction({ account: ANVIL[9], chain: wallet.chain, to: ANVIL[8], value: 1n });
  await atro.publicClient.waitForTransactionReceipt({ hash });
  await page.goto(`${state.siteUrl}verify/#tx=${hash}`);
  await expect(page.getByTestId('xray-empty')).toContainText('No decision in this transaction');
});

test('the X-ray plays its sweep once, and with reduced motion shows the final state at once', async ({
  page,
  state,
  atro,
}) => {
  const { hash } = await release(atro, state);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`${state.siteUrl}verify/#tx=${hash}`);
  await expect(page.getByTestId('xray-figure')).toBeVisible();
  // The sweep runs: so the reduced-motion half below can fail.
  await expect.poll(async () => (await runningAnimations(page)).some((a) => a.startsWith('xr-'))).toBe(true);
  // It ends: nothing of the X-ray loops.
  await expect
    .poll(async () => (await runningAnimations(page)).filter((a) => a.startsWith('xr-')), { timeout: 10_000 })
    .toEqual([]);
  // Where the sweep's band ends, one width to the right, never widens the page.
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const figure = page.getByTestId('xray-figure');
  await expect(figure).toBeVisible();
  expect((await runningAnimations(page)).filter((a) => a.startsWith('xr-'))).toEqual([]);
  // The final state, from the first frame: every lit layer drawn, the release pin lit, no replay to press.
  const opacities = await figure.locator('path.xr-lit').evaluateAll((ps) => ps.map((p) => getComputedStyle(p).opacity));
  expect(opacities.length).toBeGreaterThan(0);
  expect(new Set(opacities)).toEqual(new Set(['1']));
  const pin = figure.locator('.xr-pin[data-kind="output"][data-bit="2"]');
  expect(await pin.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('1');
  await expect(page.getByTestId('xray-replay')).toBeHidden();
});

test('/verify/#tx= paints the X-ray frame from the static HTML, never the form or the vault frame', async ({
  page,
  state,
}) => {
  await page.route(
    (url) => url.pathname.endsWith('.js'),
    (route) => route.abort(),
  );
  await page.goto(`${state.siteUrl}verify/#tx=0x${'ab'.repeat(32)}`);
  await expect(page.getByTestId('xray-loading')).toBeVisible();
  // The wait says what it reads, in plain sight: on top of the skeleton's shimmer, not under it.
  const line = page.getByTestId('xray-loading').getByText('Reading the transaction and its trace');
  await expect(line).toBeVisible();
  expect(
    await line.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + 8, r.y + r.height / 2));
    }),
  ).toBe(true);
  await expect(page.getByTestId('verify-missing')).toBeHidden();
  await expect(page.getByTestId('verify-loading')).toBeHidden();
});

test('/verify/#tx= does not move while it loads', async ({ page, state, atro }) => {
  const { hash } = await release(atro, state);
  const url = `${state.siteUrl}verify/#tx=${hash}`;
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addInitScript(() => {
    const w = window as unknown as { __shift: number };
    w.__shift = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!e.hadRecentInput) w.__shift += e.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.reload({ waitUntil: 'load' });
  await expect(page.getByTestId('xray-verdict')).toBeVisible();
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 500)))),
  );
  expect(await page.evaluate(() => (window as unknown as { __shift: number }).__shift)).toBe(0);
});

test('the home page and /verify/ of a vault never load the X-ray or its wire values', async ({ page, state }) => {
  const bodies: Promise<string>[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('.js')) bodies.push(r.text().catch(() => ''));
  });
  await page.goto(state.siteUrl, { waitUntil: 'load' });
  // The home stage loads its island after the first scroll input: scroll it in, so every lazy chunk of / is asked.
  await page.mouse.wheel(0, 2_000);
  await page.waitForLoadState('networkidle');
  await page.goto(`${state.siteUrl}verify/#${state.seeded.grace}`, { waitUntil: 'load' });
  await expect(page.getByTestId('verify-intro')).toBeVisible();
  await page.waitForLoadState('networkidle');
  const js = await Promise.all(bodies);
  expect(js.length).toBeGreaterThan(0);
  for (const body of js) {
    expect(body).not.toMatch(/["'`]xray-figure["'`]/);
    expect(body).not.toContain('signalLanes takes 1 to 8 vectors');
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('/verify/#tx= says the check needs JavaScript and gives the command, with no X-ray skeleton', async ({
    page,
    state,
  }) => {
    await page.goto(`${state.siteUrl}verify/#tx=0x${'ab'.repeat(32)}`);
    const main = page.getByRole('main');
    await expect(main.getByTestId('verify-noscript')).toBeVisible();
    await expect(main.getByTestId('verify-noscript')).toContainText(`npx -y atropyle@${VERSION} verify`);
    await expect(main.getByTestId('xray-loading')).toBeHidden();
    await expect(main.getByTestId('verify-missing')).toBeHidden();
  });
});
