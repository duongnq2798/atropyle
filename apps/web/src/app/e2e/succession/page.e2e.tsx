'use client';

import type { ReactNode } from 'react';
import { ChainProvider } from '@/chain/provider';
import { Succession, SuccessionLine } from '@/succession/view';
import { confirmed, notConfirmed, SHOWCASE } from './fixture';

/**
 * The site's own succession (WOW Pick 5) in its states, for the review screenshots: the footer line and /proof/'s
 * section once the chain confirms the vault, and a vault the chain does not confirm, which shows nothing.
 */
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
        {/* The footer's last row, as shell/footer.tsx draws it; the line hangs below it, in the room the footer keeps. */}
        <div className="site-footer flex flex-col gap-10 border-line border-t pt-12 pb-44 sm:pb-32">
          <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-ink-muted">
            <span className="font-mono">Version 0.2.0</span>
            <span>No trackers · No cookies</span>
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-ink">100% on-chain</span>
            <Succession showcase={SHOWCASE} place="footer" check={confirmed} />
          </div>
        </div>
      </Item>
      <Item id="footer-vercel" title="footer, main site, confirmed (its copy is published and its name is live)">
        <SuccessionLine
          showcase={SHOWCASE}
          self={false}
          className="max-w-3xl text-pretty text-caption text-ink-muted"
        />
      </Item>
      <Item id="not-confirmed" title="footer and /proof/, not confirmed (renders nothing)">
        {/* Its own query cache: the page's cache already holds the confirmed answer for the same vault. */}
        <ChainProvider>
          <div data-testid="not-confirmed" className="relative min-h-6 border border-line border-dashed">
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
