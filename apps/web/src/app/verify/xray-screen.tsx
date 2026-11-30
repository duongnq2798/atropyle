'use client';

import { RotateCcw } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useT } from '@/i18n/provider';
import { inOwnTask, lazyChunk, useChunk } from '@/lib/lazy-chunk';
import { messages as common } from '@/messages/common.messages';
import { messages } from '@/messages/xray-shell.messages';
import { ROUTES } from '@/routes';
import { NavLink } from '@/shell/nav-link';
import { ErrorBox } from '@/tx/error-box';
import { Button, buttonClass } from '@/ui/button';
import { CopyButton } from '@/ui/copy-button';
import { Skeleton } from '@/ui/skeleton';
import { VisuallyHidden } from '@/ui/visually-hidden';
import { useDecisionTrace } from '@/verify/hooks';
import { VERIFY_SHELL, type VerifySite } from './verify-report';

/**
 * The X-ray itself (the drawing, the bit table, the sources, the wire values of src/netlist/) loads only for a
 * `#tx=` fragment: /verify/ of a vault never fetches it, and no other page can (WOW Pick 2, the route budgets).
 */
const report = lazyChunk(inOwnTask(() => import('./xray-report')));

/**
 * The hash in short form, as an address is shown (`0x1670 2040 … 5357`): one line at every width, so the frame of the
 * static HTML holds its place. A screen reader reads it whole; the technical details give it in full.
 */
function ShortHash({ hash }: { hash: string }) {
  const g = hash.slice(2).match(/.{4}/g) ?? [];
  return (
    <span className="voice-ledger inline-flex min-w-0 items-center text-ink">
      <span aria-hidden="true" translate="no" data-part="hash" className="whitespace-nowrap">
        <span className="text-ink-muted">0x</span>
        {`${g[0]} ${g[1]} … ${g[14]} ${g[15]}`}
      </span>
      <VisuallyHidden>{hash}</VisuallyHidden>
    </span>
  );
}

/** The X-ray's frame: the question and the transaction it is asked about (a skeleton before the page mounts). */
export function XrayShell({ tx, children }: { tx: string | null; children: ReactNode }) {
  const t = useT(messages);
  return (
    <div data-testid="xray" className={VERIFY_SHELL}>
      <header className="@container flex flex-col gap-4">
        <h1 className="font-display text-h1 text-ink">{t('title')}</h1>
        <div className="flex h-8 items-center gap-2 text-body">
          {tx ? (
            <>
              <ShortHash hash={tx} />
              <CopyButton text={tx} label={t('copyTx')} />
            </>
          ) : (
            <Skeleton className="h-5 w-56" />
          )}
        </div>
      </header>
      {children}
    </div>
  );
}

/** The shape of what comes: the verdict, the drawing, the bit table and the three sources. */
export function XrayLoadingBody() {
  const t = useT(messages);
  return (
    <div data-testid="xray-loading" aria-busy="true" className="flex flex-col gap-6">
      {/* Said in the verdict's box, so a reader sees what the wait is for (a cold trace can take half a minute). */}
      <div className="relative h-36 w-full">
        <Skeleton className="absolute inset-0 h-full w-full rounded-2xl" />
        <p className="relative flex h-full items-center px-5 text-ink-muted text-small sm:px-6">{t('loading')}</p>
      </div>
      <Skeleton className="h-80 w-full rounded-2xl sm:h-auto sm:aspect-[1200/600]" />
      <Skeleton className="h-96 w-full rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
    </div>
  );
}

/** What the policy circuit decided in `tx`: the trace and its checks from the SDK, then the X-ray chunk draws it. */
export function XrayScreen({ tx, site }: { tx: string; site: VerifySite }) {
  const t = useT(messages);
  const q = useDecisionTrace(tx);
  const c = useT(common);
  const [chunkFailed, setChunkFailed] = useState(false);
  const view = useChunk(report, true, () => setChunkFailed(true));
  if (chunkFailed) {
    // The report's code did not load (offline, a new deploy): said in the reader's language; Retry loads the page again.
    return (
      <XrayShell tx={tx}>
        <div
          role="alert"
          data-testid="xray-error"
          className="flex flex-col gap-3 rounded-2xl border border-danger/45 bg-danger/8 p-4"
        >
          <p className="text-pretty text-ink text-small">{t('failed')}</p>
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            onClick={() => window.location.reload()}
            icon={<RotateCcw aria-hidden="true" strokeWidth={1.5} />}
          >
            {c('retry')}
          </Button>
        </div>
      </XrayShell>
    );
  }
  if (q.status === 'error') {
    return (
      <XrayShell tx={tx}>
        <ErrorBox error={q.error} onRetry={q.retry} testId="xray-error" />
      </XrayShell>
    );
  }
  if (q.needsCrossCheck) {
    // DeWEB without the cross-check: no node of the site's own chain traces, and no other one is asked unbidden.
    return (
      <XrayShell tx={tx}>
        <div
          data-testid="xray-needs-crosscheck"
          className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface-1 p-4"
        >
          <p className="text-pretty text-ink text-small">{t('needsCrossCheck')}</p>
          <NavLink
            href={`${ROUTES.status}#status-cross`}
            prefetch={false}
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
          >
            {t('openCrossCheck')}
          </NavLink>
        </div>
      </XrayShell>
    );
  }
  if (!q.result || !view) {
    return (
      <XrayShell tx={tx}>
        <XrayLoadingBody />
      </XrayShell>
    );
  }
  return (
    <XrayShell tx={tx}>
      <view.XrayReport trace={q.result} site={site} />
    </XrayShell>
  );
}
