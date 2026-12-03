'use client';

import type { AssetView, VaultView } from '@/flows/impl/vault-view';
import type { Params } from '@/i18n/core';
import { useT } from '@/i18n/provider';
import { messages } from '@/messages/vault.messages';
import { messages as plain } from '@/messages/vault-plain.messages';
import { Address } from '@/ui/address';
import { Amount } from '@/ui/amount';
import { Banner } from '@/ui/banner';
import { UntrustedText } from '@/ui/untrusted-text';

type P = (key: keyof typeof plain.en, params?: Params) => string;

/** Where the asset goes, in words: to the heir an NFT names, by the shares for a token, or as the vault now stands. */
function whereTo(a: AssetView, view: VaultView, heirs: number, p: P): string {
  const heir = p('heirN', { n: a.heir + 1 });
  const one = a.kind !== 'erc20' || heirs === 1;
  if (view.expired) return p('stays');
  if (view.state === 'releasedRecover') return p('waitRecover');
  if (view.released) return one ? p('waitHeir', { heir }) : p('waitHeirs');
  return one ? p('toHeir', { heir }) : p('toHeirs');
}

/**
 * Each asset in plain sentences: what it is, whether the owner still holds it, and who it goes to. The vault holds
 * none of them, only the owner's approval to move them at the release; the contract address, the token id and the
 * allowance coverage are for engineers, a click away. A circuit NFT of the deployment's TapeOut processor is named
 * for what it is: whoever holds it controls its ERC-6551 container, and so the site in it.
 */
export function AssetsList({
  view,
  explorer,
  heirs = 1,
  processor = null,
}: {
  view: VaultView;
  explorer: string | null;
  /** How many heirs the plan names: one heir receives a whole token balance, more share it. */
  heirs?: number;
  /** The deployment's TapeOut processor: its ERC-721 tokens are circuits. */
  processor?: string | null;
}) {
  const t = useT(messages);
  const p = useT(plain);
  return (
    <section aria-labelledby="vault-assets-title" data-testid="vault-assets" className="flex flex-col gap-4">
      <h2 id="vault-assets-title" className="text-title text-ink">
        {t('assets')}
      </h2>
      <p className="max-w-3xl text-body text-ink-muted">{p('lead')}</p>
      {view.lowCoverage.length > 0 ? (
        <Banner tone="warn" testId="coverage-low">
          {t('coverageLow')}
        </Banner>
      ) : null}
      {view.assets.length === 0 ? (
        <p className="text-body text-ink-muted">{t('noAssets')}</p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface-1">
          {view.assets.map((a) => {
            const circuit =
              a.kind === 'erc721' && processor !== null && a.token.toLowerCase() === processor.toLowerCase();
            return (
              <li
                key={a.index}
                data-testid={`asset-${a.index}`}
                data-coverage={a.percent === null ? '' : String(a.percent)}
                className="flex min-w-0 flex-col gap-2 p-4 sm:p-5"
              >
                {circuit ? (
                  <div className="flex flex-col gap-0.5">
                    <p data-testid={`asset-${a.index}-circuit`} className="text-body font-medium text-ink">
                      {p('circuit', { id: a.id.toString() })}
                    </p>
                    <p className="text-small text-ink-muted">{p('circuitHelp')}</p>
                  </div>
                ) : null}
                {/* Chain text in the Ledger voice (§18.2 rule 7): the name is not the product speaking. */}
                <p className="voice-ledger text-body text-ink break-words">
                  <span data-testid={`asset-${a.index}-name`}>
                    <UntrustedText value={a.info.name} max={32} />
                  </span>{' '}
                  <span data-testid={`asset-${a.index}-symbol`} className="text-ink-muted">
                    <UntrustedText value={a.info.symbol} max={16} />
                  </span>
                  {a.kind !== 'erc20' ? <span className="text-ink-muted"> #{a.id.toString()}</span> : null}
                </p>
                <p data-testid={`asset-${a.index}-plain`} className="text-body text-ink">
                  {a.held === 0n ? (
                    p(view.released ? 'gone' : 'notHeld')
                  ) : (
                    <>
                      {a.kind === 'erc20' ? (
                        <>
                          {p('holds')}{' '}
                          {/* The first Amount of a page that a phone reads: the base-unit value is a tap away (C4). */}
                          <Amount
                            raw={a.held}
                            decimals={a.info.decimals}
                            symbol={a.info.symbol}
                            className="voice-ledger"
                          />
                          .
                        </>
                      ) : (
                        p('holdsIt')
                      )}{' '}
                      {whereTo(a, view, heirs, p)}
                    </>
                  )}
                </p>
                {a.percent !== null && a.percent < 100 ? (
                  <p className="text-small text-ink">{p('partly', { percent: a.percent })}</p>
                ) : null}
                <details data-testid={`asset-${a.index}-tech`} className="text-small text-ink-muted">
                  <summary className="w-fit cursor-pointer rounded-sm underline decoration-line-strong underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-thread">
                    {p('engineers')}
                  </summary>
                  <div className="mt-2 flex flex-col gap-1">
                    <p>{p('contract')}</p>
                    <Address address={a.token} explorer={explorer} size="sm" className="self-start" />
                    {a.kind !== 'erc20' ? (
                      <p className="voice-ledger">{p('tokenId', { id: a.id.toString() })}</p>
                    ) : null}
                    {a.recipient ? (
                      <>
                        <p>{p('heirN', { n: a.heir + 1 })}</p>
                        <Address address={a.recipient} size="sm" className="self-start" />
                      </>
                    ) : null}
                    {a.percent === null ? null : <p>{p('coverage', { percent: a.percent })}</p>}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-caption text-ink-muted">{t('untrustedNote')}</p>
    </section>
  );
}
