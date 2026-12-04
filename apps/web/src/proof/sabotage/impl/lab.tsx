'use client';

import type { Counterexample, MutationKind } from '@atropyle/circuits';
import { ShieldCheck, ShieldX } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { Lang, Params } from '@/i18n/core';
import { useLang, useT } from '@/i18n/provider';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/count';
import { cssVar, parseHexColor, type Rgb } from '@/lib/css-color';
import { messages as labels, STATE_KEY } from '@/messages/labels.messages';
import { messages as proof } from '@/messages/proof.messages';
import { messages, VI_STORIES, ZH_STORIES } from '@/messages/sabotage.messages';
import { messages as shellMessages } from '@/messages/sabotage-shell.messages';
import { messages as xray } from '@/messages/xray.messages';
import { SabotageFigure } from '@/netlist/sabotage-figure';
import { useTheme } from '@/theme/provider';
import { type GlyphName, StateGlyph } from '@/thread/glyphs';
import type { WorkerLike } from '@/verify/impl/verify-client';
import { createVerifyWorker } from '@/workers/create-verify-worker';
import { FALLBACK, pixelOf, proofGrid, SHADES, TOTAL_CASES } from '../../paint';
import { IDLE, type SabotageState, type SabotageStore } from '../store';

/**
 * The Sabotage lab (WOW Pick 3), loaded on intent: the run of a break in the proof worker, the drawing of the broken
 * circuit, the map of the broken copy and the verdict. The first load of /proof/ holds the frame and the controls
 * (section.tsx) and the store this module writes.
 */

type Key = keyof typeof messages.en;
type Translate = (key: Key, params?: Params) => string;

/** Dots per region of the map: 2^26 cases, 64 per dot, 8 regions. */
const DOTS = 1 << 17;
const GRID = proofGrid(26);

interface Lab {
  worker?: WorkerLike;
  busy?: boolean;
}

const labOf = (store: SabotageStore) => store.lab as Lab;

/** A worker that is not running a scan, ready for the next break: started ahead so the first press waits less. */
export function warmSabotage(store: SabotageStore): void {
  const lab = labOf(store);
  lab.worker ??= createVerifyWorker();
}

/** Stops a scan that runs, by terminating its worker. */
function halt(store: SabotageStore): boolean {
  const lab = labOf(store);
  if (!lab.busy || !lab.worker) return false;
  lab.worker.onmessage = null;
  lab.worker.onerror = null;
  lab.worker.terminate();
  lab.worker = undefined;
  lab.busy = false;
  return true;
}

/** Breaks `gate` of a fresh copy and checks it; a scan still running for an earlier break stops first. */
export function startSabotage(store: SabotageStore, gate: number, kind: MutationKind): void {
  halt(store);
  const lab = labOf(store);
  const w = lab.worker ?? createVerifyWorker();
  lab.worker = w;
  lab.busy = true;
  const dots = new Uint8Array(DOTS);
  store.set({ ...IDLE, phase: 'starting', run: store.get().run + 1, chosen: gate, dots });
  const settle = () => {
    lab.busy = false;
    w.onmessage = null;
    w.onerror = null;
  };
  w.onmessage = (e) => {
    const m = e.data;
    switch (m.type) {
      case 'sabotage-start':
        store.set({ phase: 'searching', gate: m.gate, scanning: true });
        return;
      case 'sabotage-found':
        store.set({ phase: 'caught', cx: m.cx, story: m.story, path: m.path, foundMs: m.ms });
        return;
      case 'sabotage-progress':
        dots.set(m.masks, m.from);
        store.set({ blocks: m.blocks, failing: m.failing, dotsDone: m.from + m.masks.length });
        return;
      case 'sabotage-done': {
        settle();
        const caught = store.get().cx !== null;
        store.set({
          phase: caught ? 'caught' : 'redundant',
          failing: m.failing,
          scanning: false,
          complete: true,
          ...(caught ? {} : { foundMs: m.ms }),
        });
        return;
      }
      case 'error':
        settle();
        w.terminate();
        lab.worker = undefined;
        store.set({ phase: 'error', scanning: false, error: m.error });
        return;
      default:
        return;
    }
  };
  w.onerror = () => {
    settle();
    w.terminate();
    lab.worker = undefined;
    store.set({ phase: 'error', scanning: false });
  };
  w.postMessage({ type: 'sabotage', gate, kind });
}

/** Stops the scan; a counterexample already found stays on screen. */
export function stopSabotage(store: SabotageStore): void {
  if (!halt(store)) return;
  const s = store.get();
  store.set({ phase: s.cx ? 'caught' : 'stopped', scanning: false });
}

/** Stops every worker of the lab: the reader left the page. */
export function disposeSabotage(store: SabotageStore): void {
  halt(store);
  const lab = labOf(store);
  lab.worker?.terminate();
  lab.worker = undefined;
}

/** Back to the intact copy. */
export function resetSabotage(store: SabotageStore): void {
  halt(store);
  store.set({ ...IDLE, run: store.get().run + 1 });
}

const useSabotage = (store: SabotageStore): SabotageState =>
  useSyncExternalStore(store.subscribe, store.get, store.get);

/** One field of the state: a part that reads only it re-renders only when it changes. */
function useSlice<T>(store: SabotageStore, of: (s: SabotageState) => T): T {
  const get = () => of(store.get());
  return useSyncExternalStore(store.subscribe, get, get);
}

export function SabotageFigureView({
  store,
  selected,
  onPick,
}: {
  store: SabotageStore;
  selected: number;
  onPick(gate: number): void;
}) {
  // Only what the drawing shows: the scan's progress messages do not re-render it.
  const run = useSlice(store, (s) => s.run);
  const idle = useSlice(store, (s) => s.phase === 'idle');
  const gate = useSlice(store, (s) => s.gate);
  const path = useSlice(store, (s) => s.path);
  return (
    <SabotageFigure
      key={run}
      selected={selected}
      broken={idle ? null : gate}
      path={path}
      onPick={onPick}
      className="absolute inset-0"
    />
  );
}

/** The ring around the counterexample's dot pulses twice as it lands, unless the reader prefers reduced motion. */
const RING_CSS = `@media (prefers-reduced-motion:no-preference){.sb-ring{animation:sb-ring 900ms cubic-bezier(.16,1,.3,1) 2 both}}
@keyframes sb-ring{from{opacity:.3;scale:2.4}to{opacity:1;scale:1}}`;

/** Halo of a failing dot, in canvas pixels each way: 7 × 7, about 3 px of a 450 px plate. */
const HALO = 3;

interface Painter {
  run: number;
  theme: string;
  painted: number;
  data: Uint8ClampedArray<ArrayBuffer> | null;
  image: ImageData | null;
  ok: Rgb[];
  bad: Rgb[];
  danger: string;
}

function mix(c: Rgb, base: Rgb, k: number): Rgb {
  return [
    Math.round(base[0] + (c[0] - base[0]) * k),
    Math.round(base[1] + (c[1] - base[1]) * k),
    Math.round(base[2] + (c[2] - base[2]) * k),
  ];
}

/**
 * The map of the broken copy, over the intact map of the section: one dot of 64 cases per starting state, as on the
 * map of the proof (paint.ts), green where every case of the dot answers like the policy and red where one does not.
 * A red dot is painted again, larger, on a second canvas, so a single failing case shows on a phone. A ring marks the
 * counterexample of the verdict. Nothing while idle: the intact map of the section shows through.
 */
export function SabotageMapLayer({ store }: { store: SabotageStore }) {
  const s = useSabotage(store);
  const { resolved } = useTheme();
  const baseRef = useRef<HTMLCanvasElement>(null);
  const marksRef = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter>({
    run: -1,
    theme: '',
    painted: 0,
    data: null,
    image: null,
    ok: [],
    bad: [],
    danger: '',
  });

  useLayoutEffect(() => {
    const canvas = baseRef.current;
    const over = marksRef.current;
    if (!canvas || !over || !s.dots) return;
    const st = painter.current;
    const g = GRID;
    const ctx = canvas.getContext('2d', { alpha: false });
    const mctx = over.getContext('2d');
    if (st.run !== s.run || st.theme !== resolved || !st.data) {
      const read = (t: 'alive' | 'danger' | 'surface-3') =>
        parseHexColor(cssVar(`--atro-${t}`, canvas)) ??
        (parseHexColor(t === 'danger' ? (resolved === 'dark' ? '#ff6b5e' : '#b42318') : FALLBACK[resolved][t]) as Rgb);
      const baseRgb = read('surface-3');
      st.ok = SHADES.map((k) => mix(read('alive'), baseRgb, k));
      st.bad = SHADES.map((k) => mix(read('danger'), baseRgb, 0.55 + 0.45 * k));
      st.danger = `rgb(${read('danger').join(' ')})`;
      const data = new Uint8ClampedArray(g.size * g.size * 4);
      for (let i = 0; i < data.length; i += 4) {
        data[i] = baseRgb[0];
        data[i + 1] = baseRgb[1];
        data[i + 2] = baseRgb[2];
        data[i + 3] = 255;
      }
      st.data = data;
      st.image = new ImageData(data, g.size, g.size);
      st.painted = 0;
      st.run = s.run;
      st.theme = resolved;
      mctx?.clearRect(0, 0, g.size, g.size);
    }
    const data = st.data as Uint8ClampedArray<ArrayBuffer>;
    const to = Math.min(s.dotsDone, g.perRegion);
    const shift = g.hBits - 2;
    if (mctx) mctx.fillStyle = st.danger;
    for (let p = st.painted; p < to; p++) {
      const { x: x0, y: y0 } = pixelOf(g, 0, p);
      const band = (p >>> shift) & 3;
      const mask = s.dots[p];
      for (let r = 0; r < 8; r++) {
        const rx = (r & 3) * g.w;
        const ry = (r >> 2) * g.h;
        const x = rx + x0;
        const y = ry + y0;
        const bad = (mask >> r) & 1;
        const c = bad ? st.bad[band] : st.ok[band];
        const i = (y * g.size + x) * 4;
        data[i] = c[0];
        data[i + 1] = c[1];
        data[i + 2] = c[2];
        if (bad && mctx) {
          const left = Math.max(rx, x - HALO);
          const top = Math.max(ry, y - HALO);
          const right = Math.min(rx + g.w, x + HALO + 1);
          const bottom = Math.min(ry + g.h, y + HALO + 1);
          mctx.fillRect(left, top, right - left, bottom - top);
        }
      }
    }
    if (to > st.painted || st.painted === 0) {
      st.painted = to;
      if (ctx && st.image) ctx.putImageData(st.image, 0, 0);
    }
    canvas.dataset.painted = String(st.painted * 8);
    canvas.dataset.run = String(st.run);
  }, [s, resolved]);

  if (s.phase === 'idle' || !s.dots) return null;
  const ring = s.cx ? pixelOf(GRID, s.cx.state, s.cx.inputs >>> 6) : null;
  return (
    <>
      <style>{RING_CSS}</style>
      <canvas
        ref={baseRef}
        width={GRID.size}
        height={GRID.size}
        data-testid="sabotage-canvas"
        className="absolute inset-0 block size-full [image-rendering:pixelated]"
      />
      <canvas
        ref={marksRef}
        width={GRID.size}
        height={GRID.size}
        data-testid="sabotage-marks"
        className="pointer-events-none absolute inset-0 block size-full [image-rendering:pixelated]"
      />
      {ring ? (
        <span
          data-testid="sabotage-ring"
          data-state={s.cx?.state}
          className="sb-ring pointer-events-none absolute z-10 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-danger ring-2 ring-bg"
          style={{ left: `${((ring.x + 0.5) / GRID.size) * 100}%`, top: `${((ring.y + 0.5) / GRID.size) * 100}%` }}
        />
      ) : null}
    </>
  );
}

/** What the map shows, in words, and how far the scan is. Null while idle: the section says the intact line. */
export function SabotageMapCaption({ store }: { store: SabotageStore }) {
  const s = useSabotage(store);
  const t = useT(messages);
  const { lang } = useLang();
  if (s.phase === 'idle') return null;
  const total = formatCount(TOTAL_CASES, lang);
  const checked = Math.min(s.blocks * 32, TOTAL_CASES);
  const done = formatCount(checked, lang);
  const failing = formatCount(s.failing, lang);
  let line: string;
  if (s.complete) line = s.failing > 0 ? t('failing', { failing, total }) : t('holds', { total });
  else if (s.failing > 0) line = `${t('scanning', { done, total })} · ${t('failingSoFar', { failing })}`;
  else line = t('scanning', { done, total });
  return (
    <div data-testid="sabotage-map-caption" data-complete={String(s.complete)} className="flex min-h-14 flex-col gap-2">
      {/* The bar's colour is the copy's state: red once a case breaks the policy, green while none has. */}
      <div
        role="progressbar"
        aria-label={t('progressLabel')}
        aria-valuemin={0}
        aria-valuemax={TOTAL_CASES}
        aria-valuenow={checked}
        aria-valuetext={t('scanning', { done, total })}
        data-tone={s.failing > 0 ? 'bad' : 'ok'}
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
      >
        <div
          className={cn('h-full rounded-full', s.failing > 0 ? 'bg-danger' : 'bg-alive')}
          style={{ width: `${(checked / TOTAL_CASES) * 100}%` }}
        />
      </div>
      <p className="font-mono text-ink-muted text-small tabular-nums">{line}</p>
    </div>
  );
}

const GLYPH: Record<string, GlyphName> = {
  active: 'active',
  grace: 'grace',
  recovery: 'recovery',
  releasedInherit: 'releasedInherit',
  releasedRecover: 'releasedRecover',
};
const CODE_STATE = ['active', 'grace', null, 'recovery', null, 'releasedInherit', null, 'releasedRecover'] as const;
/**
 * The sentence of a counterexample, in the reader's language: the circuits package's story for it. `english` is the
 * package's own sentence, which the worker sent (storyOf).
 */
export function storyText(lang: Lang, cx: Counterexample, english: string): string {
  if (lang === 'en') return english;
  return (lang === 'zh' ? ZH_STORIES : VI_STORIES)[cx.story];
}

function StateChip({ code }: { code: number }) {
  const l = useT(labels);
  const t = useT(messages);
  const s = CODE_STATE[code & 7];
  return (
    <span className="inline-flex items-center gap-1.5" data-state-code={code}>
      <StateGlyph
        name={s ? GLYPH[s] : 'unused'}
        className={cn(
          'size-5 shrink-0',
          s === 'active' && 'text-alive',
          s === 'grace' && 'text-grace',
          s === 'recovery' && 'text-recovery',
          (s === 'releasedInherit' || s === 'releasedRecover') && 'text-release',
          !s && 'text-line-strong',
        )}
      />
      <span>{s ? l(STATE_KEY[s]) : t('unusedState')}</span>
    </span>
  );
}

function signalList(t: Translate, out: number): string {
  const names: Key[] = [];
  if (out & 1) names.push('signalAlarm');
  if (out & 2) names.push('signalCancel');
  if (out & 4) names.push('signalRelease');
  return names.length ? names.map((k) => t(k)).join(', ') : t('signalNone');
}

const bits = (v: number, n: number) => v.toString(2).padStart(n, '0');

/** The counterexample's inputs, field by field, in the X-ray's own words for them (xray.messages.ts). */
function Details({ s, t, lang }: { s: SabotageState; t: Translate; lang: Lang }) {
  const x = useT(xray);
  const cx = s.cx as Counterexample;
  const v = cx.inputs;
  const fields: [string, string][] = [
    [x('fIdle'), String(v & 15)],
    [x('fThreshold'), String((v >>> 4) & 15)],
    [x('fInhVotes'), String((v >>> 8) & 31)],
    [x('fRecVotes'), String((v >>> 13) & 31)],
    [x('fK'), String((v >>> 18) & 7)],
    [x('fAlive'), (v >>> 21) & 1 ? x('yes') : x('no')],
    [x('fWindowDone'), (v >>> 22) & 1 ? x('yes') : x('no')],
  ];
  return (
    <details className="group text-small" data-testid="sabotage-details">
      <summary className="cursor-pointer rounded-sm text-ink-muted hover:text-ink">{t('details')}</summary>
      <div className="mt-3 flex flex-col gap-3">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
          <dt className="text-ink-muted">{t('detailState')}</dt>
          <dd className="text-right font-mono tabular-nums">{bits(cx.state, 3)}</dd>
          {fields.map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="text-right font-mono tabular-nums">{val}</dd>
            </div>
          ))}
          <dt className="text-ink-muted">{t('detailInputs')}</dt>
          <dd className="text-right font-mono tabular-nums wrap-anywhere">{bits(v, 23)}</dd>
        </dl>
        {s.path ? (
          <p className="text-ink-muted">{t('detailPath', { n: formatCount(s.path.gates.length, lang) })}</p>
        ) : null}
      </div>
    </details>
  );
}

const BADGE = 'inline-flex size-9 shrink-0 items-center justify-center rounded-full';

/** The verdict of a break, in the box the section keeps for it. */
export function SabotageVerdict({ store }: { store: SabotageStore }) {
  const s = useSabotage(store);
  const t = useT(messages);
  const p = useT(proof);
  const shell = useT(shellMessages);
  const { lang } = useLang();
  const total = formatCount(TOTAL_CASES, lang);
  let live = '';
  let body: ReactNode;
  switch (s.phase) {
    case 'idle':
      body = <p className="text-ink-muted">{shell('idle')}</p>;
      break;
    case 'starting':
    case 'searching':
      body = (
        <p className="text-ink-muted" data-testid="sabotage-wait">
          {s.phase === 'starting' ? t('starting', { gate: s.chosen ?? '' }) : t('searching')}
        </p>
      );
      break;
    case 'caught': {
      const cx = s.cx as Counterexample;
      const story = storyText(lang, cx, s.story);
      live = t('liveCaught', { story });
      const others = cx.properties.filter((q) => q !== cx.property);
      body = (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className={cn(BADGE, 'bg-danger text-on-danger')}>
              <ShieldX size={20} strokeWidth={1.75} />
            </span>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-danger text-title">{t('caughtTitle')}</span>
              <span className="font-mono text-caption text-ink-muted tabular-nums">
                {t('caughtIn', { ms: formatCount(Math.max(1, Math.round(s.foundMs)), lang) })}
              </span>
            </p>
          </div>
          <p
            data-testid="sabotage-story"
            data-story={cx.story}
            className="text-balance border-danger border-l-2 pl-4 font-display text-ink text-title"
          >
            {story}
          </p>
          <div className="flex flex-col gap-1 text-small">
            <p data-testid="sabotage-property" data-property={cx.property}>
              <span className="mr-2 font-medium text-danger">{t('breaks')}</span>
              {p(cx.property === 'P8' ? 'P8Plain' : cx.property)}
              <span className="ml-2 font-mono text-caption text-ink-muted">{cx.property}</span>
            </p>
            {others.length > 0 ? (
              <p className="text-ink-muted">
                {t('alsoBreaks')} <span className="font-mono">{others.join(' · ')}</span>
              </p>
            ) : null}
          </div>
          <dl className="grid gap-x-6 gap-y-2 text-small sm:grid-cols-[auto_minmax(0,1fr)]">
            <dt className="text-ink-muted">{t('caseStart')}</dt>
            <dd>
              <StateChip code={cx.state} />
            </dd>
            <dt className="text-ink-muted">{t('caseCopy')}</dt>
            <dd className="font-medium text-danger">
              <StateChip code={cx.next} />
            </dd>
            <dt className="text-ink-muted">{t('casePolicy')}</dt>
            <dd>
              <StateChip code={cx.expectNext} />
            </dd>
          </dl>
          {cx.out !== cx.expectOut ? (
            <p className="text-small">
              {t('signals', { copy: signalList(t, cx.out), policy: signalList(t, cx.expectOut) })}
            </p>
          ) : null}
          {cx.lifelike ? null : <p className="text-ink-muted text-small">{t('notLifelike')}</p>}
          <Details s={s} t={t} lang={lang} />
        </div>
      );
      break;
    }
    case 'redundant':
      live = t('liveRedundant');
      body = (
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className={cn(BADGE, 'bg-alive text-bg')}>
            <ShieldCheck size={20} strokeWidth={1.75} />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <p data-testid="sabotage-redundant" className="text-balance font-display text-alive text-title">
              {t('redundantTitle')}
            </p>
            <p className="text-ink-muted text-small">
              {t('redundantBody', { total, seconds: formatCount(s.foundMs / 1000 || 0, lang, 1) })}
            </p>
          </div>
        </div>
      );
      break;
    case 'stopped':
      live = t('liveStopped');
      body = <p className="text-ink-muted">{t('stopped')}</p>;
      break;
    default:
      body = (
        <p role="alert" className="text-danger">
          {t('error')}
        </p>
      );
  }
  return (
    <div data-testid="sabotage-verdict" data-phase={s.phase} className="flex flex-col">
      {body}
      <p aria-live="polite" className="sr-only">
        {live}
      </p>
    </div>
  );
}
