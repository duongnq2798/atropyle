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
    expect(section.textContent).toContain('These stay in the owner’s wallet until the plan is released.');
    expect(section.textContent).not.toMatch(/(in|inside) the vault holds|the vault holds (it|them|the)/i);
    // The token: held, split by the shares, and only half of it may move.
    const token = screen.getByTestId('asset-0-plain').textContent ?? '';
    expect(token).toContain('The owner still holds');
    expect(token).toContain('If the plan is released, the heirs share it as above.');
    expect(screen.getByTestId('asset-0').textContent).toContain('only 50% of it');
    // The NFT the owner does not hold right now: no destination promised.
    expect(screen.getByTestId('asset-1-plain').textContent).toBe('Not in the owner’s wallet now.');
    // The raw facts stay, behind "For engineers": the contract and the heir's address (the id is in the name line).
    const tech = screen.getByTestId('asset-1-tech');
    expect(tech.tagName).toBe('DETAILS');
    expect(within(tech).getByText('For engineers')).toBeTruthy();
    expect(screen.getByTestId('asset-1').textContent).toContain('#2');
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

  it('once released, says anyone can deliver each asset; once expired, promises no destination', () => {
    const base = fixtureSnapshot();
    const released = { ...base, status: { ...base.status, state: 'releasedInherit' as const } };
    const r = renderWithProviders(
      <AssetsList view={flows.vaultView(released, fixtureTimeline(), null)} explorer={null} heirs={2} />,
    );
    expect(screen.getByTestId('asset-0-plain').textContent).toContain(
      'The plan is released: anyone can now deliver it.',
    );
    expect(screen.getByTestId('asset-1-plain').textContent).toBe('Not in the owner’s wallet now.');
    r.unmount();
    const expired = { ...base, status: { ...base.status, expired: true } };
    renderWithProviders(<AssetsList view={flows.vaultView(expired, fixtureTimeline(), null)} explorer={null} />);
    const held = screen.getByTestId('asset-0-plain').textContent ?? '';
    expect(held).toContain('The owner still holds');
    expect(held).not.toMatch(/released|goes to|share it/);
  });
});
