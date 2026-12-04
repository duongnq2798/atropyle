import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { type ReactElement, type ReactNode, useEffect, useMemo, useState } from 'react';
import { ChainProvider } from '@/chain/provider';
import { isSiteLang, type Lang, langTag } from '@/i18n/core';
import { LangBridge, LangProvider } from '@/i18n/provider';
import { KVProvider } from '@/lib/kv';
import { KEYS, type KV, memoryKV } from '@/lib/store';
import { ThemeProvider } from '@/theme/provider';
import { WalletProvider } from '@/wallet/provider';
import type { WalletWindow } from '@/wallet/types';

export interface ProviderOptions {
  kv?: KV;
  lang?: Lang;
  queryClient?: QueryClient;
  /** Where wallet discovery looks; the test window by default. */
  win?: WalletWindow;
}

/** No retries and no background refetch, so a test sees exactly the requests it makes. */
export function testQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false }, mutations: { retry: false } },
  });
}

/**
 * Vietnamese is no longer a language of the site (SITE_LANGS in src/i18n/core.ts): no stored choice leads to it. Its
 * strings stay in the message files, and the tests that read them hold this language over the page's own.
 */
function HeldLang({ held, children }: { held: Lang; children: ReactNode }) {
  const [lang, setLang] = useState(held);
  const value = useMemo(() => ({ lang, setLang }), [lang]);
  useEffect(() => {
    document.documentElement.lang = langTag(lang);
  }, [lang]);
  return <LangBridge value={value}>{children}</LangBridge>;
}

/**
 * The providers of every page (shell/providers.tsx) except MotionProvider, which loads its features
 * asynchronously; `m.*` elements still render their first state without it.
 */
export function TestProviders({
  kv,
  queryClient,
  win,
  held,
  children,
}: {
  kv: KV;
  queryClient: QueryClient;
  win?: WalletWindow;
  held?: Lang;
  children: ReactNode;
}) {
  const inner = (
    <ThemeProvider>
      <ChainProvider client={queryClient}>
        <WalletProvider win={win}>{children}</WalletProvider>
      </ChainProvider>
    </ThemeProvider>
  );
  return (
    <KVProvider kv={kv}>
      {held ? <HeldLang held={held}>{inner}</HeldLang> : <LangProvider>{inner}</LangProvider>}
    </KVProvider>
  );
}

/** For `render` and `renderHook`: `{ wrapper }` plus the storage and the query client the test can inspect. */
export function makeWrapper(o: ProviderOptions = {}) {
  const kv = o.kv ?? memoryKV();
  if (o.lang && isSiteLang(o.lang)) kv.set(KEYS.lang, o.lang);
  const held = o.lang && !isSiteLang(o.lang) ? o.lang : undefined;
  const queryClient = o.queryClient ?? testQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestProviders kv={kv} queryClient={queryClient} win={o.win} held={held}>
      {children}
    </TestProviders>
  );
  return { wrapper, kv, queryClient };
}

export function renderWithProviders(ui: ReactElement, o: ProviderOptions = {}) {
  const { wrapper, kv, queryClient } = makeWrapper(o);
  return { ...render(ui, { wrapper }), kv, queryClient };
}
