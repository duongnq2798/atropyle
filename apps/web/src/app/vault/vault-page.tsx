'use client';

import type { Role, SendResult } from '@atropyle/sdk';
import { useQueryClient } from '@tanstack/react-query';
import { type ComponentType, type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Address as Addr } from 'viem';
import { CHAIN_ID, useInvalidateVault } from '@/chain/hooks';
import { chainKeys } from '@/chain/keys';
import type { RegisteredVault, Sdk } from '@/chain/types';
import { useSdk } from '@/chain/use-sdk';
import { useVault } from '@/chain/use-vault';
import type { VaultView } from '@/flows/impl/vault-view';
import type { FlowsImpl } from '@/flows/load';
import { useFlows } from '@/flows/use-flows';
import { useT } from '@/i18n/provider';
import { isAddressText } from '@/lib/address';
import { replaceHash, useLocationHash } from '@/lib/hash';
import { useMounted } from '@/lib/use-mounted';
import { messages as labels, ROLE_KEY } from '@/messages/labels.messages';
import { messages } from '@/messages/vault.messages';
import { ErrorBox } from '@/tx/error-box';
import { Address } from '@/ui/address';
import { Banner } from '@/ui/banner';
import { Button } from '@/ui/button';
import { FirstPaint } from '@/ui/first-paint';
import { Skeleton } from '@/ui/skeleton';
import { Tabs } from '@/ui/tabs';
import { TextField } from '@/ui/text-field';
import { useWallet } from '@/wallet/provider';
import { AssetsList } from './assets-list';
import { vaultRefetchMs } from './boundary';
import { GuestView } from './guest';
import { HistoryThread } from './history-thread';
import { GuardianPanel, HeirPanel, OwnerPanel } from './lazy-panels';
import { betweenReads, forgetBefore, type Moved, movedOf } from './moment';
import { StandingLine } from './standing-line';
import { VaultHeader, VaultPlan } from './vault-header';

export type PanelRole = 'owner' | 'guardian' | 'heir';

export interface PanelProps {
  flows: FlowsImpl;
  sdk: Sdk;
  /** A vault the factory created: only such a vault has a timeline, and a page. */
  loaded: RegisteredVault;
  view: VaultView;
  account: Addr;
  /**
   * After a confirmed transaction: reads the vault and its history again. Pass the result: a send that moved the
   * state is told in the header ("Alarm raised at block N").
   */
  onChanged(result?: SendResult): void;
}

const PANEL_ORDER: readonly PanelRole[] = ['owner', 'guardian', 'heir'];

/**
 * One panel per role, a constant of this page (not a registry changed at run time). A role without a panel sees the
 * guest view, with its roles named, and can still poke or distribute like anyone. Every panel loads lazily
 * (lazy-panels.tsx).
 */
const PANELS: Partial<Record<PanelRole, ComponentType<PanelProps>>> = {
  owner: OwnerPanel,
  guardian: GuardianPanel,
  heir: HeirPanel,
};

function panelRoles(roles: readonly Role[]): PanelRole[] {
  return PANEL_ORDER.filter(
    (r) =>
      PANELS[r] !== undefined &&
      (r === 'heir' ? roles.includes('heir') || roles.includes('recoveryTarget') : roles.includes(r)),
  );
}

function Panel({ role, ...p }: PanelProps & { role: PanelRole }) {
  const C = PANELS[role];
  return C ? <C {...p} /> : null;
}

const SHELL = 'mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6 sm:py-14';
/** The standing sentence takes two lines at the text measure on a desktop. */
const LEAD_LINES = ['w-full', 'w-2/3'] as const;

function VaultLoading() {
  const t = useT(messages);
  return (
    <div data-testid="vault-loading" aria-busy="true" className={SHELL}>
      <p className="sr-only">{t('loading')}</p>
      {/* The shape of what comes, in the header's own boxes (vault-header.tsx), so nothing drops when it lands: the
          title row, the sentence and the address at the text measure, the thread across the page column in the
          Thread's 5:1 box, its two countdowns, the Verify and Refresh row; then the cards of the actions and the plan. */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-h1 text-ink">{t('pageTitle')}</h1>
          <Skeleton className="h-7 w-16 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
        <div aria-hidden="true" className="flex w-full max-w-3xl flex-col text-lead">
          {LEAD_LINES.map((w) => (
            <span key={w} className="flex h-[1lh] items-center">
              <Skeleton className={`h-[0.6lh] ${w}`} />
            </span>
          ))}
        </div>
        {/* The address with its avatar and copy button: 54 px on one row. */}
        <Skeleton className="h-[3.375rem] w-80 max-w-full" />
        <div aria-hidden="true" className="flex w-full flex-col gap-3">
          {/* A thin line where the thread runs (the middle of its box), not a slab. */}
          <div data-testid="vault-loading-thread" className="flex aspect-[5/1] w-full items-center">
            <Skeleton className="h-[3px] w-full rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-28 justify-self-end" />
          </div>
        </div>
        <div aria-hidden="true" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Skeleton className="h-8 w-40 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}

/** `initial`: what the hash held when it was not an address, kept in the field so the reader sees what was wrong. */
function OpenVault({ initial }: { initial: string }) {
  const t = useT(messages);
  const [text, setText] = useState(initial);
  const [error, setError] = useState(initial.length > 0);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = text.trim();
    // A same-route hash change goes through replaceHash: a <Link> leaves the reader stale without the Navigation API.
    if (isAddressText(v)) replaceHash(`#${v}`);
    else setError(true);
  };
  return (
    <div data-testid="vault-missing" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6">
      <h1 className="font-display text-h1 text-ink">{t('missingTitle')}</h1>
      <p className="text-lead text-ink-muted">{t('missingBody')}</p>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <TextField
          label={t('openLabel')}
          mono
          value={text}
          autoComplete="off"
          spellCheck={false}
          data-testid="vault-open-input"
          error={error ? t('openInvalid') : undefined}
          className="flex-1"
          onChange={(e) => {
            setText(e.target.value);
            setError(false);
          }}
        />
        <Button type="submit" data-testid="vault-open" className="sm:mt-7">
          {t('open')}
        </Button>
      </form>
    </div>
  );
}

/** Any contract can answer like a vault and name the real factory: nothing it says is shown, nothing is offered. */
function NotRegistered({ vault, explorer }: { vault: Addr; explorer: string | null }) {
  const t = useT(messages);
  return (
    <div data-testid="vault" className={SHELL}>
      <h1 className="font-display text-h1 text-ink">{t('pageTitle')}</h1>
      <Address address={vault} explorer={explorer} copy className="self-start" />
      <Banner tone="error" testId="vault-not-registered" title={t('notRegistered')}>
        {t('notRegisteredHelp')}
      </Banner>
    </div>
  );
}

function useVaultRefresh(vault: Addr) {
  const invalidate = useInvalidateVault();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = useCallback(() => {
    setBusy(true);
    void Promise.all([
      invalidate(vault),
      client.resetQueries({ queryKey: chainKeys.history(CHAIN_ID, vault) }),
    ]).finally(() => setBusy(false));
  }, [invalidate, client, vault]);
  return { busy, run };
}

function VaultScreen({ vault }: { vault: Addr }) {
  const t = useT(messages);
  const l = useT(labels);
  const loaded = useVault(vault, { refetchMs: vaultRefetchMs });
  const sdk = useSdk().data ?? null;
  const flowsQ = useFlows();
  const flows = flowsQ.data ?? null;
  const { wallet } = useWallet();
  const account = wallet?.account ?? null;
  const refresh = useVaultRefresh(vault);
  const [tab, setTab] = useState<string | null>(null);
  const [moved, setMoved] = useState<Moved | null>(null);
  // Changes at or before this block came before a span the page could not see into: never trusted again.
  const blindTo = useRef(-1n);
  // The newest change wins, whichever way it was found (a receipt, or a lookup that resolved late).
  const keepMoved = useCallback((m: Moved) => {
    if (m.block <= blindTo.current) return;
    setMoved((cur) => (cur && cur.block > m.block ? cur : m));
  }, []);
  const forget = useCallback((after: bigint) => {
    if (after > blindTo.current) blindTo.current = after;
    setMoved((cur) => forgetBefore(cur, after));
  }, []);
  const data = loaded.data;
  const view = useMemo(
    () => (flows && data?.registered ? flows.vaultView(data.snap, data.timeline, account) : null),
    [flows, data, account],
  );
  const run = refresh.run;
  const onChanged = useCallback(
    (r?: SendResult) => {
      const m = r ? movedOf(r) : null;
      if (m) keepMoved(m);
      run();
    },
    [run, keepMoved],
  );
  // Spec §18.4.2 T9: a poke by anyone (a keeper, another visitor) is told with its block. Between two consecutive
  // reads (30 s apart at most, 1.5 s after a boundary) a change of state spans a few dozen blocks: one eth_getLogs
  // within deployment.logsBlockRange (100 on X Layer). A larger gap (a tab asleep), a failed lookup or one that finds
  // nothing leaves the page blind to that span: it forgets the changes it saw before it, and the standing sentence and
  // its date tell instead (R4, review fix 1). No cleanup: a newer read must not cancel the lookup of an older change.
  const prevRead = useRef<RegisteredVault | null>(null);
  useEffect(() => {
    if (!data?.registered || !flows || !sdk) return;
    const prev = prevRead.current;
    prevRead.current = data;
    if (!prev) return;
    const from = prev.snap.status;
    const to = data.snap.status;
    const step = betweenReads(from, to, BigInt(sdk.deployment.logsBlockRange));
    if (step === 'none') return;
    if (step === 'blind') {
      forget(from.blockNumber);
      return;
    }
    flows.movedBetween(sdk.atro, vault, from.blockNumber, to.blockNumber).then(
      (m) => (m ? keepMoved(m) : forget(from.blockNumber)),
      () => forget(from.blockNumber),
    );
  }, [data, flows, sdk, vault, keepMoved, forget]);

  if (!data) {
    if (!loaded.error) return <VaultLoading />;
    return (
      <div data-testid="vault" className={SHELL}>
        <h1 className="font-display text-h1 text-ink">{t('pageTitle')}</h1>
        <ErrorBox error={loaded.error} onRetry={() => void loaded.refetch()} testId="vault-error" />
      </div>
    );
  }
  if (!data.registered) return <NotRegistered vault={vault} explorer={sdk?.deployment.explorerUrl ?? null} />;
  if (!flows && flowsQ.error) {
    return (
      <div data-testid="vault" className={SHELL}>
        <h1 className="font-display text-h1 text-ink">{t('pageTitle')}</h1>
        <ErrorBox error={flowsQ.error} onRetry={() => void flowsQ.refetch()} testId="vault-error" />
      </div>
    );
  }
  if (!view || !sdk || !flows) return <VaultLoading />;

  const explorer = sdk.deployment.explorerUrl;
  const roles = account ? panelRoles(view.roles) : [];
  const active = roles.find((r) => r === tab) ?? roles[0] ?? null;
  const panel: PanelProps | null = account ? { flows, sdk, loaded: data, view, account, onChanged } : null;
  return (
    <div data-testid="vault" className={SHELL}>
      {loaded.error ? (
        <ErrorBox error={loaded.error} onRetry={() => void loaded.refetch()} testId="vault-refresh-error" />
      ) : null}
      <VaultHeader
        sdk={sdk}
        loaded={data}
        view={view}
        lead={<StandingLine loaded={data} view={view} />}
        moved={moved}
        refreshing={refresh.busy}
        onRefresh={refresh.run}
      />
      {panel && active ? (
        // Focus lands here when the wallet sheet closes on a connection (GuestView's fallback): the guest heading is gone.
        // scroll-mt keeps its first heading clear of the sticky header when the focus scrolls it into view.
        <section
          aria-label={t('rolePanelLabel')}
          data-role-focus=""
          tabIndex={-1}
          className="flex scroll-mt-24 flex-col gap-6 focus:outline-none"
        >
          {roles.length > 1 ? (
            <Tabs
              testId="vault-roles"
              label={t('rolesLabel')}
              value={active}
              onValueChange={setTab}
              items={roles.map((r) => ({ value: r, label: l(ROLE_KEY[r]), content: <Panel role={r} {...panel} /> }))}
            />
          ) : (
            <Panel role={active} {...panel} />
          )}
        </section>
      ) : (
        <GuestView flows={flows} sdk={sdk} loaded={data} view={view} account={account} onChanged={onChanged} />
      )}
      <VaultPlan snap={data.snap} view={view} explorer={explorer} />
      <AssetsList
        view={view}
        explorer={explorer}
        heirs={data.snap.config.heirs.length}
        processor={sdk.deployment.cpu}
      />
      <HistoryThread flows={flows} sdk={sdk} vault={view.vault} status={data.snap.status} />
    </div>
  );
}

/**
 * `/vault/#<address>`: the hash is read after mount ('' at prerender). The static HTML holds both first paints, the
 * empty state and the skeleton, and the boot script's mark shows the one the hash fits (first-paint.tsx); without
 * JavaScript, the empty state.
 */
export function VaultPage() {
  const hash = useLocationHash();
  const mounted = useMounted();
  const text = mounted ? hash.slice(1).trim() : '';
  const address = mounted && isAddressText(text);
  return (
    <FirstPaint
      mounted={mounted}
      mark="address"
      noScript="empty"
      empty={address ? null : <OpenVault key={text} initial={text} />}
      wait={
        !mounted ? <VaultLoading /> : address ? <VaultScreen key={text.toLowerCase()} vault={text as Addr} /> : null
      }
    />
  );
}
