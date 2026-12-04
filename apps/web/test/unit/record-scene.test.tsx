import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { recordView } from '../../src/home/record';
import { RecordLink, RecordScene } from '../../src/home/record-scene';
import type { Witness } from '../../src/home/witness';
import { messages as rec } from '../../src/messages/record.messages';
import { renderWithProviders } from '../helpers/render';

// happy-dom's URL is not node's: the paths are joined from this file's own.
const SRC = join(dirname(fileURLToPath(import.meta.url)), '../../src');
const TEXT = readFileSync(join(SRC, 'content/witness.json'), 'utf8');
const CSS = readFileSync(join(SRC, 'home/home.css'), 'utf8');
/** `{}` is the "no record" value (src/home/witness.ts): test/unit/witness.test.ts then checks there is no scene. */
const EMPTY = TEXT === '{}\n';
const plain = (s: string | null | undefined) => (s ?? '').replaceAll(' ', ' ');
/** What an English reader reads of `el`: its Chinese copies (Say, ByLang) removed. */
function english(el: Element | null | undefined): string {
  const c = el?.cloneNode(true) as HTMLElement | undefined;
  for (const other of c?.querySelectorAll('.say-zh') ?? []) other.remove();
  return plain(c?.textContent);
}

/** The scene of a witness changed by `edit`, rendered. */
function sceneOf(edit: (w: Witness) => void) {
  const w = JSON.parse(TEXT) as Witness;
  edit(w);
  const view = recordView(w, 196);
  if (!view) throw new Error('no view');
  return renderWithProviders(<RecordScene view={view} />).container;
}

/** A witness whose token calls itself something no page should print outside [data-untrusted]. */
function hostile(): Witness {
  const w = JSON.parse(TEXT) as Witness;
  w.assets[0].untrusted.symbol = 'EVILSYM';
  return w;
}

describe.skipIf(EMPTY)('RecordScene (spec §18.4.3 T7b)', () => {
  it('prints the final frame: the payment block, its clock, three numbered beats, and their OKLink receipts', () => {
    const view = recordView(JSON.parse(TEXT), 196);
    if (!view) throw new Error('no view');
    const { container } = renderWithProviders(<RecordScene view={view} />);
    const scene = container.querySelector('#record');
    expect(scene).not.toBeNull();
    // English and Chinese write the block the same way: one text, no span per language.
    expect(container.querySelector('[data-testid="record-block"]')?.textContent).toContain('77,144,967');
    expect(container.querySelector('[data-testid="record-block"] .say-en')).toBeNull();
    expect(container.querySelector('.say-vi')).toBeNull();
    expect(container.querySelector('[data-testid="record-clock"]')?.textContent).toBe('01:00:03');
    const block = container.querySelector<HTMLElement>('[data-testid="record-block"]');
    expect([block?.style.getPropertyValue('--v0'), block?.style.getPropertyValue('--v1')]).toEqual([
      '77144636',
      '77144967',
    ]);
    const beats = [...container.querySelectorAll('[data-testid^="record-beat-"]')];
    expect(beats.map((b) => b.getAttribute('data-block'))).toEqual(['77144651', '77144787', '77144967']);
    expect(container.textContent).toContain(rec.en.none);
    expect(container.textContent).toContain(rec.en.ownerTitle);
    // One receipt per transaction: the hash in full in the Ledger voice (DeWEB: text until the page mounts).
    const w = JSON.parse(TEXT) as Witness;
    for (const s of w.steps) expect(container.textContent).toContain(s.tx);
    expect(container.querySelector(`a[href="/vault/#${w.vault}"]`)).not.toBeNull();
    expect(container.querySelector(`a[href="/verify/#${w.vault}"]`)).not.toBeNull();
    expect(container.querySelector('a[href="#record"][data-testid="record-play"]')).not.toBeNull();
  });

  it('says a Drill is a Drill, in the stamp and the lead, before its minutes are read', () => {
    const drill = sceneOf(() => {});
    const text = plain(drill.querySelector('#record')?.textContent);
    expect(english(drill.querySelector('#record'))).toContain(' · a Drill');
    expect(text).toContain(plain(rec.en.leadDrill.replace('{min}', '5').replace('{sec}', '31')));
    expect(text).toContain(plain(rec.zh.leadDrill.replace('{min}', '5').replace('{sec}', '31')));
    expect(text).not.toContain('a real vault ·');
    const vault = plain(sceneOf((w) => (w.drill = false)).querySelector('#record')?.textContent);
    expect(vault).toContain(plain(rec.en.lead.replace('{min}', '5').replace('{sec}', '31')));
    expect(vault).not.toContain(plain(rec.en.leadDrill.slice(0, 20)));
  });

  it("states the owner's approval in the owner's beat, and the payment in the heir's", () => {
    const c = sceneOf((w) => {
      w.steps[3].payments[0].amount = '770000';
    });
    const owner = english(c.querySelector('[data-testid="record-beat-owner"] h3 + p'));
    const paid = english(c.querySelector('[data-testid="record-beat-paid"] h3'));
    // The first amount says what USD₮0 is (by its address on X Layer); the second does not say it again.
    expect(owner).toBe(`${rec.en.ownerBefore} 1.1 USD₮0 ${rec.en.dollar}${rec.en.ownerAfter}`);
    expect(paid).toBe(`0.77 USD₮0 ${rec.en.paidTitle}`);
    const unapproved = sceneOf((w) => w.steps.splice(1, 1));
    const none = english(unapproved.querySelector('[data-testid="record-beat-owner"] h3 + p'));
    expect(none).toBe(`${rec.en.ownerMade}${rec.en.ownerAfter}`);
    expect(english(unapproved.querySelector('[data-testid="record-beat-paid"] h3'))).toBe(
      `1.1 USD₮0 ${rec.en.dollar} ${rec.en.paidTitle}`,
    );
    // Another token, whatever it calls itself, is never glossed as a dollar.
    const other = sceneOf((w) => {
      for (const a of w.assets) a.token = '0x4ae46a509F6b1D9056937BA4500cb143933D2dc8';
      for (const s of w.steps) if (s.fields.token) s.fields.token = '0x4ae46a509F6b1D9056937BA4500cb143933D2dc8';
    });
    expect(other.textContent).not.toContain(rec.en.dollar);
  });

  it('names who raised the alarm as the chain says: the keeper, or another wallet', () => {
    const title = (c: HTMLElement) => c.querySelector('[data-testid="record-beat-alarm"] h3 .say-en')?.textContent;
    const keeper = sceneOf(() => {});
    expect(title(keeper)).toBe(rec.en.alarmTitle);
    // The role in words first, then the address, short: its receipt below links it in full.
    const sent = english(keeper.querySelector('[data-testid="record-beat-alarm"] .rec-id')?.parentElement);
    expect(sent).toBe('Sent by the keeper 0x2b1b…2628');
    expect(english(keeper.querySelector('[data-testid="record-heir"]'))).toBe('Paid to the heir 0xe6eE…C5ba');
    const other = sceneOf((w) => {
      w.steps[2].senderRole = 'anyone';
    });
    expect(title(other)).toBe(rec.en.alarmTitleAnyone);
    expect(other.querySelector('[data-testid="record-beat-alarm"]')?.textContent).toContain(rec.en.anyone);
  });

  it('prints text read from the chain only inside [data-untrusted]', () => {
    const view = recordView(hostile(), 196);
    if (!view) throw new Error('no view');
    const { container } = renderWithProviders(<RecordScene view={view} />);
    const marked = [...container.querySelectorAll('[data-untrusted]')];
    expect(marked.length).toBeGreaterThan(0);
    for (const el of marked) expect(el.textContent).toBe('EVILSYM');
    const clone = container.cloneNode(true) as HTMLElement;
    for (const el of clone.querySelectorAll('[data-untrusted]')) el.remove();
    expect(clone.innerHTML).not.toContain('EVILSYM');
  });

  it('links the hero to the scene, in both languages', () => {
    const { container } = renderWithProviders(<RecordLink />);
    const a = container.querySelector('a[href="#record"]');
    expect(a?.querySelector('.say-en')?.textContent).toBe(rec.en.link);
    expect(a?.querySelector('.say-zh')?.textContent).toBe(rec.zh.link);
  });

  it('replays by CSS alone, only as the :target and without a reduced-motion preference', () => {
    const at = CSS.indexOf('.rec-knot {');
    expect(at).toBeGreaterThan(0);
    const rules = CSS.slice(at);
    const media = rules.indexOf('@media (prefers-reduced-motion: no-preference) {');
    const guard = rules.indexOf('@supports (transition-behavior: allow-discrete) {');
    expect(media).toBeGreaterThan(0);
    expect(guard).toBeGreaterThan(media);
    const uses = [...rules.matchAll(/animation:\s*(rec-[a-z]+)\b/g)];
    expect(uses.map((m) => m[1]).sort()).toEqual(['rec-count', 'rec-tie', 'rec-wipe', 'rec-write']);
    for (const m of uses) {
      const i = m.index ?? 0;
      expect(i).toBeGreaterThan(guard);
      // Each in a rule of the scene as the page's :target.
      expect(rules.slice(rules.lastIndexOf('}', i), i)).toContain('#record:target');
    }
    // Nothing fades: the frames move by transform, write by clip-path, and count a registered integer.
    for (const [name, props] of [
      ['rec-wipe', ['transform']],
      ['rec-tie', ['transform']],
      ['rec-write', ['clip-path']],
      ['rec-count', ['--rec-v']],
    ] as const) {
      const k = rules.indexOf(`@keyframes ${name} {`);
      expect(k, name).toBeGreaterThan(0);
      const body = rules.slice(k, rules.indexOf('\n}\n', k));
      expect([...new Set([...body.matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]))], name).toEqual(props);
    }
    expect(rules).not.toMatch(/opacity/);
  });
});
