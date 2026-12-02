'use client';

import { useEffect, useRef, useState } from 'react';
import type { Showcase } from '@/config/showcase';
import { type LazyChunk, lazyChunk, useChunk, whenIdle } from '@/lib/lazy-chunk';
import { useInView } from '@/lib/use-in-view';

type View = typeof import('./view');

// Made on first use, so a build without a showcase vault keeps nothing of it at module level.
let chunk: LazyChunk<View> | null = null;
const view = (): LazyChunk<View> => {
  chunk ??= lazyChunk(() => import('./view'));
  return chunk;
};

/**
 * The site's own succession (WOW Pick 5), where the footer and /proof/ show it: nothing in the first load. Once its
 * place comes near the viewport and the page is idle, its chunk loads, reads the build's showcase
 * (src/config/showcase.ts, parsed there so its JSON stays out of the first load) and reads the chain
 * (src/succession/confirm.ts); the line or the section appears only when that read confirms the vault, and a failed
 * load or read leaves the page as it was. Waiting for the place keeps the SDK off a long page such as `/` until the
 * reader scrolls toward the footer (R18.18, scripts/lib/lighthouse-score.ts). The footer and /proof/ mount it only
 * when the build has a showcase vault, and next.config.mjs swaps it for a stub otherwise (slot-off.tsx). `showcase`:
 * the build's by default; null shows nothing and loads nothing.
 */
export function SuccessionSlot({ place, showcase }: { place: 'footer' | 'proof'; showcase?: Showcase | null }) {
  const near = useRef<HTMLSpanElement>(null);
  const inView = useInView(near, '600px');
  const [wanted, setWanted] = useState(false);
  useEffect(() => (showcase === null || !inView ? undefined : whenIdle(() => setWanted(true))), [showcase, inView]);
  const loaded = useChunk(view(), wanted);
  if (showcase === null) return null;
  // Absolute, so out of the flow and out of the footer row's flex gaps: watching the place moves nothing.
  if (!wanted) return <span ref={near} aria-hidden="true" className="pointer-events-none absolute h-px w-px" />;
  const s = showcase === undefined ? loaded?.SHOWCASE : showcase;
  if (!loaded || !s) return null;
  return <loaded.Succession showcase={s} place={place} />;
}
