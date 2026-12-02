import type { VaultStatus } from '@atropyle/sdk';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HistoryEntry, HistoryThread } from '../../src/app/vault/history-thread';
import type { Sdk } from '../../src/chain/types';
import * as flows from '../../src/flows/impl';
import type { HistoryTx } from '../../src/flows/impl/history';
import { renderWithProviders } from '../helpers/render';
import { PEOPLE } from './fixtures';

vi.mock('next/navigation', () => ({ usePathname: () => '/vault/', useRouter: () => ({ push: vi.fn() }) }));

const TX: HistoryTx = {
  hash: `0x${'1'.repeat(64)}`,
  blockNumber: 12n,
  logIndex: 0,
  at: null,
  rows: [{ logIndex: 0, kind: 'alarm', state: 'grace', target: null }],
  decided: [{ from: 'active', to: 'grace' }],
};

describe('a transaction in the history', () => {
  it('says what the circuit decided, as two state badges', () => {
    renderWithProviders(
      <ol>
        <HistoryEntry tx={TX} index={0} explorer={null} />
      </ol>,
    );
    const chip = screen.getByTestId('vault-history-0-decided-0');
    expect(chip.textContent).toContain('Decided by the circuit');
    expect([...chip.querySelectorAll('[data-state]')].map((e) => e.getAttribute('data-state'))).toEqual([
      'active',
      'grace',
    ]);
    expect(screen.getByTestId('vault-history-0').getAttribute('data-kind')).toBe('alarm');
    expect(screen.getByText('block 12')).toBeTruthy();
  });

  it('links a decision to its X-ray on /verify/, gate by gate', () => {
    renderWithProviders(
      <ol>
        <HistoryEntry tx={TX} index={0} explorer={null} />
        <HistoryEntry tx={{ ...TX, hash: `0x${'2'.repeat(64)}`, decided: [] }} index={1} explorer={null} />
      </ol>,
    );
    const link = screen.getByTestId('vault-history-0-xray');
    expect(link).toHaveAttribute('href', `/verify/#tx=${TX.hash}`);
    expect(link).toHaveTextContent('See the decision, gate by gate');
    // A transaction the circuit decided nothing in has nothing to show.
    expect(screen.queryByTestId('vault-history-1-xray')).toBeNull();
  });

  it('in Vietnamese too', () => {
    renderWithProviders(
      <ol>
        <HistoryEntry tx={TX} index={0} explorer={null} />
      </ol>,
      { lang: 'vi' },
    );
    expect(screen.getByTestId('vault-history-0-decided-0').textContent).toContain('Circuit đã quyết');
  });
});

describe('the history section', () => {
  const sdk = { atro: {}, deployment: { explorerUrl: null, factoryBlock: 0n } } as unknown as Sdk;
  // A Drill created at second 1 000 and never checked in since.
  const status = { lastAlive: 1_000n, alarmAt: null, releasedAt: null, expiresAt: 605_800n } as VaultStatus;

  it('keeps focus in the section when "Show recent history" leaves the page', async () => {
    const historyFirst = vi.fn(async () => ({ txs: [TX], fromBlock: 0n, toBlock: 12n, more: false, floor: 0n }));
    renderWithProviders(
      <HistoryThread flows={{ ...flows, historyFirst } as never} sdk={sdk} vault={PEOPLE.vault} status={status} />,
    );
    fireEvent.click(screen.getByTestId('vault-history-load'));
    expect(screen.queryByTestId('vault-history-load')).toBeNull();
    expect(document.activeElement?.id).toBe('vault-history-title');
    await waitFor(() => expect(screen.getByTestId('vault-history-0')).toBeTruthy());
    expect(historyFirst).toHaveBeenCalledWith(
      sdk.atro,
      PEOPLE.vault,
      { lastAlive: 1_000n, alarmAt: null, releasedAt: null, created: 1_000n },
      0n,
    );
    expect(screen.getByTestId('vault-history-end')).toBeTruthy();
    expect(document.activeElement?.id).toBe('vault-history-title');
  });

  it('reads earlier blocks down to the floor the first page found, counts them, and shows each transaction once', async () => {
    const created: HistoryTx = {
      ...TX,
      hash: `0x${'3'.repeat(64)}`,
      blockNumber: 5n,
      rows: [{ logIndex: 0, kind: 'created' }],
    };
    const historyFirst = vi.fn(async () => ({
      txs: [TX, created],
      fromBlock: 10n,
      toBlock: 12n,
      more: true,
      floor: 5n,
    }));
    let finish: () => void = () => {};
    const historyWindow = vi.fn(
      (_a: unknown, _v: unknown, _to: bigint, _floor: bigint, onProgress: (done: number, total: number) => void) =>
        new Promise((resolve) => {
          onProgress(1, 3);
          const between = { ...TX, hash: `0x${'4'.repeat(64)}`, blockNumber: 7n };
          finish = () => resolve({ txs: [between, created], fromBlock: 5n, toBlock: 9n, more: false, floor: 5n });
        }),
    );
    renderWithProviders(
      <HistoryThread
        flows={{ ...flows, historyFirst, historyWindow } as never}
        sdk={sdk}
        vault={PEOPLE.vault}
        status={status}
      />,
    );
    fireEvent.click(screen.getByTestId('vault-history-load'));
    await waitFor(() => expect(screen.getByTestId('vault-history-more')).toBeTruthy());
    expect(screen.getByTestId('vault-history-read')).toHaveTextContent('Every block from 10 on is read.');
    fireEvent.click(screen.getByTestId('vault-history-more'));
    await waitFor(() =>
      expect(screen.getByTestId('vault-history-progress')).toHaveTextContent('1 of 3 block ranges read'),
    );
    expect(historyWindow).toHaveBeenCalledWith(sdk.atro, PEOPLE.vault, 9n, 5n, expect.any(Function));
    finish();
    await waitFor(() => expect(screen.getByTestId('vault-history-end')).toBeTruthy());
    expect(screen.queryByTestId('vault-history-progress')).toBeNull();
    // The window's transaction lands between the latest one and the creation, which shows once.
    expect([0, 1, 2].map((i) => screen.getByTestId(`vault-history-${i}`).getAttribute('data-hash'))).toEqual([
      TX.hash,
      `0x${'4'.repeat(64)}`,
      created.hash,
    ]);
    expect(screen.queryByTestId('vault-history-3')).toBeNull();
    expect(screen.getByTestId('vault-history-2')).toHaveTextContent('The vault was created');
  });
});
