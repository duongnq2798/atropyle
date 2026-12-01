'use client';

import type { VaultSnapshot } from '@atropyle/sdk';
import type { ReactNode } from 'react';
import { ChainProvider } from '@/chain/provider';
import type { Showcase } from '@/config/showcase';
import type { ShowcaseCheck } from '@/succession/confirm';
import { Succession, SuccessionLine } from '@/succession/view';

/**
 * The site's own succession (WOW Pick 5) in its states, for the review screenshots: the footer line and /proof/'s
 * section once the chain confirms the vault, and a vault the chain does not confirm, which shows nothing. Stand-in
 * checks, so nothing leaves the page. The values are those of the mainnet fork rehearsal of 1 Dec 2026 (circuit #4
 * on ATRO and the showcase vault predicted from its salt); the real pages show them only after a chain read.
 */
const SHOWCASE: Showcase = {
  chainId: 196,
  cpu: '0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05',
  tokenId: '4',
  container: '0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383',
  name: '4.2.440.tape',
  vault: '0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56',
};

const confirmed = (): Promise<ShowcaseCheck> =>
  Promise.resolve({ confirmed: true, snapshot: {} as unknown as VaultSnapshot });
const notConfirmed = (): Promise<ShowcaseCheck> => Promise.resolve({ confirmed: false, miss: 'notCovered' });

function Item({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div data-preview={id} className="flex min-w-0 flex-col gap-3">
      <h2 className="font-mono text-caption text-ink-muted">{title}</h2>
      {children}
    </div>
  );
}

export default function SuccessionPreview() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-12 sm:px-6">
      <Item id="footer-deweb" title="footer, DeWEB build, confirmed">
        {/* The footer's last row, as shell/footer.tsx draws it. */}
        <div className="site-footer flex flex-col gap-10 border-line border-t pt-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-ink-muted">
            <span className="font-mono">Version 0.2.0</span>
            <span>No trackers · No cookies</span>
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-ink">100% on-chain</span>
          </div>
          <Succession showcase={SHOWCASE} place="footer" check={confirmed} />
        </div>
      </Item>
      <Item id="footer-vercel" title="footer, main site, confirmed">
        <SuccessionLine
          showcase={SHOWCASE}
          self={false}
          className="max-w-3xl text-pretty text-caption text-ink-muted"
        />
      </Item>
      <Item id="not-confirmed" title="footer and /proof/, not confirmed (renders nothing)">
        {/* Its own query cache: the page's cache already holds the confirmed answer for the same vault. */}
        <ChainProvider>
          <div data-testid="not-confirmed" className="min-h-6 border border-line border-dashed">
            <Succession showcase={SHOWCASE} place="footer" check={notConfirmed} />
            <Succession showcase={SHOWCASE} place="proof" check={notConfirmed} />
          </div>
        </ChainProvider>
      </Item>
      <Item id="proof" title="/proof/, confirmed">
        <Succession showcase={SHOWCASE} place="proof" check={confirmed} />
      </Item>
    </div>
  );
}
