import { ROUTES } from '@/routes';

/**
 * The Decision X-ray's fragment on /verify/ (WOW Pick 2), `#tx=0x…`. A module of its own, not src/lib/address.ts or
 * src/routes.ts: those are in the first load of every page, and only /verify/ and the vault's history use these.
 */

/** Shape only: a transaction hash, 0x and 64 hex digits. */
export function isTxHashText(s: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(s);
}

/** The transaction of a /verify/ fragment `tx=0x…` (without its #), or null. */
export function txOfFragment(fragment: string): string | null {
  const m = /^tx=(0x[0-9a-fA-F]{64})$/.exec(fragment);
  return m ? m[1] : null;
}

/** The Decision X-ray of a transaction: what the policy circuit decided in it. */
export function decisionHref(tx: string): string {
  return `${ROUTES.verify}#tx=${tx}`;
}
