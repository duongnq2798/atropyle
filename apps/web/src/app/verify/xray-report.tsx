'use client';

import { ArrowRight, Check, ChevronDown, type LucideIcon, Minus, RotateCcw, X } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { DEPTHS, LATCHES, NANDS } from '@/home/netlist-geometry';
import { useLang, useT } from '@/i18n/provider';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/count';
import { explorerName, explorerTx } from '@/lib/links';
import { chainDate, isoDate } from '@/lib/when';
import { messages as glossary } from '@/messages/glossary.messages';
import { messages } from '@/messages/xray.messages';
import { NetlistXray } from '@/netlist/netlist-xray';
import { PROGRAM } from '@/netlist/program';
import { type WireValues, wireValues } from '@/netlist/wire-values';
import { vaultHref, verifyHref } from '@/routes';
import { NavLink } from '@/shell/nav-link';
import { StateBadge } from '@/thread/state-badge';
import { Address } from '@/ui/address';
import { buttonClass } from '@/ui/button';
import { ExternalLink } from '@/ui/external-link';
import { VisuallyHidden } from '@/ui/visually-hidden';
import type { Decision, DecisionCheck, DecisionTrace } from '@/verify/types';
import type { VerifySite } from './verify-report';

type Key = keyof typeof messages.en;
/** The SDK's verdict, and notVault: checks that agree, for a contract that is not a vault of this deployment. */
type Verdict = Decision['verdict'] | 'notVault';
type Field = Decision['inputs']['fields'][number];

const VERDICT: Record<Verdict, { box: string; disc: string; Icon: LucideIcon; title: Key; caption: Key }> = {
  confirmed: {
    box: 'border-alive/45 bg-alive/8',
    disc: 'bg-alive text-bg',
    Icon: Check,
    title: 'confirmedTitle',
    caption: 'captionOk',
  },
  partial: {
    box: 'border-grace/45 bg-grace/8',
    disc: 'bg-grace text-bg',
    Icon: Minus,
    title: 'partialTitle',
    caption: 'captionPartial',
  },
  mismatch: {
    box: 'border-danger/45 bg-danger/8',
    disc: 'bg-danger text-on-danger',
    Icon: X,
    title: 'mismatchTitle',
    caption: 'captionMismatch',
  },
  notVault: {
    box: 'border-danger/45 bg-danger/8',
    disc: 'bg-danger text-on-danger',
    Icon: X,
    title: 'notVaultTitle',
    caption: 'captionNotVault',
  },
};

/** A vault of this deployment's factory that asks its policy: only then is it called a vault, or linked as one. */
const isDeploymentVault = (d: Decision) => d.registered !== false && d.matchesDeployment;

const FIELD_KEY = {
  idle: 'fIdle',
  threshold: 'fThreshold',
  inhVotes: 'fInhVotes',
  recVotes: 'fRecVotes',
  k: 'fK',
  alive: 'fAlive',
  windowDone: 'fWindowDone',
} as const satisfies Record<Field['name'], Key>;

const STATUS = {
  ok: { key: 'ok', chip: 'bg-alive/15 text-ink', Icon: Check },
  mismatch: { key: 'mismatch', chip: 'bg-danger/15 text-ink', Icon: X },
  skipped: { key: 'skipped', chip: 'bg-surface-2 text-ink-muted', Icon: Minus },
} as const satisfies Record<DecisionCheck['status'], { key: Key; chip: string; Icon: LucideIcon }>;

const WORDS = [
  ['checkIn', 'checkInDef'],
  ['alarm', 'alarmDef'],
  ['guardian', 'guardianDef'],
] as const;

const LINK = 'underline decoration-line-strong decoration-1 underline-offset-4 hover:decoration-thread';

const ones = (n: number) => n.toString(2).replaceAll('0', '').length;

type T = (key: Key, params?: Record<string, string | number | bigint>) => string;

/** The value of an input in the reader's words: a count of guardians for the vote masks, yes or no for a flag. */
function fieldValue(f: Field, t: T): string {
  if (typeof f.value === 'boolean') return t(f.value ? 'yes' : 'no');
  return String(f.name === 'inhVotes' || f.name === 'recVotes' ? ones(f.value) : f.value);
}

function StatusChip({ status }: { status: DecisionCheck['status'] }) {
  const t = useT(messages);
  const s = STATUS[status];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium text-caption',
        s.chip,
      )}
    >
      <s.Icon aria-hidden="true" size={12} strokeWidth={2.5} />
      {t(s.key)}
    </span>
  );
}

function Tile({
  id,
  label,
  check,
  children,
}: {
  id: string;
  label: string;
  check: DecisionCheck;
  children: ReactNode;
}) {
  return (
    <li
      data-testid={`xray-source-${id}`}
      data-status={check.status}
      className={cn(
        'flex flex-col gap-3 rounded-2xl border bg-surface-1 p-4',
        check.status === 'mismatch' ? 'border-danger/45' : 'border-line',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="voice-ledger text-ink text-small">{label}</span>
        <StatusChip status={check.status} />
      </div>
      <p className="text-ink-muted text-small">{children}</p>
    </li>
  );
}

/**
 * The sources, each with what it was asked and whether it agrees, and this device's own run of the on-chain netlist.
 * The sentence that names who confirmed shows only for a confirmed decision.
 */
function Sources({ trace, d, confirmed }: { trace: DecisionTrace; d: Decision; confirmed: boolean }) {
  const t = useT(messages);
  const { lang } = useLang();
  const label = (s: { label: string }[]) => s.map((x) => x.label).join(', ') || '?';
  // "OKX", "OKX and dRPC", "OKX, dRPC and …": the operators the eth_call was asked of, by name.
  const names = trace.sources.ethCall.map((x) => x.label);
  const operators =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('and')} ${names[names.length - 1]}` : (names[0] ?? '?');
  const before = formatCount(trace.blockNumber - 1n, lang);
  const block = formatCount(trace.blockNumber, lang);
  const n = trace.sources.ethCall.length;
  const { state, ethCall, receipt, recompute } = d.checks;
  const fieldWord = (f: string) =>
    f.startsWith('inputs.')
      ? t('diffInputs')
      : f === 'next'
        ? t('diffNext')
        : f === 'out'
          ? t('diffOut')
          : f === 'state'
            ? t('diffState')
            : f === 'event'
              ? t('diffEvent')
              : f === 'operators'
                ? t('diffOperators')
                : t('diffCall');
  const fields = (c: DecisionCheck) => {
    const words = [...new Set(c.differs.map(fieldWord))];
    return words.length > 1
      ? `${words.slice(0, -1).join(', ')} ${t('and')} ${words[words.length - 1]}`
      : (words[0] ?? '?');
  };
  const earlierInTx = trace.decisions.some((x) => x.index < d.index && x.vault === d.vault);
  const stateText =
    state.status === 'ok'
      ? t('stateOk', { before, block, n: 23 })
      : state.status === 'mismatch'
        ? t('stateMismatch', { before, fields: fields(state) })
        : state.error
          ? t('unavailable', { code: state.error })
          : d.touchedBefore
            ? t(earlierInTx ? 'stateTouchedTx' : 'stateTouched', { block })
            : t('stateNoAction');
  const callText =
    ethCall.status === 'ok'
      ? t('callOk', { before, operators })
      : ethCall.status === 'mismatch'
        ? ethCall.differs.includes('operators')
          ? t('callOperators')
          : t('callMismatch', { before, fields: fields(ethCall) })
        : t('unavailable', { code: ethCall.error ?? 'UNKNOWN' });
  // The receipt is read from the read RPC, not from the trace's node: the text names where it came from.
  const traceText =
    receipt.status === 'ok'
      ? t('traceOk', { source: label(receipt.sources) })
      : receipt.status === 'mismatch'
        ? t('traceMismatch', { source: label(receipt.sources) })
        : receipt.error
          ? t('unavailable', { code: receipt.error })
          : t('traceSkipped');
  const recomputeText =
    recompute.status === 'ok'
      ? t('recomputeOk')
      : recompute.status === 'mismatch'
        ? t('recomputeMismatch', { fields: fields(recompute) })
        : t('unavailable', { code: recompute.error ?? 'UNKNOWN' });
  const lead = confirmed
    ? t('sourcesLead', { trace: label(trace.sources.trace), state: label(trace.sources.state) })
    : t('sourcesLeadOther', { trace: label(trace.sources.trace) });
  return (
    <section aria-labelledby="xray-sources-title" className="flex flex-col gap-4">
      <h2 id="xray-sources-title" className="font-display text-ink text-title">
        {t('sourcesTitle')}
      </h2>
      <p data-testid="xray-sources-lead" className="text-body text-ink">
        {lead}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        <Tile id="trace" label={t('tileTrace', { label: label(trace.sources.trace) })} check={receipt}>
          {traceText}
        </Tile>
        <Tile id="state" label={t('tileState', { label: label(trace.sources.state) })} check={state}>
          {stateText}
        </Tile>
        <Tile id="call" label={n === 1 ? t('tileCallOne') : t('tileCallMany', { n })} check={ethCall}>
          {callText}
        </Tile>
        <Tile id="recompute" label={t('tileRecompute')} check={recompute}>
          {recomputeText}
        </Tile>
      </ul>
    </section>
  );
}

type Highlight = { kind: 'input' | 'state'; from: number; to: number } | null;

/** The state and the 23 input bits, in plain words; pointing at a row rings its pins on the drawing. */
function BitTable({ d, onPoint }: { d: Decision; onPoint(h: Highlight): void }) {
  const t = useT(messages);
  const g = useT(glossary);
  const row = 'border-line border-t';
  const cell = 'py-2.5 pr-3 align-top';
  const stateBits = d.state.code.toString(2).padStart(3, '0');
  return (
    <section aria-labelledby="xray-bits-title" className="flex flex-col gap-3">
      <h2 id="xray-bits-title" className="font-display text-ink text-title">
        {t('bitsTitle')}
      </h2>
      <p className="text-ink-muted text-small">{t('bitsHelp', { n: d.inputs.bits.length })}</p>
      <table data-testid="xray-bits" className="w-full border-collapse text-left text-small">
        <thead>
          <tr className="text-caption text-ink-muted">
            <th scope="col" className="pr-3 pb-2 font-medium">
              {t('colInput')}
            </th>
            <th scope="col" className="pr-3 pb-2 font-medium">
              {t('colValue')}
            </th>
            <th scope="col" className="pb-2 text-right font-medium">
              {t('colBits')}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            data-testid="xray-bit-state"
            className={row}
            onPointerEnter={() => onPoint({ kind: 'state', from: 0, to: 2 })}
            onPointerLeave={() => onPoint(null)}
          >
            <th scope="row" className={cn(cell, 'font-normal text-ink')}>
              {t('diffState')}
            </th>
            <td className={cell}>{d.state.name ? <StateBadge state={d.state.name} size="sm" /> : d.state.code}</td>
            <td className={cn(cell, 'voice-ledger pr-0 text-right text-ink')}>{stateBits}</td>
          </tr>
          {d.inputs.fields.map((f) => (
            <tr
              key={f.name}
              data-testid={`xray-bit-${f.name}`}
              data-value={String(f.value)}
              className={row}
              onPointerEnter={() => onPoint({ kind: 'input', from: f.from, to: f.to })}
              onPointerLeave={() => onPoint(null)}
            >
              <th scope="row" className={cn(cell, 'font-normal text-ink')}>
                {t(FIELD_KEY[f.name])}
              </th>
              <td className={cn(cell, 'voice-ledger text-ink')}>{fieldValue(f, t)}</td>
              <td className={cn(cell, 'voice-ledger pr-0 text-right text-ink-muted')}>{f.binary}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="group rounded-2xl border border-line">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-ink text-small [&::-webkit-details-marker]:hidden">
          {t('words')}
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-ink-muted group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
          />
        </summary>
        <dl className="flex flex-col gap-3 px-4 pb-4 text-small">
          {WORDS.map(([term, def]) => (
            <div key={term}>
              <dt className="text-ink">{g(term)}</dt>
              <dd className="text-ink-muted">{g(def)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}

function OutputLine({ out }: { out: number }) {
  const t = useT(messages);
  const key: Key = out & 4 ? 'outRelease' : out & 1 ? 'outAlarm' : out & 2 ? 'outCancel' : 'outNone';
  return <span>{t(key)}</span>;
}

/** The page's own run of the same step, drawn; `agrees`: it gives the traced next state and outputs. */
function Figure({ values, agrees, highlight }: { values: WireValues; agrees: boolean; highlight: Highlight }) {
  const t = useT(messages);
  const [play, setPlay] = useState(0);
  return (
    <section
      aria-labelledby="xray-figure-title"
      data-testid="xray-drawing"
      data-agrees={String(agrees)}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-1 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="xray-figure-title" className="font-display text-ink text-title">
          {t('figureTitle')}
        </h2>
        <button
          type="button"
          data-testid="xray-replay"
          onClick={() => setPlay((n) => n + 1)}
          className={buttonClass({ variant: 'ghost', size: 'sm', className: 'shrink-0 motion-reduce:hidden' })}
        >
          <RotateCcw aria-hidden="true" size={14} strokeWidth={1.75} />
          {t('replay')}
        </button>
      </div>
      <NetlistXray key={play} values={values} highlight={highlight} className="h-64 sm:h-auto sm:aspect-[1200/520]" />
      <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-muted">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-thread" />
          {t('legendOn')}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-px w-4 bg-line-strong" />
          {t('legendOff')}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-release" />
          {t('legendPin')}
        </li>
      </ul>
      <p className="text-ink-muted text-small">
        {t('figureHelp', { nands: NANDS, latches: LATCHES, depths: DEPTHS })} <OutputLine out={values.out} />
      </p>
      {agrees ? null : (
        <p data-testid="xray-drawing-differs" role="alert" className="text-danger text-small">
          {t('drawingDiffers')}
        </p>
      )}
    </section>
  );
}

function Verdict({ trace, d, verdict }: { trace: DecisionTrace; d: Decision; verdict: Verdict }) {
  const t = useT(messages);
  const { lang } = useLang();
  const v = VERDICT[verdict];
  const notes: { key: string; text: string; danger?: boolean }[] = [];
  if (!d.applied) notes.push({ key: 'applied', text: t(d.call.function === 'status' ? 'fromStatus' : 'reverted') });
  if (d.registered === false) notes.push({ key: 'vault', text: t('notVault'), danger: true });
  if (d.registered === null) notes.push({ key: 'vault', text: t('vaultUnknown') });
  if (!d.matchesDeployment) notes.push({ key: 'policy', text: t('otherPolicy', { id: String(d.policyId) }) });
  return (
    <div
      data-testid="xray-verdict"
      data-verdict={verdict}
      role={verdict === 'mismatch' || verdict === 'notVault' ? 'alert' : undefined}
      className={cn('flex flex-col items-start gap-4 rounded-2xl border p-5 sm:flex-row sm:gap-5 sm:p-6', v.box)}
    >
      <span
        aria-hidden="true"
        className={cn('grid size-10 shrink-0 place-items-center rounded-full sm:size-12', v.disc)}
      >
        <v.Icon size={24} strokeWidth={2.25} className="size-5 sm:size-6" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="font-display text-h2 text-ink [text-wrap:balance]">{t(v.title)}</p>
        <p data-testid="xray-decided" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-muted text-small">
          <span>{t('decided')}</span>
          {/* On the page's surface: the state colours are tuned for it, not for the verdict's tint (axe, both themes). */}
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-surface-1 p-1">
            {d.state.name ? <StateBadge state={d.state.name} size="sm" /> : null}
            <span className="inline-flex items-center gap-2">
              <ArrowRight aria-hidden="true" size={14} strokeWidth={1.5} />
              <VisuallyHidden>{t('to')}</VisuallyHidden>
              {d.next.name ? <StateBadge state={d.next.name} size="sm" /> : null}
            </span>
          </span>
        </p>
        <p data-testid="xray-caption" className="text-body text-ink">
          {t(v.caption, { block: formatCount(trace.blockNumber, lang), gas: formatCount(d.gas, lang) })}
        </p>
        {notes.map((n) => (
          <p
            key={n.key}
            data-testid={`xray-note-${n.key}`}
            className={cn('text-small', n.danger ? 'text-danger' : 'text-ink')}
          >
            {n.text}
          </p>
        ))}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-muted">
          <span className="voice-ledger">{t('block', { block: formatCount(trace.blockNumber, lang) })}</span>
          <time dateTime={isoDate(trace.blockTimestamp)}>{chainDate(trace.blockTimestamp, lang, true)}</time>
        </p>
      </div>
    </div>
  );
}

function Details({ trace, d }: { trace: DecisionTrace; d: Decision }) {
  const t = useT(messages);
  const { lang } = useLang();
  const rows: [Key, ReactNode][] = [
    ['dTx', trace.tx],
    ['dCpu', <Address key="cpu" address={d.cpu} size="sm" avatar={false} />],
    ['dPolicy', String(d.policyId)],
    ['dCall', d.call.function ? `${d.call.function}()` : d.call.selector],
    ['dCaller', <Address key="caller" address={d.caller} size="sm" avatar={false} />],
    ['dInputs', d.inputs.hex],
    ['dGas', formatCount(d.gas, lang)],
    ['dIndex', formatCount(trace.transactionIndex, lang)],
  ];
  return (
    <details data-testid="xray-details" className="group rounded-2xl border border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl p-5 text-body text-ink sm:px-6 [&::-webkit-details-marker]:hidden">
        {t('details')}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-ink-muted group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
        />
      </summary>
      <dl className="flex flex-col divide-y divide-line px-5 pb-3 sm:px-6">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="text-ink-muted text-small">{t(k)}</dt>
            <dd className="voice-ledger min-w-0 break-all text-ink text-small">{v}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/**
 * The Decision X-ray (WOW Pick 2): for each step() the vault asked the processor in one transaction, the verdict of
 * the four checks, the circuit lit with exactly the bits the processor received, those bits in plain words, and
 * where each answer came from. It explains the change of state; the payout split is the vault contract's code.
 */
export function XrayReport({ trace, site }: { trace: DecisionTrace; site: VerifySite }) {
  const t = useT(messages);
  const [pick, setPick] = useState(0);
  const [highlight, setHighlight] = useState<Highlight>(null);
  const d = trace.decisions[Math.min(pick, trace.decisions.length - 1)];
  const values = useMemo(() => (d ? wireValues(PROGRAM, d.state.code, d.inputs.word) : null), [d]);
  if (!d || !values) {
    return (
      <div
        data-testid="xray-empty"
        className="flex flex-col items-center gap-3 rounded-3xl border border-line border-dashed px-6 py-12 text-center"
      >
        <h2 className="font-display text-ink text-title">{t('emptyTitle')}</h2>
        <p className="max-w-prose text-ink-muted text-small">{t('emptyBody')}</p>
      </div>
    );
  }
  const drawn = d.matchesDeployment;
  const agrees = values.next === d.next.code && values.out === d.out.code;
  const vault = isDeploymentVault(d);
  // A differing drawing is a mismatch; agreeing checks never make a contract that is not a vault of this deployment one.
  const verdict: Verdict = (drawn && !agrees) || d.verdict === 'mismatch' ? 'mismatch' : vault ? d.verdict : 'notVault';
  const explorer = site.explorer;
  return (
    <>
      {trace.decisions.length > 1 ? (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">{t('pickLabel')}</legend>
          {trace.decisions.map((x) => (
            <button
              key={x.index}
              type="button"
              aria-pressed={x.index === d.index}
              data-testid={`xray-pick-${x.index}`}
              onClick={() => setPick(x.index)}
              className={buttonClass({
                variant: x.index === d.index ? 'primary' : 'secondary',
                size: 'sm',
              })}
            >
              {t('pick', { n: x.index + 1 })}
            </button>
          ))}
        </fieldset>
      ) : null}
      <Address address={d.vault} explorer={explorer} className="self-start" />
      <Verdict trace={trace} d={d} verdict={verdict} />
      {drawn ? <Figure key={d.index} values={values} agrees={agrees} highlight={highlight} /> : null}
      <BitTable d={d} onPoint={setHighlight} />
      <Sources trace={trace} d={d} confirmed={verdict === 'confirmed'} />
      {vault ? (
        <p data-testid="xray-limits" className="max-w-[62ch] text-ink-muted text-small">
          {t('limits')}{' '}
          {/* A plain link: the same page with another fragment, which hashchange tells useLocationHash. */}
          <a href={verifyHref(d.vault)} data-testid="xray-verify-vault" className={cn('text-ink', LINK)}>
            {t('verifyVault')}
          </a>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {/* Never "Open the vault" for a contract that is not one: the link would lend it the site's trust. */}
        {vault ? (
          <NavLink href={vaultHref(d.vault)} prefetch={false} className={buttonClass({ variant: 'secondary' })}>
            {t('openVault')}
          </NavLink>
        ) : null}
        {explorer ? (
          <ExternalLink href={explorerTx(explorer, trace.tx)}>
            {t('viewTx', { name: explorerName(explorer) })}
          </ExternalLink>
        ) : null}
      </div>
      <Details trace={trace} d={d} />
    </>
  );
}
