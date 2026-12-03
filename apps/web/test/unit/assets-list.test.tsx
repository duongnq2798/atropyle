import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AssetsList } from '../../src/app/vault/assets-list';
import * as flows from '../../src/flows/impl';
import { renderWithProviders } from '../helpers/render';
import { fixtureSnapshot, fixtureTimeline, PEOPLE } from './fixtures';

describe('the assets list', () => {
  it('sets token names and symbols in the Ledger voice: chain text looks like chain text (§18.2 rule 7)', () => {
    const view = flows.vaultView(fixtureSnapshot(), fixtureTimeline(), PEOPLE.stranger);
    renderWithProviders(<AssetsList view={view} explorer={null} />);
    for (const part of ['name', 'symbol']) {
      const cell = screen.getByTestId(`asset-0-${part}`);
      expect(cell.closest('.voice-ledger'), part).not.toBeNull();
    }
    // The name reads as ink, the symbol beside it as muted.
    expect(screen.getByTestId('asset-0-name').closest('p')).toHaveClass('text-ink');
    expect(screen.getByTestId('asset-0-symbol')).toHaveClass('text-ink-muted');
  });

  it('says in words what the owner still holds and who it goes to, and that the vault holds only a permission', () => {
    const view = flows.vaultView(fixtureSnapshot(), fixtureTimeline(), PEOPLE.stranger);
    renderWithProviders(<AssetsList view={view} explorer={null} heirs={2} />);
    const section = screen.getByTestId('vault-assets');
    expect(section.textContent).toContain('Everything below stays in the owner’s wallet.');
    expect(section.textContent).not.toMatch(/(in|inside) the vault holds|the vault holds (it|them|the)/i);
    // The token: held, split by the shares, and only half of it may move.
    const token = screen.getByTestId('asset-0-plain').textContent ?? '';
    expect(token).toContain('The owner still holds');
    expect(token).toContain('it is split between the heirs by their shares above');
    expect(screen.getByTestId('asset-0').textContent).toContain('only 50% of it');
    // The NFT the owner does not hold right now: nothing of it to pass on, and no destination promised.
    expect(screen.getByTestId('asset-1-plain').textContent).toBe(
      'The owner does not hold it right now, so there is nothing of it to pass on.',
    );
    // The raw facts stay, behind "For engineers": the contract, the token id and the heir's address.
    const tech = screen.getByTestId('asset-1-tech');
    expect(tech.tagName).toBe('DETAILS');
    expect(within(tech).getByText('For engineers')).toBeTruthy();
    expect(tech.textContent).toContain('Token id 2');
    expect(tech.textContent).toContain('Heir 2');
    expect(tech.querySelector(`[data-address="${PEOPLE.nft}"]`)).not.toBeNull();
    expect(tech.querySelector(`[data-address="${PEOPLE.heirB}"]`)).not.toBeNull();
  });

  it("names a circuit NFT of the deployment's processor for what it is, and the heir it goes to", () => {
    const base = fixtureSnapshot();
    const snap = {
      ...base,
      status: {
        ...base.status,
        assets: base.status.assets.map((a) => (a.index === 1 ? { ...a, held: 1n, coverage: 1n } : a)),
      },
    };
    const view = flows.vaultView(snap, fixtureTimeline(), PEOPLE.stranger);
    renderWithProviders(<AssetsList view={view} explorer={null} heirs={2} processor={PEOPLE.nft.toLowerCase()} />);
    expect(screen.getByTestId('asset-1-circuit').textContent).toBe('A TapeOut circuit (#2)');
    expect(screen.getByTestId('asset-1').textContent).toContain(
      'Whoever holds it owns the container that serves a website.',
    );
    expect(screen.getByTestId('asset-1-plain').textContent).toBe(
      'The owner still holds it. If the plan is released, it goes to Heir 2.',
    );
    // An ERC-20 is never a circuit.
    expect(screen.queryByTestId('asset-0-circuit')).toBeNull();
  });

  it('once released, says each asset waits to be delivered; once expired, that it stays with the owner', () => {
    const base = fixtureSnapshot();
    const released = { ...base, status: { ...base.status, state: 'releasedInherit' as const } };
    const r = renderWithProviders(
      <AssetsList view={flows.vaultView(released, fixtureTimeline(), null)} explorer={null} heirs={2} />,
    );
    expect(screen.getByTestId('asset-0-plain').textContent).toContain(
      'The plan is released: it waits for anyone to deliver it to the heirs, by their shares.',
    );
    expect(screen.getByTestId('asset-1-plain').textContent).toBe('It is no longer in the owner’s wallet.');
    r.unmount();
    const expired = { ...base, status: { ...base.status, expired: true } };
    renderWithProviders(<AssetsList view={flows.vaultView(expired, fixtureTimeline(), null)} explorer={null} />);
    expect(screen.getByTestId('asset-0-plain').textContent).toContain(
      'This Drill has ended, so it stays with the owner.',
    );
  });
});
