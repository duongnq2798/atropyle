'use client';

import { Dices, HardDrive, RotateCcw, Square, Zap } from 'lucide-react';
import {
  type CSSProperties,
  type RefCallback,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useLang, useT } from '@/i18n/provider';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/count';
import { inOwnTask, lazyChunk, useChunk } from '@/lib/lazy-chunk';
import { messages } from '@/messages/sabotage-shell.messages';
import { usePrefersReducedMotion } from '@/motion/provider';
import { Button } from '@/ui/button';
import { FOLD } from '../engineers';
import { CASES_PER_DOT, SHADES, TOTAL_CASES } from '../paint';
import {
  FIRST_BREAK,
  parseSabotageHash,
  REDUNDANT_EXAMPLE,
  SABOTAGE_GATES,
  SABOTAGE_KINDS,
  type SabotageChoice,
  sabotageHash,
} from './hash';
import { createSabotageStore, IDLE, type SabotageStore } from './store';

/**
 * The lab (impl/lab.tsx: the run in the proof worker, the drawing, the map of the broken copy and the verdict) loads only
 * on intent: the section near the screen, a pointer or focus in it, a press, or a `#sabotage=` link. Never in the first
 * load of /proof/ (test/build/first-load.test.ts).
 */
const LAB = lazyChunk(inOwnTask(() => import('./impl/lab')));

/** The section loads its lab once it comes within this margin of the screen. */
const NEAR = '600px 0px';

/**
 * The intact copy's map, drawn in CSS so the first paint has it: the eight regions of the proof's map (4 across, 2
 * down), each in its four bands of shade from top to bottom (paint.ts SHADES), all green. It is what the proof on
 * this page shows of the policy, and what the lab's canvas paints for a copy that answers like it everywhere.
 */
const INTACT: CSSProperties = (() => {
  const shade = (k: number) => `color-mix(in srgb,var(--atro-alive) ${Math.round(k * 100)}%,var(--atro-surface-3))`;
  const stops: string[] = [];
  for (let half = 0; half < 2; half++) {
    SHADES.forEach((k, band) => {
      stops.push(`${shade(k)} 0 ${(half * 50 + (band + 1) * 12.5).toFixed(1)}%`);
    });
  }
  return { backgroundImage: `linear-gradient(to bottom,${stops.join(',')})` };
})();

/** The drawing's own proportions (VIEW of netlist-geometry.ts), held before the lab draws in it. */
const FIGURE_BOX: CSSProperties = { aspectRatio: '1200 / 520' };

/** The lines between the regions, in the page's colour over the map. */
const HAIRLINE: CSSProperties = { borderColor: 'color-mix(in srgb,var(--atro-bg) 80%,transparent)' };
const REGIONS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
/** Gate numbers 0 … 195, for the list. */
const GATE_LIST: readonly number[] = Array.from({ length: SABOTAGE_GATES }, (_, g) => g);

/** The key of the map: a swatch and its words (colour is never the only signal: the ring and the size say it too). */
function MapKey() {
  const t = useT(messages);
  const items: { key: 'keyOk' | 'keyBroken' | 'keyPending' | 'keyCase'; swatch: string }[] = [
    { key: 'keyOk', swatch: 'size-3 rounded-[3px] bg-alive' },
    { key: 'keyBroken', swatch: 'size-3 rounded-[3px] bg-danger' },
    { key: 'keyPending', swatch: 'size-3 rounded-[3px] border border-line-strong bg-surface-3' },
    { key: 'keyCase', swatch: 'size-3.5 rounded-full border-2 border-danger' },
  ];
  return (
    <ul className="grid gap-x-6 gap-y-2 text-small sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.key} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn('shrink-0', i.swatch)} />
          <span>{t(i.key)}</span>
        </li>
      ))}
    </ul>
  );
}

const SEGMENT =
  'relative inline-flex h-9 cursor-pointer items-center rounded-full border border-line-strong px-3.5 text-small ' +
  'text-ink-muted transition-colors duration-150 hover:border-thread has-checked:border-thread ' +
  'has-checked:bg-surface-2 has-checked:font-medium has-checked:text-ink has-focus-visible:outline-2 ' +
  'has-focus-visible:outline-thread has-focus-visible:outline-offset-2';

/**
 * Sabotage (WOW Pick 3): break one NAND gate of a local copy of the policy circuit and watch the proof catch it. The
 * frame, the controls and the intact map are in the first load and prerendered, so the section never moves when the
 * lab arrives; the lab fills the drawing, the map and the verdict in their boxes. The line of `local` sits right above
 * the first press, "Break a random gate": the copy is the reader's own, and the circuit on X Layer cannot change.
 * Picking a gate and the way it breaks (the list is the keyboard's way to pick one) is folded under it (plain-proof);
 * a gate picked on the drawing opens the fold, with the chosen gate's break button.
 */
export function SabotageSection() {
  const t = useT(messages);
  const { lang } = useLang();
  const reduced = usePrefersReducedMotion();
  const storeRef = useRef<SabotageStore | null>(null);
  storeRef.current ??= createSabotageStore();
  const store = storeRef.current;
  // Only what the controls show: the progress of a scan, many messages a second, re-renders the lab's parts alone.
  const phase = useSyncExternalStore(
    store.subscribe,
    () => store.get().phase,
    () => IDLE.phase,
  );
  const scanning = useSyncExternalStore(
    store.subscribe,
    () => store.get().scanning,
    () => IDLE.scanning,
  );
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const [choice, setChoice] = useState<SabotageChoice>(FIRST_BREAK);
  const [wanted, setWanted] = useState(false);
  const [failed, setFailed] = useState(false);
  const lab = useChunk(LAB, wanted, () => setFailed(true));
  const ref = useRef<HTMLElement>(null);
  /** The fragment the page wrote itself (press): a hashchange for it, which some engines fire, is no new link. */
  const own = useRef<string | null>(null);
  const breakRef = useRef<HTMLButtonElement>(null);
  const randomRef = useRef<HTMLButtonElement>(null);
  const resetRef = useRef<HTMLButtonElement | null>(null);
  /** "Or choose the gate": folded at first; a gate picked on the drawing opens it, with its break button. */
  const chooseRef = useRef<HTMLDetailsElement>(null);
  /** Where the focus goes after this render: Stop or Reset had it and went away (pressed, or the scan ended). */
  const moveFocus = useRef<'reset' | 'break' | null>(null);
  // A ref's cleanup runs while the button is still in the page, so it can tell whether the button had the focus.
  const stopRef = useCallback<RefCallback<HTMLButtonElement>>((el) => {
    if (!el) return;
    return () => {
      if (document.activeElement === el) moveFocus.current = 'reset';
    };
  }, []);
  const resetCallback = useCallback<RefCallback<HTMLButtonElement>>((el) => {
    resetRef.current = el;
    if (!el) return;
    return () => {
      resetRef.current = null;
      if (document.activeElement === el) moveFocus.current = 'break';
    };
  }, []);

  // Stop gives way to Reset, Reset to the break button: the keyboard keeps its place instead of falling to the page.
  useLayoutEffect(() => {
    const to = moveFocus.current;
    if (!to) return;
    moveFocus.current = null;
    // To the chosen gate's button while its fold is open, else to the random press.
    const start = chooseRef.current?.open ? breakRef : randomRef;
    ((to === 'reset' && resetRef.current) || start.current)?.focus();
  });

  // Near the screen: load the lab, so the first press does not wait for it.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setWanted(true);
          io.disconnect();
        }
      },
      { rootMargin: NEAR },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // A worker ready ahead of the first press; every worker stops when the reader leaves the page.
  useEffect(() => {
    if (lab) lab.warmSabotage(store);
  }, [lab, store]);
  useEffect(() => () => LAB.peek()?.disposeSabotage(store), [store]);

  const run = (c: SabotageChoice) => {
    setWanted(true);
    LAB.load().then(
      (l) => l.startSabotage(store, c.gate, c.kind),
      () => setFailed(true),
    );
  };

  // `#sabotage=<gate>[,<kind>]`: break that gate at once, and bring the section on screen. Once, for the fragment of
  // the load and its later edits; `run` uses only refs and the store, and the reader's motion preference is read
  // from its ref when the link applies (the first render is a hydration one, which does not know it yet).
  // biome-ignore lint/correctness/useExhaustiveDependencies: subscribed once, see above
  useEffect(() => {
    const apply = () => {
      if (window.location.hash === own.current) return;
      own.current = null;
      const c = parseSabotageHash(window.location.hash);
      if (!c) return;
      setChoice(c);
      run(c);
      const still = reducedRef.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      ref.current?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, []);

  const breakChoice = (c: SabotageChoice) => {
    own.current = sabotageHash(c);
    window.history.replaceState(null, '', own.current);
    run(c);
  };
  /** Any of the gates, broken any of the ways: the drawing, the list and the chosen gate's button follow it. */
  const pressRandom = () => {
    const c: SabotageChoice = {
      gate: Math.floor(Math.random() * SABOTAGE_GATES),
      kind: SABOTAGE_KINDS[Math.floor(Math.random() * SABOTAGE_KINDS.length)],
    };
    setChoice(c);
    breakChoice(c);
  };
  const reset = () => {
    LAB.peek()?.resetSabotage(store);
    own.current = null;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  };

  const total = formatCount(TOTAL_CASES, lang);
  const busy = phase === 'starting';
  return (
    <section
      ref={ref}
      id="sabotage"
      data-testid="sabotage"
      data-phase={phase}
      data-lab={lab ? 'ready' : failed ? 'failed' : 'idle'}
      aria-labelledby="sabotage-title"
      className="flex scroll-mt-20 flex-col gap-8"
      onPointerEnter={() => setWanted(true)}
      onFocus={() => setWanted(true)}
    >
      <header className="flex max-w-3xl flex-col gap-3">
        <p className="font-mono text-caption text-danger uppercase tracking-[0.14em]">{t('eyebrow')}</p>
        <h2 id="sabotage-title" className="text-balance font-display text-h2">
          {t('title')}
        </h2>
        <p className="text-pretty text-ink-muted text-lead">{t('lead', { gates: SABOTAGE_GATES })}</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-12">
        <div className="flex min-w-0 flex-col gap-5">
          <figure className="flex flex-col gap-2">
            <div className="rounded-2xl border border-line bg-surface-1 p-2 sm:p-4">
              <div className="relative w-full" style={FIGURE_BOX}>
                {lab ? (
                  <lab.SabotageFigureView
                    store={store}
                    selected={choice.gate}
                    onPick={(gate) => {
                      setChoice((c) => ({ ...c, gate }));
                      if (chooseRef.current) chooseRef.current.open = true;
                    }}
                  />
                ) : null}
              </div>
            </div>
            <figcaption className="text-ink-muted text-small">{t('figureHint')}</figcaption>
          </figure>
          <div className="flex flex-col gap-5 rounded-2xl border border-line bg-surface-1 p-5 sm:p-6">
            <div className="flex flex-col gap-3">
              <p data-testid="sabotage-local" className="flex items-start gap-2 text-ink-muted text-small">
                <HardDrive aria-hidden="true" size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                <span>{t('local')}</span>
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {/* The primary press: no choice to make first. The chosen gate's button, the drawing and the list
                    below stay for a reader who wants to pick (plain-proof). */}
                <Button
                  ref={randomRef}
                  data-testid="sabotage-random"
                  variant="danger"
                  size="lg"
                  icon={<Dices aria-hidden="true" />}
                  loading={busy}
                  loadingLabel={t('breaking')}
                  onClick={pressRandom}
                >
                  {t('random')}
                </Button>
                {/* Reset before Stop: Reset stays from the press to the end, and Stop comes and goes after it, so a
                    break moves neither (a #sabotage= link has no input, and the section must not shift). */}
                {phase !== 'idle' ? (
                  <Button
                    ref={resetCallback}
                    data-testid="sabotage-reset"
                    variant="ghost"
                    size="lg"
                    icon={<RotateCcw aria-hidden="true" />}
                    onClick={reset}
                  >
                    {t('reset')}
                  </Button>
                ) : null}
                {scanning ? (
                  <Button
                    data-testid="sabotage-stop"
                    variant="secondary"
                    size="lg"
                    icon={<Square aria-hidden="true" />}
                    ref={stopRef}
                    onClick={() => LAB.peek()?.stopSabotage(store)}
                  >
                    {t('stop')}
                  </Button>
                ) : null}
              </div>
            </div>
            <details ref={chooseRef} data-testid="sabotage-choose" className="border-line border-t pt-4">
              <summary className={FOLD}>{t('choose')}</summary>
              <div className="mt-4 flex flex-col gap-5">
                <fieldset className="flex flex-col gap-2.5">
                  <legend className="mb-2 font-medium text-small">{t('kindLegend')}</legend>
                  <div className="flex flex-wrap gap-2">
                    {SABOTAGE_KINDS.map((k) => (
                      <label key={k} className={SEGMENT}>
                        <input
                          type="radio"
                          name="sabotage-kind"
                          value={k}
                          checked={choice.kind === k}
                          onChange={() => setChoice((c) => ({ ...c, kind: k }))}
                          data-testid={`sabotage-kind-${k}`}
                          className="sr-only"
                        />
                        {t(k)}
                      </label>
                    ))}
                  </div>
                  <p className="text-ink-muted text-small">{t(`${choice.kind}Hint`)}</p>
                </fieldset>
                <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                  <label className="flex flex-col gap-1.5 text-small">
                    <span className="font-medium">{t('gateLabel')}</span>
                    <select
                      data-testid="sabotage-gate"
                      value={choice.gate}
                      onChange={(e) => setChoice((c) => ({ ...c, gate: Number(e.target.value) }))}
                      className="h-10 w-36 rounded-lg border border-line-strong bg-surface-2 px-3 font-mono text-ink tabular-nums"
                    >
                      {GATE_LIST.map((g) => (
                        <option key={g} value={g}>
                          {t('gateOption', { n: g })}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-2 text-small">
                    <span className="text-ink-muted">{t('examples')}</span>
                    {(
                      [
                        [FIRST_BREAK, 'exampleCaught'],
                        [REDUNDANT_EXAMPLE, 'exampleRedundant'],
                      ] as const
                    ).map(([c, key]) => (
                      <button
                        key={key}
                        type="button"
                        data-testid={`sabotage-${key}`}
                        onClick={() => setChoice(c)}
                        className="rounded-sm text-thread underline decoration-thread/40 underline-offset-4 hover:decoration-thread"
                      >
                        {t(key)}
                      </button>
                    ))}
                  </p>
                </div>
                {/* The chosen gate's break, named by its number: the drawing, the list and the examples all set it. */}
                <div>
                  <Button
                    ref={breakRef}
                    data-testid="sabotage-break"
                    variant="secondary"
                    size="lg"
                    icon={<Zap aria-hidden="true" />}
                    loading={busy}
                    loadingLabel={t('breaking')}
                    onClick={() => breakChoice(choice)}
                  >
                    {t('breakGate', { n: choice.gate })}
                  </Button>
                </div>
              </div>
            </details>
          </div>
          <div className="rounded-2xl border border-line bg-surface-1 p-5 sm:p-6">
            {failed ? (
              <p role="alert" className="text-danger">
                {t('failed')}
              </p>
            ) : lab ? (
              <lab.SabotageVerdict store={store} />
            ) : (
              <p className="text-ink-muted">{t('idle')}</p>
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <h3 className="font-display text-title">{t('mapTitle')}</h3>
          <div className="w-full rounded-2xl border border-line bg-surface-2 p-1.5 sm:p-2">
            <div
              role="img"
              aria-label={t('mapLabel', { perDot: CASES_PER_DOT })}
              data-testid="sabotage-map"
              className="relative aspect-square overflow-hidden bg-surface-3"
              style={INTACT}
            >
              {lab ? <lab.SabotageMapLayer store={store} /> : null}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-4 grid-rows-2">
                {REGIONS.map((r) => (
                  <span key={r} style={HAIRLINE} className={cn((r & 3) !== 3 && 'border-r', r < 4 && 'border-b')} />
                ))}
              </div>
            </div>
          </div>
          {lab && phase !== 'idle' ? (
            <lab.SabotageMapCaption store={store} />
          ) : (
            // The same rows as the lab's caption (a bar, then a line), so the key below does not move when a scan
            // starts. The bar is full and green: the proof above checks every case of the intact copy.
            <div className="flex min-h-14 flex-col gap-2">
              <div aria-hidden="true" className="h-1.5 w-full rounded-full bg-alive" />
              <p className="text-ink-muted text-small">{t('mapIdle', { total })}</p>
            </div>
          )}
          <MapKey />
        </div>
      </div>
    </section>
  );
}
