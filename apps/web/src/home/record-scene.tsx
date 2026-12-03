import type { StateName } from '@atropyle/sdk';
import type { CSSProperties, ReactNode } from 'react';
import { XLAYER_EXPLORER } from '@/config/env';
import { ByLang, Say } from '@/i18n/say';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/count';
import { formatDay } from '@/lib/format';
import { explorerTx } from '@/lib/links';
import { messages as labels, THREAD_STATE_KEY } from '@/messages/labels.messages';
import { messages as rec } from '@/messages/record.messages';
import { vaultHref, verifyHref } from '@/routes';
import { StateGlyph } from '@/thread/glyphs';
import { BADGE_COLOR, STATE_GLYPH } from '@/thread/state';
import { Thread } from '@/thread/thread';
import { ExternalLink } from '@/ui/external-link';
import { DOOR } from './look';
import { amountIn, type BeatKey, type Money, PLAY_SECONDS, type RecordBeat, type RecordView, utcClock } from './record';
import { Scene, Stamp } from './scene';
import type { WitnessStep } from './witness';

// The record scene (spec §18.4.3 T7b, WOW plan Pick 1): the life of one real vault, from src/content/witness.json.
// Server components only, with no state and no effect: the words are in the HTML in both languages (Say), the Thread
// and ExternalLink are client components the home page loads already, and the replay is CSS (home.css `.rec-*`): the
// first load of / gains no byte of JavaScript. The final frame is the static HTML; the replay runs only when the
// section is the page's :target (the hero's link, the scene's own), never with a reduced-motion preference.

/** The state each knot leads to: its colour and the glyph of its number. */
const KNOT_STATE: Record<BeatKey, StateName> = { owner: 'active', alarm: 'grace', paid: 'releasedInherit' };

/** Text read from the chain: cleaned (record.ts, untrusted()), a text node only, inside [data-untrusted]. */
function Untrusted({ value }: { value: string }) {
  return (
    <bdi data-untrusted="" translate="no" className="voice-ledger">
      {value}
    </bdi>
  );
}

/** A vault state in words, glyph and colour, as StateBadge draws it, without its motion: a server component. */
function Badge({ state }: { state: StateName }) {
  return (
    <span
      data-state={state}
      className={cn(
        'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 font-medium text-caption',
        BADGE_COLOR[state],
      )}
    >
      <StateGlyph name={STATE_GLYPH[state]} size={14} />
      <Say m={labels} k={THREAD_STATE_KEY[state]} />
    </span>
  );
}

const STATES = new Set<string>(['active', 'grace', 'recovery', 'releasedInherit', 'releasedRecover']);
const stateOf = (v: string | undefined): StateName | null => (v && STATES.has(v) ? (v as StateName) : null);

/**
 * An amount in the reader's way, and the token's symbol from the chain. `gloss`: the scene's first amount, which says
 * what a digital dollar's symbol means (Money.dollar, decided by the token's address).
 */
function Amount({ money, gloss = false }: { money: Money; gloss?: boolean }) {
  const { amount, decimals, symbol } = money;
  return (
    <>
      <span className="whitespace-nowrap">
        <ByLang text={(lang) => amountIn(amount, decimals, lang)} /> <Untrusted value={symbol} />
      </span>
      {gloss && money.dollar ? (
        <>
          {' '}
          <Say m={rec} k="dollar" />
        </>
      ) : null}
    </>
  );
}

/** `0x2b1b…2628`: the role comes first in words, the address after it, in full on OKLink through each receipt. */
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

const TX_KEY: Record<WitnessStep['kind'], 'txCreate' | 'txApprove' | 'txAlarm' | 'txPaid' | null> = {
  created: 'txCreate',
  approved: 'txApprove',
  alarm: 'txAlarm',
  released: 'txPaid',
  delivered: 'txPaid',
  checkedIn: null,
  cancelled: null,
  confirmed: null,
  other: null,
};

/** One transaction of a beat: what it was, and its hash in full, linked to OKLink. */
function Tx({ step }: { step: WitnessStep }) {
  const key = TX_KEY[step.kind];
  return (
    <li className="flex flex-col gap-0.5">
      {key ? (
        <span className="rec-cap">
          <Say m={rec} k={key} />
        </span>
      ) : null}
      <ExternalLink href={explorerTx(XLAYER_EXPLORER, step.tx)} variant="flow" className="text-caption">
        <span translate="no" className="rec-id">
          {step.tx}
        </span>
      </ExternalLink>
    </li>
  );
}

const WHO = { owner: 'owner', guardian: 'anyone', keeper: 'keeper', anyone: 'anyone' } as const;

function Body({ beat, view }: { beat: RecordBeat; view: RecordView }) {
  if (beat.key === 'owner') {
    // What the owner approved, from its own Approval: never the payment, which may be a share of it.
    return view.approval ? (
      <>
        <Say m={rec} k="ownerBefore" /> <Amount money={view.approval} gloss />
        <Say m={rec} k="ownerAfter" />
      </>
    ) : (
      <>
        <Say m={rec} k="ownerMade" />
        <Say m={rec} k="ownerAfter" />
      </>
    );
  }
  if (beat.key === 'alarm') return <Say m={rec} k="alarmBody" />;
  const { team, txCount } = view.heir;
  return <Say m={rec} k={team ? 'paidPlain' : txCount === '0' ? 'paidNew' : 'paidOutside'} />;
}

function Title({ beat, view }: { beat: RecordBeat; view: RecordView }) {
  if (beat.key === 'owner') return <Say m={rec} k="ownerTitle" />;
  // Who raised it, as the chain says: the "Sent by" line under the title names the same wallet.
  if (beat.key === 'alarm')
    return <Say m={rec} k={beat.at.senderRole === 'keeper' ? 'alarmTitle' : 'alarmTitleAnyone'} />;
  return (
    <>
      {/* The gloss goes with the scene's first amount: here only when the owner's beat states none. */}
      <Amount money={view.payment} gloss={!view.approval} /> <Say m={rec} k="paidTitle" />
    </>
  );
}

/** A beat as a receipt (tx/receipt.tsx): its number and knot, when, what happened, what the circuit decided, its proof. */
function Beat({ beat, view, n }: { beat: RecordBeat; view: RecordView; n: number }) {
  const knot = view.knots[n - 1];
  const state = KNOT_STATE[beat.key];
  const from = stateOf(beat.at.fields.from);
  const to = stateOf(beat.at.fields.to);
  const sent = beat.at.senderRole;
  return (
    <li
      data-testid={`record-beat-${beat.key}`}
      data-block={beat.at.block}
      className="rec-beat"
      style={{ '--f': knot.f } as CSSProperties}
    >
      <p className="flex items-center gap-2.5">
        <KnotMark n={n} state={state} />
        <span className="rec-cap voice-ledger">
          <Say
            m={rec}
            k="stepAt"
            params={(lang) => ({ time: utcClock(BigInt(beat.at.at)), block: formatCount(BigInt(beat.at.block), lang) })}
          />
        </span>
      </p>
      <h3 className="text-balance font-display text-ink text-title">
        <Title beat={beat} view={view} />
      </h3>
      <p className="text-pretty text-ink-muted text-small">
        <Body beat={beat} view={view} />
      </p>
      {from && to ? (
        <p className="rec-cap flex flex-wrap items-center gap-x-2 gap-y-1">
          <Say m={rec} k="decided" />
          <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <Badge state={from} />
            {/* As the receipt: where two badges do not fit, the second line starts with the arrow. */}
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="story-arrow ml-0" />
              <Badge state={to} />
            </span>
          </span>
        </p>
      ) : null}
      <p className="rec-cap">
        <Say m={rec} k="sentBy" params={(lang) => ({ who: rec[lang][WHO[sent]] })} />{' '}
        <span translate="no" className="rec-id text-ink">
          {short(beat.at.sender)}
        </span>
      </p>
      {beat.key === 'paid' ? (
        <p data-testid="record-heir" className="rec-cap">
          <Say m={rec} k="paidTo" />{' '}
          <span translate="no" className="rec-id text-ink">
            {short(view.heir.address)}
          </span>
        </p>
      ) : null}
      <ul className="mt-auto flex flex-col gap-2 border-line border-t pt-3">
        {beat.steps.map((s) => (
          <Tx key={s.tx} step={s} />
        ))}
      </ul>
    </li>
  );
}

/**
 * A numbered knot: a ring of its state's colour that is tied, filled and numbered, as the replay reaches it (home.css
 * `.rec-tie`). Before that it is an empty ring: the number shows only once the knot is tied.
 */
function KnotMark({
  n,
  state,
  className,
  style,
}: {
  n: number;
  state: StateName;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span aria-hidden="true" data-s={state} className={cn('rec-knot', className)} style={style}>
      <span className="rec-tie">{n}</span>
    </span>
  );
}

/**
 * The block and the chain clock. The number in the HTML is the final frame, for every reader; while the record plays,
 * home.css counts over it from the creation's value (`--v0`) to the payment's (`--v1`), a CSS counter of a registered
 * integer, so the count is a pseudo-element no screen reader announces frame by frame.
 */
function Readout({ view }: { view: RecordView }) {
  const vars = (v0: number | bigint, v1: number | bigint) =>
    ({ '--v0': String(v0), '--v1': String(v1) }) as CSSProperties;
  const counts = view.b1 < 1_000_000_000n && view.b0 >= 1_000_000n;
  return (
    // The time first, which every reader understands; the block number after it, for those who check.
    <dl className="flex flex-wrap gap-x-10 gap-y-3">
      <div className="flex flex-col gap-1">
        <dt className="rec-cap">
          <Say m={rec} k="clock" />
        </dt>
        <dd
          data-testid="record-clock"
          className="rec-num"
          {...(view.clock && { 'data-count': 'clock', style: vars(view.clock.s0, view.clock.s1) })}
        >
          {utcClock(view.t1)}
        </dd>
      </div>
      <div className="flex flex-col gap-1">
        <dt className="rec-cap">
          <Say m={rec} k="block" />
        </dt>
        <dd
          data-testid="record-block"
          className="rec-num"
          {...(counts && { 'data-count': 'block', style: vars(view.b0, view.b1) })}
        >
          <ByLang text={(lang) => formatCount(view.b1, lang)} />
        </dd>
      </div>
    </dl>
  );
}

/**
 * The vault's own thread (threadSignature), through its gate to its heirs, on the time axis from the creation to the
 * payment, with the three knots laid over it where waveY puts them. While the record plays a cover the colour of the
 * panel slides off it (transform only), reaching the gate when the clock reaches the payment.
 */
function RecordThread({ view }: { view: RecordView }) {
  return (
    <div
      data-testid="record-thread"
      className="relative overflow-clip"
      style={{ '--gate': `${view.gateLeft}%` } as CSSProperties}
    >
      <Thread
        state="releasedInherit"
        signature={view.vault}
        branches={view.branches}
        axis={view.axis}
        className="aspect-[5/2] w-full sm:aspect-[8/1]"
      />
      <span aria-hidden="true" className="rec-cover" />
      <span aria-hidden="true" className="absolute inset-0">
        {view.knots.map((k, i) => (
          <KnotMark
            key={k.key}
            n={i + 1}
            state={KNOT_STATE[k.key]}
            className="rec-on-thread"
            style={{ left: `${k.left}%`, top: `${k.top}%`, '--f': k.f } as CSSProperties}
          />
        ))}
      </span>
    </div>
  );
}

/** The scene, or nothing: recordView already said whether this witness tells its story truthfully on this build. */
export function RecordScene({ view }: { view: RecordView }) {
  const min = Math.floor(view.span / 60);
  const sec = view.span % 60;
  return (
    <Scene
      id="record"
      stamp={
        <Stamp glyph="drill">
          <Say
            m={rec}
            k={view.drill ? 'stampDrill' : 'stamp'}
            params={(lang) => ({ day: formatDay(view.day, lang) })}
          />
        </Stamp>
      }
      title={<Say m={rec} k="title" />}
      // A Drill says so before its minutes are read: a vault that is no Drill counts its silence in days at least.
      lead={<Say m={rec} k={view.drill ? 'leadDrill' : 'lead'} params={() => ({ min, sec })} />}
      attrs={{ 'data-testid': 'home-record', 'data-vault': view.vault }}
    >
      <figure
        className="rec flex min-w-0 flex-col gap-6 rounded-3xl border border-line bg-surface-1 p-4 sm:p-6"
        style={{ '--rec-play': `${PLAY_SECONDS}s` } as CSSProperties}
      >
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <Readout view={view} />
          {/* Shown only where the replay can run (home.css `.rec-playbar`): with motion welcome, in an engine that
              counts. While it plays, the link that starts it goes. */}
          <p className="rec-playbar flex-wrap items-baseline gap-x-3 gap-y-1 text-small">
            <a href="#record" data-testid="record-play" className={cn(DOOR, 'rec-play')}>
              <Say m={rec} k="play" />
            </a>
            <span className="rec-cap voice-ledger">
              <Say m={rec} k="shown" params={() => ({ span: view.span, play: PLAY_SECONDS })} />
            </span>
          </p>
        </div>
        <RecordThread view={view} />
        <ol className="grid gap-4 md:grid-cols-3">
          {view.beats.map((b, i) => (
            <Beat key={b.key} beat={b} view={view} n={i + 1} />
          ))}
        </ol>
        <figcaption className="flex flex-col gap-4 border-line border-t pt-6 sm:flex-row sm:items-end sm:justify-between">
          <p data-testid="record-none" className="rec-none voice-proclaim text-balance text-h2 text-ink">
            <Say m={rec} k="none" />
          </p>
          <span className="flex flex-wrap gap-x-6 gap-y-2 text-small">
            <a href={vaultHref(view.vault)} className={DOOR}>
              <Say m={rec} k="open" />
            </a>
            <a href={verifyHref(view.vault)} className={DOOR}>
              <Say m={rec} k="verify" />
            </a>
          </span>
        </figcaption>
      </figure>
    </Scene>
  );
}

/** The hero's way to the scene (hero.tsx `record`), for a reader with no wallet: rendered only with the scene. */
export function RecordLink(): ReactNode {
  return (
    <a href="#record" data-testid="hero-record" className={cn(DOOR, 'self-start text-small')}>
      <Say m={rec} k="link" />
      <span aria-hidden="true" className="story-arrow" />
    </a>
  );
}
