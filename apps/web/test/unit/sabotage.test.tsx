import {
  buildAll,
  firstViolation,
  MUTATION_KINDS,
  mutate,
  nandCount,
  type Program,
  STORY_IDS,
  stepBytes,
  storyOf,
} from '@atropyle/circuits';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NANDS } from '../../src/home/netlist-geometry';
import { messages as sabotage, VI_STORIES } from '../../src/messages/sabotage.messages';
import { messages as shell } from '../../src/messages/sabotage-shell.messages';
import { GATE_OPS, gatePoint, nearestGate, sabotageDrawing } from '../../src/netlist/sabotage-figure';
import {
  FIRST_BREAK,
  parseSabotageHash,
  REDUNDANT_EXAMPLE,
  SABOTAGE_GATES,
  SABOTAGE_KINDS,
  sabotageHash,
} from '../../src/proof/sabotage/hash';
import { SabotageVerdict, storyText } from '../../src/proof/sabotage/impl/lab';
import { SabotageSection } from '../../src/proof/sabotage/section';
import { createSabotageStore, IDLE, type SabotageState } from '../../src/proof/sabotage/store';
import type { SabotageOut } from '../../src/workers/sabotage-protocol';
import { runSabotage, SABOTAGE_BLOCKS, SABOTAGE_DOTS } from '../../src/workers/sabotage-run';
import { stubIntersection } from '../helpers/intersection';
import { makeWrapper, renderWithProviders } from '../helpers/render';
import { plainCompounds } from '../helpers/vi-compounds';

/**
 * Sabotage (WOW Pick 3): the fragment, the run in the proof worker, the drawing of a break, the lab's verdict and the
 * section of /proof/. The worker of the section is a fake that runs the real run (sabotage-run.ts) in this thread,
 * over the first blocks only, so a test sees the real messages without the 2^21 blocks of a full scan.
 */

/** Blocks the fake worker checks: 2^14, the first 1,024 dots of the map. */
const FAKE_BLOCKS = 1 << 14;
const created: { posted: unknown[]; terminated: boolean }[] = [];
vi.mock('../../src/workers/create-verify-worker', async () => {
  const { runSabotage: run } = await import('../../src/workers/sabotage-run');
  return {
    createVerifyWorker: () => {
      const rec = { posted: [] as unknown[], terminated: false };
      created.push(rec);
      const w = {
        onmessage: null as ((e: { data: unknown }) => void) | null,
        onerror: null as ((e: { message?: string }) => void) | null,
        postMessage(m: { type: string; gate: number; kind: (typeof MUTATION_KINDS)[number] }) {
          rec.posted.push(m);
          queueMicrotask(() => {
            run(m.gate, m.kind, (out) => w.onmessage?.({ data: out }), { blocks: FAKE_BLOCKS });
          });
        },
        terminate() {
          rec.terminated = true;
        },
      };
      return w;
    },
  };
});

const POLICY = buildAll().program;
const words = (text: string | null | undefined) => (text ?? '').replaceAll(' ', ' ');

/** The next state and the outputs of one case, packed: the slow way, byte by byte. */
function answer(p: Program, state: number, inputs: number): number {
  const r = stepBytes(p, Uint8Array.of(state), Uint8Array.of(inputs & 0xff, (inputs >>> 8) & 0xff, inputs >>> 16));
  return r.next[0] | (r.out[0] << 3);
}

function collect(gate: number, kind: (typeof MUTATION_KINDS)[number], blocks?: number): SabotageOut[] {
  const out: SabotageOut[] = [];
  let clock = 0;
  runSabotage(gate, kind, (m) => out.push(m), { blocks, now: () => (clock += 1) });
  return out;
}

describe('the #sabotage= fragment', () => {
  it('names a gate and a way to break it, stuck at 0 when the kind is left out', () => {
    expect(parseSabotageHash('#sabotage=122,stuck1')).toEqual({ gate: 122, kind: 'stuck1' });
    expect(parseSabotageHash('#sabotage=7')).toEqual({ gate: 7, kind: 'stuck0' });
    expect(parseSabotageHash('#sabotage=0,and')).toEqual({ gate: 0, kind: 'and' });
    expect(parseSabotageHash('#sabotage=195,rewire')).toEqual({ gate: 195, kind: 'rewire' });
  });

  it('rejects a gate out of range, an unknown kind and anything else', () => {
    for (const bad of [
      '#sabotage=196',
      '#sabotage=1000',
      '#sabotage=-1',
      '#sabotage=12,xor',
      '#sabotage=12,',
      '#sabotage=',
      '#sabotage=1e2',
      '#sabotage=12,stuck1,x',
      '#tx=0x12',
      '',
    ])
      expect(parseSabotageHash(bad), bad).toBeNull();
  });

  it('round-trips every gate and kind', () => {
    for (const kind of SABOTAGE_KINDS)
      for (const gate of [0, 57, 122, 195])
        expect(parseSabotageHash(sabotageHash({ gate, kind }))).toEqual({ gate, kind });
  });

  it('knows the circuit it breaks: its gates and the ways the circuits package breaks one', () => {
    expect(SABOTAGE_KINDS).toEqual(MUTATION_KINDS);
    expect(SABOTAGE_GATES).toBe(nandCount(POLICY));
    expect(SABOTAGE_GATES).toBe(NANDS);
    expect(GATE_OPS).toHaveLength(SABOTAGE_GATES);
  });

  it('offers a break the proof catches and one the policy does not need', () => {
    const caught = firstViolation(mutate(POLICY, FIRST_BREAK).program, { reference: POLICY, blocks: 0 });
    expect(caught.counterexample?.story).toBe('inherit-while-alive');
    expect(caught.counterexample?.property).toBe('P3');
    const redundant = firstViolation(mutate(POLICY, REDUNDANT_EXAMPLE).program, { reference: POLICY, blocks: 0 });
    expect(redundant.counterexample).toBeNull();
  });
});

describe('a run of Sabotage in the proof worker', () => {
  it('breaks the copy, shows its first wrong case, then reports the map dot by dot to the end', () => {
    const out = collect(FIRST_BREAK.gate, FIRST_BREAK.kind);
    expect(out[0]).toMatchObject({ type: 'sabotage-start', gate: { gate: 122, kind: 'stuck1' } });
    const found = out[1];
    if (found.type !== 'sabotage-found') throw new Error(`expected sabotage-found, got ${found.type}`);
    expect(found.phase).toBe('seeds');
    expect(found.cx.story).toBe('inherit-while-alive');
    expect(found.story).toBe(storyOf(found.cx).text);
    expect(found.path.outputs.length).toBeGreaterThan(0);
    expect(found.path.gates).toContain(122);

    const done = out.at(-1);
    expect(done).toMatchObject({ type: 'sabotage-done', failing: 12_722_176 });
    const progress = out.slice(2, -1);
    expect(progress.length).toBeGreaterThan(1);
    // The dots arrive in order, none twice, none skipped, whole dots only, and the count only grows.
    const dots = new Uint8Array(SABOTAGE_DOTS);
    let next = 0;
    let failing = 0;
    for (const m of progress) {
      if (m.type !== 'sabotage-progress') throw new Error(`expected sabotage-progress, got ${m.type}`);
      expect(m.from).toBe(next);
      dots.set(m.masks, m.from);
      next += m.masks.length;
      expect(m.blocks).toBe(next * 16);
      expect(m.failing).toBeGreaterThanOrEqual(failing);
      failing = m.failing;
    }
    expect(next).toBe(SABOTAGE_DOTS);
    expect(failing).toBe(12_722_176);

    // Slow check of dots in each band of the map (alive and windowDone, the top bits of a dot): a state's bit is set
    // when one of the dot's 64 inputs breaks from that state.
    const m = mutate(POLICY, FIRST_BREAK);
    let marked = 0;
    for (const dot of [0, 1, 17, 40_000, 65_537, 98_304, 100_000, 131_071]) {
      let mask = 0;
      for (let state = 0; state < 8; state++)
        for (let i = 0; i < 64; i++) {
          const inputs = dot * 64 + i;
          if (answer(m.program, state, inputs) !== answer(POLICY, state, inputs)) mask |= 1 << state;
        }
      expect(dots[dot], `dot ${dot}`).toBe(mask);
      if (mask) marked++;
    }
    expect(marked).toBeGreaterThan(0);
  }, 60_000);

  it('never says a partial run is done', () => {
    const out = collect(FIRST_BREAK.gate, FIRST_BREAK.kind, 1 << 12);
    expect(out.at(-1)).toMatchObject({ type: 'sabotage-progress', blocks: 1 << 12 });
    expect(out.some((m) => m.type === 'sabotage-done')).toBe(false);
  });

  it('checks every case of a redundant gate and finds none that breaks', () => {
    const out = collect(REDUNDANT_EXAMPLE.gate, REDUNDANT_EXAMPLE.kind);
    expect(out[0].type).toBe('sabotage-start');
    expect(out.some((m) => m.type === 'sabotage-found')).toBe(false);
    const done = out.at(-1);
    expect(done).toMatchObject({ type: 'sabotage-done', failing: 0 });
    const last = out.at(-2);
    expect(last).toMatchObject({ type: 'sabotage-progress', blocks: SABOTAGE_BLOCKS, failing: 0 });
  }, 60_000);

  it('rejects a gate or a kind out of range before it posts anything', () => {
    const post = vi.fn();
    expect(() => runSabotage(SABOTAGE_GATES, 'stuck0', post)).toThrow(/out of range/);
    expect(() => runSabotage(-1, 'stuck0', post)).toThrow(/out of range/);
    expect(() => runSabotage(1.5, 'stuck0', post)).toThrow(/out of range/);
    expect(() => runSabotage(3, 'xor' as never, post)).toThrow(/unknown mutation kind/);
    expect(post).not.toHaveBeenCalled();
  });
});

describe('the drawing of a break', () => {
  function drawingOf(gate: number, kind: (typeof MUTATION_KINDS)[number]) {
    const out = collect(gate, kind, 16);
    const start = out.find((m) => m.type === 'sabotage-start');
    const found = out.find((m) => m.type === 'sabotage-found');
    if (start?.type !== 'sabotage-start' || found?.type !== 'sabotage-found') throw new Error('no counterexample');
    return { drawing: sabotageDrawing(start.gate, found.path), path: found.path };
  }

  it('draws the fault in red, layer by layer from the broken gate, and the cut inputs of a stuck gate', () => {
    const { drawing, path } = drawingOf(122, 'stuck1');
    expect(drawing.fault.length).toBeGreaterThan(0);
    const depths = drawing.fault.map((l) => l.depth);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
    for (const l of drawing.fault) {
      expect(l.d).toMatch(/^M/);
      expect(l.at).toBeGreaterThan(0);
      expect(l.at).toBeLessThanOrEqual(1);
    }
    expect(drawing.cut).toMatch(/^M/);
    expect(drawing.added).toBe('');
    // The gold wires carry the broken copy's values.
    expect(drawing.values.signals).toBe(path.mutant);
  });

  it('draws the moved pin of a rewired gate: the old wire cut, the new one added', () => {
    const { drawing } = drawingOf(57, 'rewire');
    expect(drawing.cut).toMatch(/^M/);
    expect(drawing.added).toMatch(/^M/);
    expect(drawing.added).not.toBe(drawing.cut);
  });

  it('picks the gate under a pointer, and none far from every gate', () => {
    for (const g of [0, 57, 122, 195]) {
      const { left, top } = gatePoint(g);
      const g2 = nearestGate((left / 100) * 1200, (top / 100) * 520, 1, 1);
      expect(g2, `gate ${g}`).toBe(g);
    }
    expect(nearestGate(-500, -500, 10, 10)).toBeNull();
  });
});

describe('the words of Sabotage', () => {
  it('has a Vietnamese story for every story of the circuits package, with its compounds bound', () => {
    expect(Object.keys(VI_STORIES).sort()).toEqual([...STORY_IDS].sort());
    for (const id of STORY_IDS) {
      const text = VI_STORIES[id];
      expect(text.trim(), id).not.toBe('');
      expect(text, id).not.toMatch(/~|00a0/i);
      expect(plainCompounds(text), id).toEqual([]);
    }
  });

  it('carries no tilde and no broken no-break escape in either language', () => {
    for (const dict of [sabotage, shell])
      for (const lang of ['en', 'vi'] as const)
        for (const [k, v] of Object.entries(dict[lang])) expect(v, `${lang}.${k}`).not.toMatch(/~|00a0/i);
  });

  it('says the local copy and the frozen circuit in so many words', () => {
    expect(shell.en.local).toBe('a local copy in your browser; the deployed circuit cannot change (beacon frozen)');
    expect(words(shell.vi.local)).toContain('beacon đã đóng băng');
  });

  it("tells a counterexample's story in the reader's language", () => {
    const cx = firstViolation(mutate(POLICY, FIRST_BREAK).program, { reference: POLICY, blocks: 0 }).counterexample;
    if (!cx) throw new Error('no counterexample');
    const en = storyOf(cx).text;
    expect(storyText('en', cx, en)).toBe(en);
    const vi = storyText('vi', cx, en);
    expect(vi).toBe(VI_STORIES[cx.story]);
  });
});

/** A store in the state the lab reaches for a break, from the run's own messages. */
function caughtState(): SabotageState {
  const out = collect(FIRST_BREAK.gate, FIRST_BREAK.kind, 16);
  const start = out.find((m) => m.type === 'sabotage-start');
  const found = out.find((m) => m.type === 'sabotage-found');
  if (start?.type !== 'sabotage-start' || found?.type !== 'sabotage-found') throw new Error('no counterexample');
  return {
    ...IDLE,
    phase: 'caught',
    run: 1,
    gate: start.gate,
    cx: found.cx,
    story: found.story,
    path: found.path,
    foundMs: 4.2,
    scanning: true,
  };
}

describe("the lab's verdict", () => {
  it('says what a caught break would let happen, the property it breaks and the states', () => {
    const store = createSabotageStore();
    store.set(caughtState());
    renderWithProviders(<SabotageVerdict store={store} />);
    const v = screen.getByTestId('sabotage-verdict');
    expect(v).toHaveAttribute('data-phase', 'caught');
    expect(words(screen.getByTestId('sabotage-story').textContent)).toBe(
      'With this gate broken, your heir could claim while you are still checking in.',
    );
    expect(screen.getByTestId('sabotage-story')).toHaveAttribute('data-story', 'inherit-while-alive');
    expect(screen.getByTestId('sabotage-property')).toHaveAttribute('data-property', 'P3');
    expect(words(v.textContent)).toContain('found in 4 ms');
    expect(v.querySelector('[data-state-code="1"]')).not.toBeNull();
    expect(v.querySelector('[data-state-code="5"]')).not.toBeNull();
    expect(words(v.textContent)).not.toMatch(/redundant/i);
  });

  it('says it in Vietnamese', () => {
    const store = createSabotageStore();
    const s = caughtState();
    store.set(s);
    renderWithProviders(<SabotageVerdict store={store} />, { lang: 'vi' });
    const story = screen.getByTestId('sabotage-story').textContent ?? '';
    expect(story).toBe(storyText('vi', s.cx as never, s.story));
    expect(story).not.toMatch(/[A-Za-z]+ [A-Za-z]+ broken/);
  });

  it('says a break that changes nothing plainly, in the colour of a proof that holds', () => {
    const store = createSabotageStore();
    store.set({ ...IDLE, phase: 'redundant', run: 1, complete: true, foundMs: 3800, blocks: SABOTAGE_BLOCKS });
    renderWithProviders(<SabotageVerdict store={store} />);
    const r = screen.getByTestId('sabotage-redundant');
    expect(words(r.textContent)).toBe('This break changes nothing; every rule still holds.');
    expect(words(screen.getByTestId('sabotage-verdict').textContent)).toContain(
      'in all 67,108,864 situations, checked in 3.8 s',
    );
    expect(screen.queryByTestId('sabotage-story')).toBeNull();
  });

  it('announces each outcome once, in a live region', () => {
    const store = createSabotageStore();
    store.set(caughtState());
    renderWithProviders(<SabotageVerdict store={store} />);
    const live = document.querySelector('[aria-live]');
    expect(words(live?.textContent)).toContain('your heir could claim while you are still checking in');
  });
});

describe('the Sabotage section of /proof/', () => {
  beforeAll(() => {
    // The lab's canvases: happy-dom has no 2D context; the map layer paints nothing here.
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    created.length = 0;
    window.history.replaceState(null, '', '/proof/');
  });

  it('draws its frame and controls before the lab loads, the local line right above the break button', () => {
    stubIntersection();
    renderWithProviders(<SabotageSection />);
    const section = screen.getByTestId('sabotage');
    expect(section).toHaveAttribute('data-phase', 'idle');
    expect(section).toHaveAttribute('data-lab', 'idle');
    expect(section.id).toBe('sabotage');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Break one tiny part. Watch the proof catch it.',
    );
    expect(within(section).getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByTestId('sabotage-kind-stuck1')).toBeChecked();
    const select = screen.getByTestId('sabotage-gate') as HTMLSelectElement;
    expect(select.options).toHaveLength(196);
    expect(select.value).toBe('122');
    const local = screen.getByTestId('sabotage-local');
    expect(words(local.textContent)).toBe(
      'a local copy in your browser; the deployed circuit cannot change (beacon frozen)',
    );
    // The line and the first press share a block, the line first: nothing comes between them. The first press breaks
    // a random gate; picking one (the list, the keyboard's way to pick, and the chosen gate's break, named by its
    // number) is folded under it, in the page.
    const row = local.nextElementSibling;
    expect(row?.firstElementChild?.contains(screen.getByTestId('sabotage-random'))).toBe(true);
    const choose = screen.getByTestId('sabotage-choose');
    expect(choose.tagName).toBe('DETAILS');
    expect(choose.hasAttribute('open')).toBe(false);
    expect(select.closest('details')).toBe(choose);
    expect(screen.getByTestId('sabotage-break').closest('details')).toBe(choose);
    expect(screen.getByTestId('sabotage-break')).toHaveTextContent('Break gate 122');
    expect(screen.queryByTestId('sabotage-reset')).toBeNull();
    expect(screen.queryByTestId('sabotage-stop')).toBeNull();
    // The intact map is CSS: drawn at once, all green, with its words.
    const map = screen.getByTestId('sabotage-map');
    expect(map).toHaveAttribute('role', 'img');
    expect(screen.queryByTestId('sabotage-canvas')).toBeNull();
    expect(created).toHaveLength(0);
  });

  it('prerenders the intact map in CSS and the local line before the break button', () => {
    const { wrapper: Wrapper } = makeWrapper();
    const html = renderToString(
      <Wrapper>
        <SabotageSection />
      </Wrapper>,
    );
    const map = /<div[^>]*data-testid="sabotage-map"[^>]*>/.exec(html)?.[0] ?? '';
    expect(map).toContain('style="background-image:linear-gradient(to bottom,color-mix(in srgb,var(--atro-alive)');
    expect(map).not.toContain('--atro-danger');
    expect(html).toContain('data-lab="idle"');
    const local = html.indexOf('data-testid="sabotage-local"');
    const button = html.lastIndexOf('<button', html.indexOf('data-testid="sabotage-random"'));
    expect(html.indexOf('data-testid="sabotage-break"')).toBeGreaterThan(button);
    expect(local).toBeGreaterThan(0);
    expect(button).toBeGreaterThan(local);
    expect(html.slice(local, button)).not.toMatch(/<(button|select|input|a) /);
    expect(html.match(/<option /g)).toHaveLength(196);
  });

  it('loads the lab when the section comes near the screen, and starts a worker ahead of the first press', async () => {
    const show = stubIntersection();
    renderWithProviders(<SabotageSection />);
    expect(screen.getByTestId('sabotage')).toHaveAttribute('data-lab', 'idle');
    show(screen.getByTestId('sabotage'), true);
    // The section reads `ready` in the render that has the lab; the worker starts in an effect after that commit, so
    // the test waits for both instead of reading the worker list the moment the attribute appears.
    await waitFor(
      () => {
        expect(screen.getByTestId('sabotage')).toHaveAttribute('data-lab', 'ready');
        expect(created).toHaveLength(1);
      },
      { timeout: 10_000 },
    );
    expect(created).toHaveLength(1);
    expect(created[0].posted).toEqual([]);
  }, 30_000);

  it('never says the deployed circuit can change', () => {
    for (const lang of ['en', 'vi'] as const)
      for (const v of [...Object.values(shell[lang]), ...Object.values(sabotage[lang])])
        expect(v).not.toMatch(/circuit (on X Layer|deployed) (can|could|will) (change|break)/i);
  });

  it('breaks the picked gate from the keyboard, shows the case it gets wrong, stops and resets', async () => {
    stubIntersection();
    renderWithProviders(<SabotageSection />);
    // The reader opens "Or choose the gate", where the picking and the chosen gate's break are.
    const choose = screen.getByTestId('sabotage-choose') as HTMLDetailsElement;
    act(() => {
      choose.open = true;
      fireEvent(choose, new Event('toggle'));
    });
    expect(choose.open).toBe(true);
    fireEvent.click(screen.getByTestId('sabotage-kind-stuck1'));
    fireEvent.change(screen.getByTestId('sabotage-gate'), { target: { value: '122' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('sabotage-break'));
      await vi.waitFor(() => expect(screen.getByTestId('sabotage')).toHaveAttribute('data-phase', 'caught'));
    });
    expect(window.location.hash).toBe('#sabotage=122,stuck1');
    expect(created).toHaveLength(1);
    expect(created[0].posted).toEqual([{ type: 'sabotage', gate: 122, kind: 'stuck1' }]);
    expect(screen.getByTestId('sabotage')).toHaveAttribute('data-lab', 'ready');
    expect(words(screen.getByTestId('sabotage-story').textContent)).toContain('your heir could claim');
    expect(screen.getByTestId('sabotage-figure')).toHaveAttribute('data-broken', '122');
    expect(Number(screen.getByTestId('sabotage-figure').getAttribute('data-fault'))).toBeGreaterThan(0);

    // The fake checked only part of the cases: the scan still runs, and Stop ends it, keeping the case on screen.
    // The focus moves from Stop, which goes away, to Reset.
    screen.getByTestId('sabotage-stop').focus();
    fireEvent.click(screen.getByTestId('sabotage-stop'));
    expect(created[0].terminated).toBe(true);
    expect(screen.getByTestId('sabotage')).toHaveAttribute('data-phase', 'caught');
    expect(screen.queryByTestId('sabotage-stop')).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('sabotage-reset'));

    // Reset goes away too, and hands the focus to the break button.
    fireEvent.click(screen.getByTestId('sabotage-reset'));
    expect(screen.getByTestId('sabotage')).toHaveAttribute('data-phase', 'idle');
    expect(window.location.hash).toBe('');
    expect(screen.queryByTestId('sabotage-story')).toBeNull();
    expect(screen.queryByTestId('sabotage-reset')).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('sabotage-break'));
  });

  it('breaks a random gate in a random way at one press, and shows the pick in the list, the button and the link', async () => {
    stubIntersection();
    // 0.6 of 196 gates is gate 117; 0.6 of the four ways is the third, a rewired input.
    vi.spyOn(Math, 'random').mockReturnValue(0.6);
    renderWithProviders(<SabotageSection />);
    await act(async () => {
      fireEvent.click(screen.getByTestId('sabotage-random'));
      await vi.waitFor(() => expect(created[0]?.posted).toEqual([{ type: 'sabotage', gate: 117, kind: 'rewire' }]));
    });
    expect(window.location.hash).toBe('#sabotage=117,rewire');
    expect((screen.getByTestId('sabotage-gate') as HTMLSelectElement).value).toBe('117');
    expect(screen.getByTestId('sabotage-kind-rewire')).toBeChecked();
    expect(screen.getByTestId('sabotage-break')).toHaveTextContent('Break gate 117');
    // Reset hands the focus back to the press that broke it.
    screen.getByTestId('sabotage-reset').focus();
    fireEvent.click(screen.getByTestId('sabotage-reset'));
    expect(screen.getByTestId('sabotage')).toHaveAttribute('data-phase', 'idle');
    expect(document.activeElement).toBe(screen.getByTestId('sabotage-random'));
  });

  it('names the gate it is breaking before the worker answers', () => {
    const store = createSabotageStore();
    store.set({ ...IDLE, phase: 'starting', run: 1, chosen: 122 });
    renderWithProviders(<SabotageVerdict store={store} />);
    expect(words(screen.getByTestId('sabotage-wait').textContent)).toBe('Breaking gate 122 of the copy…');
  });

  it('breaks the gate a #sabotage= link names, at once', async () => {
    stubIntersection();
    window.history.replaceState(null, '', '/proof/#sabotage=57,rewire');
    Element.prototype.scrollIntoView = vi.fn();
    renderWithProviders(<SabotageSection />);
    await act(async () => {
      await vi.waitFor(() => expect(created[0]?.posted).toEqual([{ type: 'sabotage', gate: 57, kind: 'rewire' }]));
    });
    expect((screen.getByTestId('sabotage-gate') as HTMLSelectElement).value).toBe('57');
    expect(screen.getByTestId('sabotage-kind-rewire')).toBeChecked();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('jumps to a #sabotage= link without a smooth scroll when the reader prefers reduced motion', async () => {
    stubIntersection();
    const real = window.matchMedia;
    window.matchMedia = ((q: string) => {
      const m = real.call(window, q);
      Object.defineProperty(m, 'matches', { value: q.includes('prefers-reduced-motion: reduce') });
      return m;
    }) as typeof window.matchMedia;
    try {
      window.history.replaceState(null, '', '/proof/#sabotage=122,stuck1');
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      renderWithProviders(<SabotageSection />);
      await act(async () => {
        await vi.waitFor(() => expect(created[0]?.posted).toHaveLength(1));
      });
      expect(scroll).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' });
    } finally {
      window.matchMedia = real;
    }
  });
});
