import type { VaultSnapshot } from '@atropyle/sdk';
import type { Showcase } from '@/config/showcase';
import type { ShowcaseCheck } from '@/succession/confirm';

/**
 * The e2e pages of the site's own succession (WOW Pick 5). The values are those of the mainnet fork rehearsal of 1 Dec
 * 2026 (circuit #4 on ATRO and the showcase vault predicted from its salt); the real pages show them only after a
 * chain read. Stand-in checks, so nothing leaves the page.
 */
export const SHOWCASE: Showcase = {
  chainId: 196,
  cpu: '0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05',
  tokenId: '4',
  container: '0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383',
  name: '4.2.440.tape',
  vault: '0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56',
};

const CONFIRMED: ShowcaseCheck = { confirmed: true, snapshot: {} as unknown as VaultSnapshot };

export const confirmed = (): Promise<ShowcaseCheck> => Promise.resolve(CONFIRMED);
export const notConfirmed = (): Promise<ShowcaseCheck> => Promise.resolve({ confirmed: false, miss: 'notCovered' });
/** The event that answers confirmedOnSignal, which the e2e test dispatches once the page has settled. */
export const CONFIRM_EVENT = 'atropyle:succession-confirm';
/** As a chain read answers, but when the test says: well after the first paint and the fonts. */
export const confirmedOnSignal = (): Promise<ShowcaseCheck> =>
  new Promise((r) => window.addEventListener(CONFIRM_EVENT, () => r(CONFIRMED), { once: true }));
