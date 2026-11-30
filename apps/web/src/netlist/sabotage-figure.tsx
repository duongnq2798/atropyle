'use client';

import { type CSSProperties, type PointerEvent, useMemo, useState } from 'react';
import { VIEW } from '@/home/netlist-geometry';
import { segment } from '@/home/weave-path';
import type { SabotageGate, SabotagePath } from '@/workers/sabotage-protocol';
import { XRAY_CSS } from './netlist-xray';
import { PROGRAM } from './program';
import type { WireValues } from './wire-values';
import { DEPTH, nodeOf, xrayDrawing, xrayPins } from './xray-paths';

/**
 * The policy circuit for Sabotage (WOW Pick 3), drawn as the hero and the Decision X-ray draw it (Pick 2's chunk:
 * xray-paths.ts, its sweep and its pins): every gate a reader can pick, and once a gate is broken, the counterexample
 * running through it. The wires that carry 1 in the broken copy light in gold, the wires whose value the broken gate
 * changed light in red, layer by layer from the broken gate to the outputs, and the outputs that changed carry a red
 * ring. aria-hidden: the gate list and the verdict say all of it in words.
 */

/** Op offset of every NAND of the policy, in run order: gate g is GATE_OPS[g]. */
export const GATE_OPS: readonly number[] = (() => {
  const at: number[] = [];
  for (let j = 0; j < PROGRAM.ops.length; j += 4) if (PROGRAM.ops[j] === 0) at.push(j);
  return at;
})();

/** Signal gate g drives. */
export const gateSignal = (g: number): number => PROGRAM.ops[GATE_OPS[g] + 1];

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Where gate g stands, in percent of the view. */
export function gatePoint(g: number): { left: number; top: number } {
  const [x, y] = nodeOf(gateSignal(g));
  return { left: round3((x / VIEW.w) * 100), top: round3((y / VIEW.h) * 100) };
}

/** The values of no question at all: every wire drawn once, none lit. */
const ZERO: WireValues = {
  signals: new Uint8Array(PROGRAM.nSignals),
  wires: new Uint8Array(GATE_OPS.length * 2),
  next: 0,
  out: 0,
};
let base: string | null = null;
/** Every wire of the circuit, once (built on first use). */
function basePath(): string {
  base ??= xrayDrawing(ZERO).base;
  return base;
}

let gateDots: string | null = null;
/** Every gate as a dot: a zero-length segment drawn with a round cap. */
function gateDotsPath(): string {
  if (gateDots === null) {
    let d = '';
    for (let g = 0; g < GATE_OPS.length; g++) {
      const [x, y] = nodeOf(gateSignal(g));
      d += `M${x} ${y}h0`;
    }
    gateDots = d;
  }
  return gateDots;
}

export interface FaultLayer {
  depth: number;
  at: number;
  d: string;
}

export interface SabotageDrawing {
  /** The broken copy's values, for the gold wires and the pins. The broken gate's own inputs carry nothing here. */
  values: WireValues;
  /** The wires whose value the broken gate changed, one path per layer, left to right. */
  fault: FaultLayer[];
  /** Wires the break cut: the gate's old inputs (stuck) or its moved pin (rewire). */
  cut: string;
  /** The wire the break added: the moved pin's new source (rewire). */
  added: string;
}

const wire = (from: number, to: number): string => {
  const [x1, y1] = nodeOf(from);
  const [x2, y2] = nodeOf(to);
  return `M${x1} ${y1}${segment(x1, y1, x2, y2)}`;
};

/**
 * The drawing of a break for its counterexample. A wire is red when its source signal has another value in the broken
 * copy than in the policy, so the red wires are the fault's path, from the broken gate to the state and outputs.
 */
export function sabotageDrawing(gate: SabotageGate, path: SabotagePath): SabotageDrawing {
  const ops = PROGRAM.ops;
  const wires = new Uint8Array(GATE_OPS.length * 2);
  const layers = new Map<number, FaultLayer>();
  const seen = new Set<string>();
  GATE_OPS.forEach((j, g) => {
    if (g === gate.gate) return;
    const out = ops[j + 1];
    for (const [k, src] of [ops[j + 2], ops[j + 3]].entries()) {
      wires[g * 2 + k] = path.mutant[src];
      if (path.original[src] === path.mutant[src]) continue;
      const part = wire(src, out);
      if (seen.has(part)) continue;
      seen.add(part);
      const depth = DEPTH[out];
      const layer = layers.get(depth) ?? { depth, at: round3(nodeOf(out)[0] / VIEW.w), d: '' };
      layer.d += part;
      layers.set(depth, layer);
    }
  });
  const me = gate.out;
  let cut = '';
  let added = '';
  if (gate.kind === 'stuck0' || gate.kind === 'stuck1') {
    cut = wire(gate.was[0], me) + (gate.was[1] === gate.was[0] ? '' : wire(gate.was[1], me));
  } else if (gate.kind === 'rewire') {
    const pin = gate.pins[0] === gate.was[0] ? 1 : 0;
    cut = wire(gate.was[pin], me);
    added = wire(gate.pins[pin], me);
  }
  const values: WireValues = { signals: path.mutant, wires, next: 0, out: 0 };
  return { values, fault: [...layers.values()].sort((a, b) => a.depth - b.depth), cut, added };
}

/** The gate nearest a point of the view, within `reach` view units, or null. */
export function nearestGate(x: number, y: number, reachX: number, reachY: number): number | null {
  let best: number | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (let g = 0; g < GATE_OPS.length; g++) {
    const [gx, gy] = nodeOf(gateSignal(g));
    const dx = (gx - x) / reachX;
    const dy = (gy - y) / reachY;
    const d = dx * dx + dy * dy;
    if (d <= 1 && d < bestD) {
      best = g;
      bestD = d;
    }
  }
  return best;
}

/** The figure's own rules on top of the X-ray's: gate marks, cut wires and the changed outputs. */
const CSS = `
.sb-mark{position:absolute;translate:-50% -50%;width:15px;height:15px;border-radius:9999px;pointer-events:none}
.sb-mark[data-mark=hover]{border:1.5px solid var(--atro-ink-muted)}
.sb-mark[data-mark=selected]{border:2px solid var(--atro-thread);box-shadow:0 0 0 3px color-mix(in oklab,var(--atro-thread) 18%,transparent)}
.sb-mark[data-mark=broken]{z-index:2;width:17px;height:17px;background:var(--atro-danger);box-shadow:0 0 0 3px color-mix(in oklab,var(--atro-danger) 22%,transparent)}
.sb-mark[data-mark=broken]::before,.sb-mark[data-mark=broken]::after{content:"";position:absolute;left:50%;top:50%;width:9px;height:2px;border-radius:1px;background:var(--atro-on-danger);translate:-50% -50%;rotate:45deg}
.sb-mark[data-mark=broken]::after{rotate:-45deg}
.xr-pin[data-fault]{border-color:var(--atro-danger);outline:2px solid var(--atro-danger);outline-offset:2px}
@media (prefers-reduced-motion:no-preference){
.sb-mark[data-mark=broken]{animation:sb-snap 420ms cubic-bezier(.16,1,.3,1) both}
}
@keyframes sb-snap{from{opacity:0;transform:scale(1.6)}}
`;

const at = (n: number) => ({ '--at': n }) as CSSProperties;

export interface SabotageFigureProps {
  /** The gate the controls have picked. */
  selected: number;
  /** The broken gate, once the copy is broken. */
  broken: SabotageGate | null;
  /** The counterexample's values, once one is known. */
  path: SabotagePath | null;
  onPick(gate: number): void;
  className?: string;
}

/**
 * Pointing at the drawing picks the nearest gate (within about 14 px), the way a finger can on a phone; the gate list
 * is the keyboard's and the screen reader's way to the same choice. Remount it (a new key) to play the sweep again.
 */
export function SabotageFigure({ selected, broken, path, onPick, className }: SabotageFigureProps) {
  const drawing = useMemo(() => (broken && path ? sabotageDrawing(broken, path) : null), [broken, path]);
  const pins = useMemo(() => xrayPins(drawing?.values ?? ZERO), [drawing]);
  const lit = useMemo(() => (drawing ? xrayDrawing(drawing.values).lit : null), [drawing]);
  const [hover, setHover] = useState<number | null>(null);
  const changed = new Set(path?.outputs ?? []);

  const locate = (e: PointerEvent<HTMLDivElement>): number | null => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const x = ((e.clientX - r.left) / r.width) * VIEW.w;
    const y = ((e.clientY - r.top) / r.height) * VIEW.h;
    // 14 px of the screen, in view units along each axis: the view stretches unevenly.
    return nearestGate(x, y, (14 * VIEW.w) / r.width, (14 * VIEW.h) / r.height);
  };

  const marks: { g: number; mark: 'hover' | 'selected' | 'broken' }[] = [];
  if (hover !== null && hover !== selected && hover !== broken?.gate) marks.push({ g: hover, mark: 'hover' });
  if (selected !== broken?.gate) marks.push({ g: selected, mark: 'selected' });
  if (broken) marks.push({ g: broken.gate, mark: 'broken' });

  return (
    <div
      aria-hidden="true"
      data-testid="sabotage-figure"
      data-broken={broken ? broken.gate : undefined}
      data-fault={drawing ? drawing.fault.length : 0}
      data-selected={selected}
      className={`xr touch-manipulation ${hover === null ? '' : 'cursor-pointer'} ${className ?? 'relative'}`}
      onPointerMove={(e) => setHover(locate(e))}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => {
        const g = locate(e as unknown as PointerEvent<HTMLDivElement>);
        if (g !== null) onPick(g);
      }}
    >
      <style>{XRAY_CSS + CSS}</style>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        <path d={basePath()} fill="none" stroke="var(--atro-line-strong)" strokeOpacity={0.4} strokeWidth={1} />
        <path
          d={gateDotsPath()}
          fill="none"
          stroke="var(--atro-line-strong)"
          strokeOpacity={0.7}
          strokeWidth={4}
          strokeLinecap="round"
        />
        {drawing && lit ? (
          <>
            {lit.map((l) => (
              <path
                key={`lit${l.depth}`}
                className="xr-lit"
                style={at(l.at)}
                d={l.d}
                fill="none"
                stroke="var(--atro-thread)"
                strokeOpacity={0.4}
                strokeWidth={1.25}
              />
            ))}
            {drawing.cut ? (
              <path
                d={drawing.cut}
                fill="none"
                stroke="var(--atro-danger)"
                strokeOpacity={0.6}
                strokeWidth={1.5}
                strokeDasharray="3 4"
              />
            ) : null}
            {drawing.added ? (
              <path d={drawing.added} fill="none" stroke="var(--atro-danger)" strokeWidth={2.25} />
            ) : null}
            {drawing.fault.map((l) => (
              <path
                key={`fault${l.depth}`}
                className="xr-lit"
                style={at(l.at)}
                data-fault-depth={l.depth}
                d={l.d}
                fill="none"
                stroke="var(--atro-danger)"
                strokeWidth={2.25}
              />
            ))}
          </>
        ) : null}
      </svg>
      {drawing ? (
        <div className="xr-scan">
          <span />
        </div>
      ) : null}
      {pins.map((p) => (
        <span
          key={`${p.kind}${p.bit}`}
          className="xr-pin"
          data-kind={p.kind}
          data-bit={p.bit}
          data-on={drawing && p.on ? '' : undefined}
          data-fault={p.kind === 'output' && changed.has(p.bit) ? '' : undefined}
          style={{ left: `${p.left}%`, top: `${p.top}%`, ...at(p.at) }}
        />
      ))}
      {marks.map(({ g, mark }) => {
        const pt = gatePoint(g);
        return (
          <span
            key={mark}
            className="sb-mark"
            data-mark={mark}
            data-gate={g}
            style={{ left: `${pt.left}%`, top: `${pt.top}%` }}
          />
        );
      })}
    </div>
  );
}
