/**
 * SuccessionSlot of a build without a showcase vault: next.config.mjs points `@/succession/slot` here, so neither the
 * slot nor its lazy chunk (the view, the chain check and their messages) reach any bundle (R23 and the site budget).
 */
export function SuccessionSlot(_: { place: 'footer' | 'proof' }): null {
  return null;
}
