import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { C, mix } from '../colors';
import { MONO, SANS, SERIF } from '../fonts';
import { progress } from '../loom/timeline';
import {
  blockAt,
  chainSeconds,
  clockAt,
  HEIR_TX_COUNT,
  KNOTS,
  type Knot,
  LAST_LINE,
  OWNER,
  PAYMENT,
  PULSE,
  RUN,
  SPAN,
  START,
  short,
  TYPE,
  typedHash,
  VAULT,
} from './chain-timeline';

const X0 = 200;
const X1 = 1720;
const Y = 480;
const PAY_Y = 730;
const fmt = (n: number) => n.toLocaleString('en-US');
const xOf = (k: Knot) => X0 + ((X1 - X0) * (k.at - START)) / SPAN;
const TEXT: Record<Knot['kind'], { title: string; who: string }> = {
  created: { title: 'The owner signs, then goes silent.', who: 'owner' },
  alarm: { title: 'Keeper poke: the alarm sounds.', who: 'keeper' },
  released: { title: 'Released to the heir.', who: 'keeper' },
};

/** A heartbeat on the thread, centred on x: flat, a small dip, a tall spike, a dip, flat. */
function beat(x: number, h: number): string {
  return `M${x - 70} ${Y}H${x - 26}l8 ${h * 0.18}l10 ${-h}l12 ${h * 1.35}l9 ${-h * 0.53}H${x + 70}`;
}

export function Chain() {
  const frame = useCurrentFrame();
  const fade = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });
  const head = X0 + (X1 - X0) * (chainSeconds(frame) / SPAN);
  const pulse = Easing.inOut(Easing.cubic)(progress(frame, PULSE));
  const typed = typedHash(frame);
  const last = progress(frame, LAST_LINE);
  const alarmX = xOf(KNOTS[1]);
  const beatK = progress(frame, [
    RUN[0] + (RUN[1] - RUN[0]) * ((KNOTS[1].at - START) / SPAN) - 1,
    RUN[0] + (RUN[1] - RUN[0]) * ((KNOTS[1].at - START) / SPAN) + 16,
  ]);
  const beatH = Math.sin(Math.PI * beatK) * 70;

  return (
    <AbsoluteFill style={{ background: C.paper, opacity: fade }}>
      <div
        style={{
          position: 'absolute',
          left: X0,
          top: 84,
          fontFamily: MONO,
          fontSize: 24,
          letterSpacing: 2,
          color: C.muted,
        }}
      >
        WHAT THE CHAIN RECORDED
      </div>
      <div style={{ position: 'absolute', left: X0, top: 124, fontFamily: SANS, fontSize: 30, color: C.ink }}>
        Drill A · X Layer mainnet · 29 Nov 2026 · vault {short(VAULT)}
      </div>
      <div
        style={{
          position: 'absolute',
          right: 1920 - X1,
          top: 76,
          textAlign: 'right',
          fontFamily: MONO,
          fontVariantNumeric: 'tabular-nums',
          color: C.ink,
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: 2, color: C.muted }}>BLOCK</div>
        <div style={{ fontSize: 54, fontWeight: 500 }}>{fmt(blockAt(frame))}</div>
        <div style={{ fontSize: 30, color: C.thread, marginTop: 4 }}>{clockAt(frame)} UTC</div>
        <div style={{ fontSize: 20, color: C.muted, marginTop: 6 }}>
          {SPAN} s, shown in {Math.round((RUN[1] - RUN[0]) / 30)}
        </div>
      </div>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <title>The thread of Drill A</title>
        <line x1={X0} x2={X1} y1={Y} y2={Y} stroke={C.line} strokeWidth={3} strokeLinecap="round" />
        {/* The thread to the current block; at the poke it beats once. */}
        <line
          x1={X0}
          x2={Math.min(head, alarmX - 70)}
          y1={Y}
          y2={Y}
          stroke={C.thread}
          strokeWidth={5}
          strokeLinecap="round"
        />
        {head > alarmX - 70 ? (
          <path
            d={beat(alarmX, beatH)}
            fill="none"
            stroke={C.thread}
            strokeWidth={5}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(0, head - (alarmX - 70)) * 1.6} 4000`}
          />
        ) : null}
        {head > alarmX + 70 ? (
          <line x1={alarmX + 70} x2={head} y1={Y} y2={Y} stroke={C.thread} strokeWidth={5} strokeLinecap="round" />
        ) : null}
        {frame >= RUN[0] && frame < RUN[1] + 4 ? (
          <circle cx={head} cy={Y} r={11} fill={C.thread} opacity={0.35} />
        ) : null}
        {KNOTS.map((k) => {
          const x = xOf(k);
          const on = head >= x - 0.5 && frame >= RUN[0];
          const ring = on
            ? progress(frame, [
                RUN[0] + (RUN[1] - RUN[0]) * ((k.at - START) / SPAN),
                RUN[0] + (RUN[1] - RUN[0]) * ((k.at - START) / SPAN) + 20,
              ])
            : 0;
          const color = k.kind === 'released' ? C.release : k.kind === 'alarm' ? C.grace : C.thread;
          return (
            <g key={k.kind}>
              {ring > 0 && ring < 1 ? (
                <circle
                  cx={x}
                  cy={Y}
                  r={14 + 50 * ring}
                  fill="none"
                  stroke={color}
                  strokeWidth={3}
                  opacity={1 - ring}
                />
              ) : null}
              <circle
                cx={x}
                cy={Y}
                r={on ? 14 : 9}
                fill={on ? color : C.paper}
                stroke={on ? color : C.lineStrong}
                strokeWidth={3}
              />
            </g>
          );
        })}
        {/* The payment: owner → heir. */}
        {frame >= PULSE[0] - 6 ? (
          <g opacity={interpolate(frame, [PULSE[0] - 6, PULSE[0]], [0, 1], { extrapolateRight: 'clamp' })}>
            <line
              x1={X0}
              x2={X1}
              y1={PAY_Y}
              y2={PAY_Y}
              stroke={C.line}
              strokeWidth={2}
              strokeDasharray="2 10"
              strokeLinecap="round"
            />
            <line
              x1={X0}
              x2={X0 + (X1 - X0) * pulse}
              y1={PAY_Y}
              y2={PAY_Y}
              stroke={C.release}
              strokeWidth={4}
              strokeLinecap="round"
            />
            <circle cx={X0 + (X1 - X0) * pulse} cy={PAY_Y} r={12} fill={C.release} />
            <circle cx={X0 + (X1 - X0) * pulse} cy={PAY_Y} r={26} fill={C.release} opacity={0.18} />
          </g>
        ) : null}
      </svg>
      {KNOTS.map((k) => {
        const x = xOf(k);
        const on = head >= x - 0.5 && frame >= RUN[0];
        const k0 = RUN[0] + (RUN[1] - RUN[0]) * ((k.at - START) / SPAN);
        const o = on ? progress(frame, [k0, k0 + 8]) : 0;
        const align = k.kind === 'created' ? 'left' : k.kind === 'released' ? 'right' : 'center';
        const left = align === 'left' ? x - 14 : align === 'right' ? x - 600 + 14 : x - 300;
        const below = k.kind === 'alarm';
        const heading = (
          <>
            <div style={{ fontFamily: MONO, fontSize: 26, color: C.ink, fontVariantNumeric: 'tabular-nums' }}>
              {new Date(k.at * 1000).toISOString().slice(11, 19)} · block {fmt(k.block)}
            </div>
            <div style={{ fontFamily: SERIF, fontSize: 36, color: C.ink, marginTop: 8 }}>{TEXT[k.kind].title}</div>
          </>
        );
        const sender = (
          <div style={{ fontFamily: MONO, fontSize: 20, color: C.muted, marginTop: below ? 10 : 0 }}>
            sent by the {TEXT[k.kind].who} {short(k.sender)}
          </div>
        );
        return (
          <div key={k.kind} style={{ opacity: o }}>
            {below ? null : (
              <div style={{ position: 'absolute', left, width: 600, top: Y - 128, textAlign: align }}>{heading}</div>
            )}
            <div style={{ position: 'absolute', left, width: 600, top: Y + (below ? 50 : 34), textAlign: align }}>
              {below ? heading : null}
              {sender}
            </div>
          </div>
        );
      })}
      {frame >= PULSE[0] - 6 ? (
        <>
          <div
            style={{
              position: 'absolute',
              left: X0,
              top: PAY_Y + 28,
              fontFamily: MONO,
              fontSize: 22,
              color: C.muted,
              opacity: progress(frame, [PULSE[0] - 6, PULSE[0]]),
            }}
          >
            owner {short(OWNER)}
          </div>
          <div
            style={{
              position: 'absolute',
              right: 1920 - X1,
              top: PAY_Y + 28,
              textAlign: 'right',
              fontFamily: MONO,
              fontSize: 22,
              color: C.muted,
              opacity: progress(frame, [PULSE[0] - 6, PULSE[0]]),
            }}
          >
            heir {short(PAYMENT.to)}
            {HEIR_TX_COUNT === 0 ? ' · had never sent a transaction' : ''}
          </div>
          <div
            style={{
              position: 'absolute',
              left: X0 + (X1 - X0) * pulse - 150,
              width: 300,
              top: PAY_Y - 70,
              textAlign: 'center',
              fontFamily: SERIF,
              fontSize: 40,
              fontWeight: 600,
              color: C.release,
              opacity: progress(frame, [PULSE[0], PULSE[0] + 6]),
            }}
          >
            {PAYMENT.amount} {PAYMENT.symbol}
          </div>
        </>
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: X0,
          right: 1920 - X1,
          top: 858,
          fontFamily: MONO,
          fontSize: 25,
          color: mix(C.ink, C.release, 0.25),
          textAlign: 'center',
          opacity: frame >= TYPE[0] ? 1 : 0,
          whiteSpace: 'pre',
        }}
      >
        tx {typed}
        <span style={{ opacity: Math.floor(frame / 8) % 2 === 0 || typed.length < 66 ? 1 : 0, color: C.release }}>
          ▍
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: X0,
          top: 940,
          fontFamily: SERIF,
          fontSize: 50,
          color: C.ink,
          opacity: last,
          transform: `translateY(${(1 - last) * 14}px)`,
        }}
      >
        5 min 31 s later, the heir was paid. <i style={{ color: C.thread }}>Nobody pressed a button.</i>
      </div>
    </AbsoluteFill>
  );
}
