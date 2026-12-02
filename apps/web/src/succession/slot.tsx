'use client';

import { useEffect, useState } from 'react';
import type { Showcase } from '@/config/showcase';
import { type LazyChunk, lazyChunk, useChunk, whenIdle } from '@/lib/lazy-chunk';

type View = typeof import('./view');

// Made on first use, so a build without a showcase vault keeps nothing of it at module level.
let chunk: LazyChunk<View> | null = null;
const view = (): LazyChunk<View> => {
  chunk ??= lazyChunk(() => import('./view'));
  return chunk;
};

/**
 * The site's own succession (WOW Pick 5), where the footer and /proof/ show it: nothing in the first load. Once the
 * page is idle, its chunk loads, reads the build's showcase (src/config/showcase.ts, parsed there so its JSON stays out
 * of the first load) and reads the chain (src/succession/confirm.ts); the line or the section appears only when that
 * read confirms the vault, and a failed load or read leaves the page as it was. The footer and /proof/ mount it only
 * when the build has a showcase vault, and next.config.mjs swaps it for a stub otherwise (slot-off.tsx). `showcase`:
 * the build's by default; null shows nothing and loads nothing.
 */
export function SuccessionSlot({ place, showcase }: { place: 'footer' | 'proof'; showcase?: Showcase | null }) {
  const [wanted, setWanted] = useState(false);
  useEffect(() => (showcase === null ? undefined : whenIdle(() => setWanted(true))), [showcase]);
  const loaded = useChunk(view(), wanted);
  const s = showcase === undefined ? loaded?.SHOWCASE : showcase;
  if (!loaded || !s) return null;
  return <loaded.Succession showcase={s} place={place} />;
}
