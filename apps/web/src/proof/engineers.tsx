'use client';

import type { ReactNode } from 'react';
import { useT } from '@/i18n/provider';
import { messages } from '@/messages/proof.messages';

/** The summary of a fold of /proof/: its native marker, in the muted small voice of secondary text. */
export const FOLD = 'w-fit cursor-pointer rounded-sm text-ink-muted text-small hover:text-ink';

/**
 * "For engineers" (plain-proof): a native disclosure for the hashes, codes and processor words of /proof/, so a reader
 * with no crypto knowledge reads the plain line first and an engineer finds every detail one press away. Its content
 * stays in the document. `open` opens it when the detail is the news, such as a seal that differs.
 */
export function Engineers({ children, open, testId }: { children: ReactNode; open?: boolean; testId?: string }) {
  const t = useT(messages);
  return (
    <details data-testid={testId} open={open || undefined}>
      <summary className={FOLD}>{t('forEngineers')}</summary>
      <div className="mt-3 flex flex-col gap-6">{children}</div>
    </details>
  );
}
