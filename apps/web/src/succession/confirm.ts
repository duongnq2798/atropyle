import type { AtropyleClient, VaultSnapshot } from '@atropyle/sdk';
import type { Showcase } from '@/config/showcase';
import { sameAddress } from '@/lib/address';

/** Why the page says nothing about the site's own succession: each is a chain read that did not confirm it. */
export type ShowcaseMiss = 'otherChain' | 'notVault' | 'released' | 'drill' | 'noAsset' | 'notCovered' | 'unreadable';

export type ShowcaseCheck = { confirmed: true; snapshot: VaultSnapshot } | { confirmed: false; miss: ShowcaseMiss };

/** The chain reads the check needs: the SDK's in the app, stand-ins in the unit tests. */
export interface ShowcaseReader {
  chainId: number;
  /** factory.isVault: the vault's own binding proves nothing (the SDK's VaultHandle.registered). */
  registered(vault: string): Promise<boolean>;
  snapshot(vault: string): Promise<VaultSnapshot>;
}

export function readerOf(atro: AtropyleClient): ShowcaseReader {
  return {
    chainId: atro.deployment.chainId,
    registered: (vault) => atro.vault(vault).registered(),
    snapshot: (vault) => atro.vault(vault).snapshot(),
  };
}

/**
 * Confirms from the chain what the footer and /proof/ would say: the vault is a vault of this deployment's factory,
 * neither released nor a Drill (which expires), and lists the anchor circuit NFT as an asset it can move right now
 * (coverage 1: the holder still has the NFT and the vault holds the approval, never the NFT). The container is the
 * NFT's ERC-6551 account by construction (opener.accountOf, checked by scripts/deweb-site.ts when it wrote
 * deployments/deweb.json). Any other answer, or a failed read, says nothing.
 */
export async function confirmShowcase(r: ShowcaseReader, s: Showcase): Promise<ShowcaseCheck> {
  if (r.chainId !== s.chainId) return { confirmed: false, miss: 'otherChain' };
  try {
    if (!(await r.registered(s.vault))) return { confirmed: false, miss: 'notVault' };
    const snapshot = await r.snapshot(s.vault);
    const { status, config } = snapshot;
    if (status.state === 'releasedInherit' || status.state === 'releasedRecover') {
      return { confirmed: false, miss: 'released' };
    }
    if (config.drill || status.expiresAt !== null || status.expired) return { confirmed: false, miss: 'drill' };
    const id = BigInt(s.tokenId);
    const asset = status.assets.find(
      (a) => a.asset.kind === 'erc721' && sameAddress(a.asset.token, s.cpu) && a.asset.id === id,
    );
    if (!asset) return { confirmed: false, miss: 'noAsset' };
    if (asset.coverage !== 1n) return { confirmed: false, miss: 'notCovered' };
    return { confirmed: true, snapshot };
  } catch {
    return { confirmed: false, miss: 'unreadable' };
  }
}
