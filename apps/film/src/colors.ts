import TOKENS from './data/tokens.json';

/** The light theme of the site (Vellum), from src/data/tokens.json (npm run tokens -w apps/film). */
export const C = {
  paper: TOKENS.bg,
  card: TOKENS['surface-1'],
  well: TOKENS['surface-2'],
  ink: TOKENS.ink,
  muted: TOKENS['ink-muted'],
  thread: TOKENS.thread,
  line: TOKENS.line,
  lineStrong: TOKENS['line-strong'],
  alive: TOKENS.alive,
  grace: TOKENS.grace,
  release: TOKENS.release,
} as const;

export { TOKENS };

/** `#rrggbb` mixed toward `#rrggbb` by k (0 = a, 1 = b). */
export function mix(a: string, b: string, k: number): string {
  const p = (h: string, i: number) => Number.parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * Math.min(1, Math.max(0, k))));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
