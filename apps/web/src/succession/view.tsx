'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { CHAIN_ID, sdkFor } from '@/chain/hooks';
import { chainKeys } from '@/chain/keys';
import { useChainSettings } from '@/chain/provider';
import type { Showcase } from '@/config/showcase';

// The build's showcase, parsed in this chunk so its JSON is not in the first load of any page.
export { SHOWCASE } from '@/config/showcase';

import { useT } from '@/i18n/provider';
import { messages } from '@/messages/succession.messages';
import { vaultHref } from '@/routes';
import { NavLink } from '@/shell/nav-link';
import { confirmShowcase, readerOf, type ShowcaseCheck } from './confirm';

/** The check of the build's showcase: the SDK's chain reads in the app, a stand-in in the unit tests. */
export type CheckShowcase = (s: Showcase) => Promise<ShowcaseCheck>;

/** `0x1E21…dF56`: the footer's form; /proof/'s section and the vault page that Verify opens show it in full. */
export function shortAddress(a: string): string {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

/**
 * The DeWEB build is the circuit's own site; the vercel build is the main site, which has a copy there. The literal,
 * not IS_VERCEL: the minifier folds it, so each build keeps only its own branch.
 */
const SELF = process.env.NEXT_PUBLIC_TARGET !== 'vercel';

/**
 * The confirmation, read once per page and shared by the footer and /proof/ (one cache entry per vault). Null while it
 * reads, and for good after a failed read: the page then says nothing about the site's succession.
 */
function useShowcaseCheck(showcase: Showcase, check?: CheckShowcase): ShowcaseCheck | null {
  const client = useQueryClient();
  const { crossCheck } = useChainSettings();
  const [result, setResult] = useState<ShowcaseCheck | null>(null);
  useEffect(() => {
    let live = true;
    client
      .fetchQuery({
        queryKey: [...chainKeys.all(CHAIN_ID), 'showcase', showcase.vault.toLowerCase(), crossCheck ? 'cross' : 'own'],
        queryFn: async (): Promise<ShowcaseCheck> =>
          check ? check(showcase) : confirmShowcase(readerOf((await sdkFor(client, crossCheck)).atro), showcase, SELF),
        staleTime: Number.POSITIVE_INFINITY,
        retry: false,
      })
      .then(
        (r) => {
          if (live) setResult(r);
        },
        () => {
          if (live) setResult({ confirmed: false, miss: 'unreadable' });
        },
      );
    return () => {
      live = false;
    };
  }, [client, crossCheck, showcase, check]);
  return result;
}

const LINK = 'text-thread underline decoration-thread/40 underline-offset-4 hover:decoration-thread';

/**
 * The footer's line, which also opens /proof/'s section. `self`: this page is served from the circuit's container
 * (the DeWEB build); else it is the main site, which has a copy there. Verify opens the vault's page, where the chain
 * shows the vault, its thread and the circuit NFT among its assets.
 */
export function SuccessionLine({
  showcase,
  self,
  className,
}: {
  showcase: Showcase;
  self: boolean;
  className?: string;
}) {
  const t = useT(messages);
  const [before, after] = t('vaultLine').split('{vault}');
  const [rule, end] = after.split('{erc}');
  return (
    <p data-testid="succession-line" className={className}>
      {t(self ? 'selfLine' : 'copyLine', { id: showcase.tokenId })} {before}
      <span translate="no" className="font-mono">
        {shortAddress(showcase.vault)}
      </span>
      {rule}
      <span className="whitespace-nowrap">(ERC-6551)</span>
      {end}{' '}
      <NavLink href={vaultHref(showcase.vault)} prefetch={false} className={LINK}>
        {t('verify')}
      </NavLink>
    </p>
  );
}

const FACTS = ['factName', 'factContainer', 'factVault'] as const;

/**
 * /proof/'s section: the footer's line, what the vault holds, each fact in full, and the closing line. The addresses
 * are plain Ledger text, not <Address>: its copy button and messages would be copied into this chunk, and the vault
 * page one link away shows both with them.
 */
function SuccessionSection({ showcase, self }: { showcase: Showcase; self: boolean }) {
  const t = useT(messages);
  const values = [showcase.name, showcase.container, showcase.vault];
  return (
    <section
      id="succession"
      data-testid="proof-succession"
      aria-labelledby="proof-succession-title"
      className="flex max-w-3xl scroll-mt-24 flex-col gap-6"
    >
      <h2 id="proof-succession-title" className="font-display text-h2">
        {t('title')}
      </h2>
      <div className="flex flex-col gap-3 text-lead">
        <SuccessionLine showcase={showcase} self={self} />
        <p className="text-ink-muted">{t('custody')}</p>
      </div>
      <dl className="grid gap-x-6 gap-y-2 border-line border-l-2 pl-4 text-small sm:grid-cols-[auto_1fr]">
        {FACTS.map((key, i) => (
          <div key={key} className="contents">
            <dt className="text-ink-muted">{t(key)}</dt>
            <dd translate="no" className="voice-ledger min-w-0 wrap-anywhere">
              {values[i]}
            </dd>
          </div>
        ))}
      </dl>
      <p data-testid="proof-succession-close" className="text-balance font-display text-title">
        {t('closing')}
      </p>
    </section>
  );
}

/**
 * The footer's line or /proof/'s section once the chain confirms the vault; nothing before, and nothing if it does
 * not. The footer's line hangs 1rem below the footer's last row (its `relative` parent), out of the flow, in the room
 * the footer keeps for it in a build with a showcase vault (shell/footer.tsx): it neither lifts the footer of a short
 * page nor makes the page longer (CLS 0).
 */
export function Succession({
  showcase,
  place,
  check,
}: {
  showcase: Showcase;
  place: 'footer' | 'proof';
  check?: CheckShowcase;
}) {
  if (!useShowcaseCheck(showcase, check)?.confirmed) return null;
  return place === 'proof' ? (
    <SuccessionSection showcase={showcase} self={SELF} />
  ) : (
    <div className="absolute inset-x-0 top-[calc(100%+1rem)]">
      <SuccessionLine showcase={showcase} self={SELF} className="max-w-3xl text-pretty text-caption text-ink-muted" />
    </div>
  );
}
