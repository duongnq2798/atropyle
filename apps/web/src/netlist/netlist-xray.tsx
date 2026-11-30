'use client';

import { type CSSProperties, useMemo } from 'react';
import { VIEW } from '@/home/netlist-geometry';
import { cn } from '@/lib/cn';
import type { WireValues } from './wire-values';
import { type XrayPin, xrayDrawing, xrayPins } from './xray-paths';

/** The sweep crosses the drawing in this time, after START, so a layer lights START + at × SWEEP ms in. */
export const SWEEP_MS = 1_600;
export const START_MS = 240;

/**
 * The X-ray's own rules, shipped with its chunk rather than in every page's stylesheet: only transform and opacity
 * move, and only without a reduced-motion preference. Without one nothing moves at all: the drawing is its final
 * state, every lit wire, the pins and the release ring included (spec §18.4, R18.4). The sweep's band moves inside a
 * box that clips it, so where it ends (one width to the right) never widens the page.
 */
export const XRAY_CSS = `
.xr path{vector-effect:non-scaling-stroke}
.xr-pin{position:absolute;translate:-50% -50%;width:6px;height:6px;border-radius:9999px;border:1.5px solid var(--atro-line-strong);background:var(--atro-bg)}
.xr-pin[data-kind=state]{border-radius:2px}
.xr-pin[data-kind=output]{width:11px;height:11px;border-width:2px}
.xr-pin::after{content:"";position:absolute;inset:-1.5px;border-radius:inherit;opacity:0;background:var(--atro-thread)}
.xr-pin[data-kind=output]::after{inset:-2px;border:2px solid var(--atro-release);background:color-mix(in oklab,var(--atro-release) 35%,var(--atro-bg))}
.xr-pin[data-on]::after{opacity:1}
.xr-pin[data-hl]{outline:2px solid var(--atro-thread);outline-offset:2px}
.xr-ring{position:absolute;z-index:1;inset:-2px;border-radius:9999px;border:2px solid var(--atro-release);opacity:0}
.xr-scan{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.xr-scan>span{position:absolute;inset:0;border-left:2px solid var(--atro-thread);opacity:0}
@media (min-width:40rem){.xr-pin{width:7px;height:7px}.xr-pin[data-kind=output]{width:13px;height:13px}}
@media (prefers-reduced-motion:no-preference){
.xr-lit,.xr-pin[data-on]::after{animation:xr-light 200ms linear both;animation-delay:calc(${START_MS}ms + var(--at) * ${SWEEP_MS}ms)}
.xr-pin[data-on] .xr-ring{animation:xr-ring 900ms cubic-bezier(.16,1,.3,1) calc(${START_MS + SWEEP_MS}ms) 2 both}
.xr-scan>span{animation:xr-scan ${SWEEP_MS}ms linear ${START_MS}ms both}
}
@keyframes xr-light{from{opacity:0}}
@keyframes xr-ring{from{opacity:.75;transform:scale(1)}to{opacity:0;transform:scale(2.8)}}
@keyframes xr-scan{0%{opacity:.9;transform:translateX(0)}95%{opacity:.9}to{opacity:0;transform:translateX(100%)}}
`;

const at = (n: number) => ({ '--at': n }) as CSSProperties;

export interface NetlistXrayProps {
  values: WireValues;
  /** Pins to ring, for the input the reader points at in the bit table: wire bits from … to, or the state bits. */
  highlight?: { kind: 'input' | 'state'; from: number; to: number } | null;
  className?: string;
}

function lit(p: XrayPin, h: NetlistXrayProps['highlight']): boolean {
  return !!h && p.kind === h.kind && p.bit >= h.from && p.bit <= h.to;
}

/**
 * The real policy circuit, as the hero draws it, lit for one step: every wire once in the line colour, the wires that
 * carry 1 over it in the thread's gold, layer by layer as a sweep crosses from the inputs to the outputs, and the
 * pins as HTML marks so they keep their size however the view stretches. The release output rings when it carries 1.
 * aria-hidden: the bit table and the verdict say all of it in words. Remount it (a new key) to play it again.
 */
export function NetlistXray({ values, highlight = null, className }: NetlistXrayProps) {
  const drawing = useMemo(() => xrayDrawing(values), [values]);
  const pins = useMemo(() => xrayPins(values), [values]);
  return (
    <div
      aria-hidden="true"
      data-testid="xray-figure"
      data-release={String((values.out & 4) !== 0)}
      data-lit={drawing.lit.length}
      className={cn('xr relative', className)}
    >
      <style>{XRAY_CSS}</style>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        <path d={drawing.base} fill="none" stroke="var(--atro-line-strong)" strokeOpacity={0.45} strokeWidth={1} />
        {drawing.lit.map((l) => (
          <path
            key={l.depth}
            className="xr-lit"
            style={at(l.at)}
            data-depth={l.depth}
            d={l.d}
            fill="none"
            stroke="var(--atro-thread)"
            strokeWidth={1.75}
          />
        ))}
      </svg>
      <div className="xr-scan">
        <span />
      </div>
      {pins.map((p) => (
        <span
          key={`${p.kind}${p.bit}`}
          className="xr-pin"
          data-kind={p.kind}
          data-bit={p.bit}
          data-on={p.on ? '' : undefined}
          data-hl={lit(p, highlight) ? '' : undefined}
          style={{ left: `${p.left}%`, top: `${p.top}%`, ...at(p.at) }}
        >
          {p.kind === 'output' && p.bit === 2 ? <span className="xr-ring" /> : null}
        </span>
      ))}
    </div>
  );
}
