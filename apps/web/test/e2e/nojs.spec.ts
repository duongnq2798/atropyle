import { readFileSync } from 'node:fs';
import { VERSION } from '@atropyle/sdk';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

// Spec §18 principle 6: the first paint is the final layout, so a reader without JavaScript loses nothing to read.
test.use({ javaScriptEnabled: false });

const XLAYER = JSON.parse(readFileSync(new URL('../../../../deployments/xlayer.json', import.meta.url), 'utf8')) as {
  circuits: { netlistKeccak: { policy: string } };
};
/** The policy netlist keccak; the proof line names it in short form, 0x7016…3864 (Task 9, src/config/facts.ts). */
const KECCAK = XLAYER.circuits.netlistKeccak.policy;
/** `{}` is the witness's "no record" value (src/home/witness.ts): /e2e/record/ is then a 404, with nothing to read. */
const NO_RECORD = readFileSync(new URL('../../src/content/witness.json', import.meta.url), 'utf8') === '{}\n';

/**
 * Seen by a reader: visible to Playwright, and no ancestor left at opacity 0. toBeVisible counts opacity 0 as visible,
 * and an `m.*` element prerenders its initial style, which only JavaScript would lift.
 */
async function expectSeen(target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  const chain = target.locator('xpath=ancestor-or-self::*');
  const n = await chain.count();
  for (let i = 0; i < n; i++) await expect(chain.nth(i)).not.toHaveCSS('opacity', '0');
}

/**
 * What every page shows before any script runs: the proof line, then the footer and its promise (Task 9). The proof
 * line is found by its test id, never by position: it is the first visible band, right after the skip link.
 */
async function expectFrame(page: Page): Promise<void> {
  const line = page.getByTestId('proof-line');
  // Both variants are in the HTML and CSS shows one; each links "locked" to the proof, with the keccak as its title.
  const rules = line
    .locator(`a[href="/proof/"][title="${KECCAK}"]`)
    .filter({ hasText: 'locked' })
    .filter({ visible: true })
    .first();
  await expectSeen(rules);
  await expectSeen(line.getByText('Not audited').filter({ visible: true }).first());
  const footer = page.getByRole('contentinfo');
  await expectSeen(footer.getByText('No trackers'));
  await expectSeen(footer.locator('a[href="/proof/#limits"]'));
  await expectSeen(footer.locator('a[href="/verify/"]'));
}

/**
 * `/`: the question, the two ways in (rehearse it, see the proof), the door for heirs, the numbers under the hero,
 * the stage, and the story after it.
 */
async function expectHome(page: Page): Promise<void> {
  await expectSeen(page.getByRole('heading', { level: 1 }));
  const main = page.getByRole('main');
  await expectSeen(main.locator('a[href="/create/#drill"]').first());
  await expectSeen(main.locator('a[href="/proof/"]').first());
  await expectSeen(main.getByTestId('hero-door').locator('a[href="/verify/"]'));
  // The numbers under the hero, server text: English shown, Vietnamese hidden.
  const facts = main.getByTestId('home-numbers');
  await expectSeen(facts.getByText(/^Your tokens stay in your wallet/));
  // The e2e build is DeWEB: without JavaScript the live fact stays text (ExternalLink, Quyết định 16). A regex reads
  // the raw text, and story.messages.ts glues "X Layer" and "since {date}" with no-break spaces: \s matches them.
  await expectSeen(facts.getByText(/^Live on X\sLayer mainnet since\s\d{1,2} [A-Z][a-z]{2} \d{4}$/));
  await expectSeen(facts.locator('a[href="/proof/"]'));
  await expect(facts.locator('.say-vi').first()).toBeHidden();
  // Ask the circuit without JavaScript (spec §18.4.3 Task 5′): native radios, and :has() lights and answers.
  await expectSeen(main.locator('.ask-answer [data-for="a"]'));
  await expect(main.locator('.ask-answer [data-for="s"]')).toBeHidden();
  const silentOnly = main.locator('.weave-col path[data-v~="s"]:not([data-v~="a"])').first();
  const unlit = await silentOnly.evaluate((p) => getComputedStyle(p).stroke);
  await main.locator('label.ask-chip', { has: page.locator('input[value="s"]') }).click();
  await expectSeen(main.locator('.ask-answer [data-for="s"]'));
  await expect(main.locator('.ask-answer [data-for="a"]')).toBeHidden();
  await expect.poll(() => silentOnly.evaluate((p) => getComputedStyle(p).stroke)).not.toBe(unlit);
  // The stage without JavaScript (7C T6): the default story, prerendered and dated, with its controls inert.
  const stage = main.getByTestId('home-stage');
  await expectSeen(stage.getByRole('heading', { level: 2, name: 'Every day, decided by the circuit' }));
  await expect(stage).toHaveAttribute('data-engine', 'prerender');
  await expectSeen(stage.getByTestId('home-stage-caption').getByText('Day 0 · Your first check-in'));
  for (const row of ['Day 180 · Silence. The alarm', 'Day 194 · Through the gate']) {
    await expectSeen(stage.getByTestId('home-stage-beats').getByText(row));
  }
  await expect(stage.locator('input[value="recover"]')).toBeDisabled();
  await expect(stage.getByTestId('home-stage-beat-0')).toBeDisabled();
  // The story after the stage (7C T7a): server HTML, English shown and Vietnamese hidden, every way on a link.
  await expectSeen(main.getByTestId('home-quiet1').locator('.say-en'));
  await expect(main.getByTestId('home-quiet1').locator('.say-vi')).toBeHidden();
  await expectSeen(main.locator('#trust .trust-cases .say-en'));
  await expectSeen(main.locator('#trust a[href="/proof/#limits"]'));
  await expectSeen(main.getByTestId('home-agent-transcript').getByText('atropyle_prepare_create_vault'));
  await expectSeen(main.getByTestId('home-agent-install'));
  await expectSeen(main.locator('#rehearse a[href="/create/#drill"]'));
  await expectSeen(main.locator('#rehearse a[href="/verify/"]'));
  // The record (7C T7b) is the life of a vault on X Layer mainnet: a build that reads another chain (this devnet)
  // shows neither the scene nor the hero's link to it. /e2e/record/ shows it on its own chain (below).
  await expect(main.locator('#record')).toHaveCount(0);
  await expect(main.getByTestId('hero-record')).toHaveCount(0);
}

/** `/proof/`: the question, the empty map and its key, the seal's source row, the command, and every limit. */
async function expectProof(page: Page): Promise<void> {
  await expectSeen(page.getByRole('heading', { level: 1 }));
  const main = page.getByRole('main');
  await expectSeen(main.getByRole('img').first());
  // The claim above the Run button, and the seal's plain line; its source row is in the page, under "For engineers",
  // which opens without JavaScript.
  await expectSeen(main.getByTestId('proof-claim'));
  await expectSeen(main.getByTestId('proof-seal-plain'));
  await main.getByTestId('proof-seal-details').locator('summary').click();
  await expectSeen(main.getByTestId('proof-seal').locator('[data-group="0"] [data-row="source"]'));
  await expect(main.getByTestId('proof-seal').locator('[data-group="0"] [data-row="source"]')).toHaveText(
    KECCAK.slice(2, 6),
  );
  await expectSeen(main.getByTestId('proof-cli').getByText('npx -y atropyle verify'));
  await expectSeen(main.getByText('The proof runs in your browser and needs JavaScript.', { exact: false }));
  const limits = main.locator('#limits');
  await expectSeen(limits.getByRole('heading', { level: 2 }));
  await expect(limits.getByTestId('proof-limit')).toHaveCount(6);
  for (let i = 0; i < 6; i++) await expectSeen(limits.getByTestId('proof-limit').nth(i));
  await expectSeen(main.getByTestId('proof-limits-close'));
  // Sabotage (WOW Pick 3): its frame, its controls and the intact copy's map, with the line that the copy is local.
  const sabotage = main.getByTestId('sabotage');
  await expectSeen(sabotage.getByRole('heading', { level: 2, name: 'Break one tiny part. Watch the proof catch it.' }));
  await expectSeen(sabotage.getByTestId('sabotage-local'));
  await expectSeen(sabotage.getByTestId('sabotage-random'));
  await expect(sabotage.getByTestId('sabotage-break')).toHaveText('Break gate 122');
  await expectSeen(sabotage.getByTestId('sabotage-map'));
  await expect(sabotage.getByTestId('sabotage-gate').locator('option')).toHaveCount(196);
  await expect(sabotage).toHaveAttribute('data-phase', 'idle');
}

/** `/me/` (7C T8): the title, what connecting shares, and the command that reads the same list with no wallet. */
async function expectMe(page: Page): Promise<void> {
  await expectSeen(page.getByRole('heading', { level: 1, name: 'My vaults' }));
  await expectSeen(page.getByRole('heading', { level: 2, name: 'Connect a wallet to see its vaults' }));
  await expectSeen(page.getByTestId('me-cli').getByText('npx -y atropyle vaults <address>'));
}

/** `/developers/`: the pinned commands, the published line and the contracts, all prerendered (ruling T10-R6). */
async function expectDevelopers(page: Page): Promise<void> {
  await expectSeen(page.getByRole('heading', { level: 1 }));
  const main = page.getByRole('main');
  await expectSeen(main.getByTestId('dev-published'));
  await expectSeen(main.getByText(`npx -y atropyle@${VERSION} verify`));
  await expectSeen(main.getByTestId('dev-contract-factory'));
}

/** `/privacy/`: every claim reads without JavaScript. */
async function expectPrivacy(page: Page): Promise<void> {
  await expectSeen(page.getByRole('heading', { level: 1, name: 'Privacy' }));
  await expectSeen(page.getByRole('main').getByText('A sign-up you do not confirm within 48 hours is deleted.'));
}

/** `/verify/` (7B T12): the question and, without JavaScript, the command that runs the same check; no skeleton. */
async function expectVerify(page: Page): Promise<void> {
  await expectSeen(page.getByRole('heading', { level: 1, name: 'Is this vault real?' }));
  const main = page.getByRole('main');
  const noScript = main.getByTestId('verify-noscript');
  await expectSeen(noScript.getByText('This check runs in your browser and needs JavaScript.', { exact: false }));
  await expectSeen(noScript.getByText(`npx -y atropyle@${VERSION} verify --vault <address>`));
  await expect(main.getByTestId('verify-loading')).toBeHidden();
}

/** `/vault/` with no address (7B-P1): its empty state is in the static HTML, and no skeleton waits for a script. */
async function expectVaultEmpty(page: Page): Promise<void> {
  await expectSeen(page.getByRole('heading', { level: 1, name: 'Open a vault' }));
  const main = page.getByRole('main');
  await expectSeen(main.getByText('Paste the address of a vault', { exact: false }));
  await expect(main.getByTestId('vault-loading')).toBeHidden();
}

/** Every page that must read without JavaScript. */
const PAGES: readonly { path: string; content(page: Page): Promise<void> }[] = [
  { path: '', content: expectHome },
  { path: 'proof/', content: expectProof },
  { path: 'me/', content: expectMe },
  { path: 'developers/', content: expectDevelopers },
  { path: 'privacy/', content: expectPrivacy },
  { path: 'verify/', content: expectVerify },
  { path: 'vault/', content: expectVaultEmpty },
];
if (PAGES.length === 0) throw new Error('nojs.spec.ts checks no page');

/** The animation the record's counters run: 'none' on the final frame. */
const countAnimation = (page: Page) =>
  page.getByTestId('record-block').evaluate((el) => getComputedStyle(el).animationName);

test('the record reads without JavaScript: its final frame, and its replay by CSS alone', async ({ page, state }) => {
  test.skip(NO_RECORD, 'src/content/witness.json holds no record');
  await page.goto(new URL('e2e/record/', state.siteUrl).href);
  expect(await page.evaluate(() => '__next_f' in self)).toBe(false);
  const scene = page.locator('#record');
  await expectSeen(scene.getByRole('heading', { level: 2, name: 'One life, on the record' }));
  // The final frame is the HTML: the payment's block and chain time, three beats, the closing line.
  await expectSeen(scene.getByTestId('record-block').locator('.say-en').getByText('77,144,967'));
  await expectSeen(scene.getByTestId('record-clock').getByText('01:00:03'));
  for (const key of ['owner', 'alarm', 'paid']) await expectSeen(scene.getByTestId(`record-beat-${key}`));
  await expectSeen(scene.getByTestId('record-beat-paid').locator('[data-untrusted]'));
  await expectSeen(scene.getByTestId('record-none').getByText('Nobody pressed a button.'));
  await expectSeen(scene.locator('a[href^="/verify/#0x"]'));
  expect(await countAnimation(page)).toBe('none');
  // As the page's :target, the record replays: the count runs, and it ends on the number in the HTML.
  await scene.getByTestId('record-play').click();
  await expect(page).toHaveURL(/#record$/);
  await expect.poll(() => countAnimation(page)).toBe('rec-count');
  // With a reduced-motion preference the final frame stays, at once.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => countAnimation(page)).toBe('none');
  await expectSeen(scene.getByTestId('record-block').locator('.say-en').getByText('77,144,967'));
  await expectFrame(page);
});

for (const { path, content } of PAGES) {
  test(`/${path} reads without JavaScript`, async ({ page, state }) => {
    await page.goto(new URL(path, state.siteUrl).href);
    // Proof that no page script ran: Next's inline bootstrap defines self.__next_f as soon as scripts run. Without
    // it, a lost `javaScriptEnabled: false` would let every check below pass on a hydrated page.
    expect(await page.evaluate(() => '__next_f' in self)).toBe(false);
    await content(page);
    await expectFrame(page);
  });
}
