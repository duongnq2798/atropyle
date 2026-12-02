import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { C, mix } from '../colors';
import { MONO, SANS, SERIF } from '../fonts';
import { DECISION, INPUT_BITS, LATCHES, LAYERS, NANDS, PIN, STATE_BITS, THREAD_D, VIEW } from './circuit';
import { FieldCamera } from './proof-field';
import {
  bitsLit,
  casesSealed,
  dotsChecked,
  FULL,
  gatesDrawn,
  LOOP,
  type LoomTiming,
  layerProgress,
  layersDone,
  progress,
  PROOF_RUN as proofRun,
  zoomAt,
} from './timeline';

const W = 1920;
const H = 1080;
/** The drawing of the circuit on screen: the hero's view (1200 × 520) at 1.45. */
const K = 1.45;
const PW = VIEW.w * K;
const PH = VIEW.h * K;
const PX = (W - PW) / 2;
const PY = (H - PH) / 2 + 10;
/** The top-left corner of the proof field (1024 dots wide, 820 px when the camera has pulled back). */
const FIELD = { x: 150, y: 130 };
const fmt = (n: number) => n.toLocaleString('en-US');

export function Loom({ timing }: { timing: 'full' | 'loop' }) {
  const frame = useCurrentFrame();
  const t: LoomTiming = timing === 'loop' ? LOOP : FULL;
  const dawn = progress(frame, t.dawn);
  const dusk = t.dusk ? 1 - progress(frame, t.dusk) : 1;
  const pull = t.field ? progress(frame, t.field) : 0;
  const sweep = progress(frame, t.sweep);
  const gate = Easing.out(Easing.back(1.6))(progress(frame, t.gate));
  const ring = progress(frame, [t.gate[0], t.gate[0] + 24]);
  const lit = bitsLit(t, frame);

  // The camera pulls back: the circuit recedes and fades as the field of case dots comes in, close up first.
  const plateScale = interpolate(pull, [0, 1], [1, 0.35]);
  const plateOpacity = interpolate(pull, [0, 0.4], [1, 0], { extrapolateRight: 'clamp' }) * dusk;
  const fieldOpacity = t.field ? interpolate(pull, [0, 0.22], [0, 1], { extrapolateRight: 'clamp' }) : 0;
  const zoom = zoomAt(t, frame);
  const cases = casesSealed(t, proofRun, frame);
  const card = t.field ? progress(frame, [t.field[0] + 20, t.field[0] + 34]) : 0;

  // The shuttle: a thin gold beater at the layer being woven.
  const current = Math.min(LAYERS.length, Math.max(1, Math.floor((frame - t.layer0) / t.perLayer) + 1));
  const weaving = frame >= t.layer0 && layersDone(t, frame) < LAYERS.length;
  const shuttleX = LAYERS[current - 1].at * VIEW.w;

  const hud =
    interpolate(frame, [t.layer0, t.layer0 + 10], [0, 1], { extrapolateRight: 'clamp' }) *
    (1 - Math.min(1, pull * 3)) *
    dusk;
  const bitsText = INPUT_BITS.slice(0, lit)
    .map((b) => b.v)
    .join('');
  const decided = progress(frame, [t.gate[0] + 4, t.gate[0] + 14]);

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill
        style={{
          opacity: dawn,
          background: `radial-gradient(ellipse 75% 70% at 50% 48%, ${C.paper} 0%, ${C.paper} 55%, ${mix(C.paper, C.well, 0.9)} 100%)`,
        }}
      />
      {/* The proof field, behind the circuit. */}
      {fieldOpacity > 0 ? (
        <AbsoluteFill style={{ opacity: fieldOpacity }}>
          <FieldCamera dots={dotsChecked(t, frame)} zoom={zoom} x={FIELD.x} y={FIELD.y} />
        </AbsoluteFill>
      ) : null}
      {/* The circuit. */}
      <div
        style={{
          position: 'absolute',
          left: PX,
          top: PY,
          width: PW,
          height: PH,
          opacity: plateOpacity,
          transform: `scale(${plateScale})`,
          transformOrigin: 'center',
        }}
      >
        <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} width={PW} height={PH} style={{ overflow: 'visible' }}>
          <title>The policy circuit</title>
          {weaving ? (
            <line
              x1={shuttleX}
              x2={shuttleX}
              y1={8}
              y2={VIEW.h - 8}
              stroke={C.thread}
              strokeWidth={1.2}
              opacity={0.45}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {LAYERS.map((l) => {
            const p = layerProgress(t, frame, l.depth);
            if (p <= 0) return null;
            const settle = Easing.out(Easing.cubic)(p);
            const on = progress(frame, [
              t.sweep[0] + l.at * (t.sweep[1] - t.sweep[0]) - 2,
              t.sweep[0] + l.at * (t.sweep[1] - t.sweep[0]) + 5,
            ]);
            return (
              <g key={l.depth} transform={`translate(0 ${(1 - settle) * -10})`} opacity={settle}>
                <path
                  d={l.wires}
                  fill="none"
                  stroke={mix(C.thread, C.lineStrong, settle)}
                  strokeWidth={1}
                  opacity={0.9 - 0.25 * sweep}
                />
                {on > 0 && l.lit ? (
                  <path d={l.lit} fill="none" stroke={C.thread} strokeWidth={1.7} opacity={on} strokeLinecap="round" />
                ) : null}
                {Array.from({ length: l.gates.length / 2 }, (_, k) => (
                  <circle
                    // biome-ignore lint/suspicious/noArrayIndexKey: the gates of a layer never move
                    key={k}
                    cx={l.gates[2 * k]}
                    cy={l.gates[2 * k + 1]}
                    r={2.1 * Easing.out(Easing.back(2))(p)}
                    fill={C.muted}
                  />
                ))}
              </g>
            );
          })}
          {/* The 23 input bits and the 3 state bits of the decision, top to bottom. */}
          {INPUT_BITS.map((b) => {
            const on = b.i < lit;
            return (
              <circle
                key={`i${b.i}`}
                cx={b.x}
                cy={b.y}
                r={on ? 4.2 : 2.4}
                fill={on && b.v ? C.thread : C.paper}
                stroke={on ? (b.v ? C.thread : C.ink) : C.muted}
                strokeWidth={on ? 1.4 : 1}
                opacity={frame >= t.layer0 ? 1 : 0}
              />
            );
          })}
          {STATE_BITS.map((b) => {
            const on = lit > 0;
            return (
              <rect
                key={`s${b.i}`}
                x={b.x - 4}
                y={b.y - 4}
                width={8}
                height={8}
                fill={on && b.v ? C.grace : C.paper}
                stroke={on ? C.grace : C.muted}
                strokeWidth={1.2}
                opacity={frame >= t.layer0 ? 1 : 0}
              />
            );
          })}
          {/* The gold thread runs through. */}
          {sweep > 0 ? (
            <>
              <path
                d={THREAD_D}
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - sweep}
                fill="none"
                stroke={C.thread}
                strokeWidth={9}
                strokeLinecap="round"
                opacity={0.22}
              />
              <path
                d={THREAD_D}
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - sweep}
                fill="none"
                stroke={C.thread}
                strokeWidth={2.8}
                strokeLinecap="round"
              />
            </>
          ) : null}
          {/* The release pin opens like a gate. */}
          {frame >= t.sweep[0] ? (
            <g>
              {ring > 0 && ring < 1 ? (
                <circle
                  cx={PIN.x}
                  cy={PIN.y}
                  r={8 + 80 * ring}
                  fill="none"
                  stroke={C.release}
                  strokeWidth={2.4}
                  opacity={1 - ring}
                />
              ) : null}
              <circle cx={PIN.x} cy={PIN.y} r={18 * gate} fill={C.release} opacity={0.16 * gate} />
              <circle cx={PIN.x} cy={PIN.y} r={6 + 2.5 * gate} fill={gate > 0 ? C.release : C.ink} />
              <rect
                x={PIN.x - 2}
                y={PIN.y - 40}
                width={4}
                height={32}
                rx={1.5}
                fill={C.release}
                transform={`rotate(${-75 * gate} ${PIN.x} ${PIN.y - 40})`}
              />
              <rect
                x={PIN.x - 2}
                y={PIN.y + 8}
                width={4}
                height={32}
                rx={1.5}
                fill={C.release}
                transform={`rotate(${75 * gate} ${PIN.x} ${PIN.y + 40})`}
              />
            </g>
          ) : null}
        </svg>
      </div>
      {/* What the drawing counts. */}
      <div
        style={{
          position: 'absolute',
          left: PX,
          top: 64,
          opacity: hud,
          fontFamily: MONO,
          fontSize: 24,
          letterSpacing: 1,
          color: C.muted,
          display: 'flex',
          gap: 36,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <span>
          NAND <b style={{ color: C.ink, fontWeight: 600 }}>{String(gatesDrawn(t, frame)).padStart(3, ' ')}</b>/{NANDS}
        </span>
        <span>
          LAYER <b style={{ color: C.ink, fontWeight: 600 }}>{String(layersDone(t, frame)).padStart(2, '0')}</b>/
          {LAYERS.length}
        </span>
        <span>
          LATCH <b style={{ color: C.ink, fontWeight: 600 }}>{LATCHES}</b>
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: PX,
          top: H - 118,
          opacity: (lit > 0 ? 1 : 0) * hud,
          fontFamily: MONO,
          fontSize: 24,
          color: C.muted,
          lineHeight: 1.6,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <div>
          BLOCK <span style={{ color: C.ink }}>{fmt(DECISION.block)}</span> · STATE{' '}
          <span style={{ color: C.grace }}>001</span> · 23 INPUT BITS{' '}
          <span style={{ color: C.thread, letterSpacing: 2 }}>{bitsText}</span>
        </div>
        <div style={{ opacity: decided, color: C.release }}>RELEASE 1 · released to heirs</div>
      </div>
      {/* The count and the title, once the camera has pulled back. */}
      {t.field && t.title ? (
        <div
          style={{
            position: 'absolute',
            left: 1040,
            top: 130,
            width: 800,
            height: 820,
            boxSizing: 'border-box',
            padding: '96px 64px',
            background: C.card,
            borderRadius: 6,
            boxShadow: `0 1px 0 ${C.line}, 0 24px 60px rgba(22, 19, 15, 0.12)`,
            opacity: card,
            transform: `translateX(${(1 - Easing.out(Easing.cubic)(card)) * 40}px)`,
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 2, color: C.muted, marginBottom: 18 }}>
            THE PROOF, EVERY CASE
          </div>
          <div
            style={{
              fontFamily: SERIF,
              fontSize: 92,
              fontWeight: 500,
              color: C.ink,
              fontVariantNumeric: 'tabular-nums lining-nums',
              letterSpacing: -1,
            }}
          >
            {fmt(cases)}
          </div>
          <div style={{ fontFamily: SANS, fontSize: 30, color: C.muted, marginTop: 6 }}>
            {cases >= proofRun.combos ? 'cases checked. Every one holds.' : 'cases checked'}
          </div>
          <div
            style={{
              marginTop: 110,
              fontFamily: SERIF,
              fontSize: 104,
              lineHeight: 1.02,
              letterSpacing: -2,
              fontWeight: 500,
              color: C.ink,
              opacity: progress(frame, [t.title[0], t.title[0] + 14]),
              transform: `translateY(${(1 - Easing.out(Easing.cubic)(progress(frame, [t.title[0], t.title[0] + 18]))) * 24}px)`,
            }}
          >
            Not a promise.
          </div>
          <div
            style={{
              fontFamily: SERIF,
              fontStyle: 'italic',
              fontSize: 104,
              lineHeight: 1.1,
              letterSpacing: -2,
              fontWeight: 500,
              color: C.thread,
              opacity: progress(frame, [t.title[0] + 14, t.title[0] + 28]),
              transform: `translateY(${(1 - Easing.out(Easing.cubic)(progress(frame, [t.title[0] + 14, t.title[0] + 32]))) * 24}px)`,
            }}
          >
            A circuit.
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
