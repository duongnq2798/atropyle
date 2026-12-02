import { type Role, rolesOf, type Timeline, timelineOf, type VaultRef, type VaultSnapshot } from '@atropyle/sdk';
import type { Address } from 'viem';
import type { Sdk } from './sdk';

/**
 * One read of a vault. `registered`: the deployment's factory created it, at the snapshot's block (its own
 * `factory()` proves nothing). Only such a vault has a timeline: a contract the factory did not create may name any
 * CPU, and the page shows nothing it says.
 */
export type LoadedVault =
  | { snap: VaultSnapshot; registered: true; timeline: Timeline; fetchedAtMs: number }
  | { snap: VaultSnapshot; registered: false; timeline: null; fetchedAtMs: number };

export type RegisteredVault = Extract<LoadedVault, { registered: true }>;

/**
 * The block, then the snapshot and the registration check at that block together, then (for a registered vault only)
 * the policy engine the vault is bound to. The page waits on every sequential round trip, and a public RPC can take
 * seconds for one, so the rounds are as few as the data allows: the engine of the deployment's own policy (the one
 * every vault of its factory is bound to) is fetched from the start, beside the vault's reads, and is cached by the
 * client. A vault bound to another policy has it read only once the factory has vouched for the vault.
 */
export async function loadVault(sdk: Sdk, vault: Address, nowMs: () => number = Date.now): Promise<LoadedVault> {
  const { atro } = sdk;
  // The same cached engine as engineFor(deployment.cpu, deployment.policyId). A failure here is not this read's: the
  // engineFor below asks again (the client forgets a failed fetch).
  atro.engine().catch(() => {});
  const handle = atro.vault(vault);
  // A failure here is a viem error, not an AtropyleError: it is retried like one (no permanent code), and ErrorBox
  // describes it through the SDK's decoder (tx/impl/describe.ts).
  const blockNumber = await atro.publicClient.getBlockNumber();
  const [snap, registered] = await Promise.all([handle.snapshot({ blockNumber }), handle.registered({ blockNumber })]);
  // Chain time ticks from the moment the snapshot arrived, not from when the engine's netlist did.
  const fetchedAtMs = nowMs();
  if (!registered) return { snap, registered: false, timeline: null, fetchedAtMs };
  const engine = await atro.engineFor(snap.binding.cpu, snap.binding.policyId);
  return { snap, registered: true, timeline: timelineOf(engine, snap), fetchedAtMs };
}

export function rolesIn(snap: VaultSnapshot, account: string | null): Role[] {
  if (!account) return [];
  try {
    return rolesOf(snap, account);
  } catch {
    return [];
  }
}

export function vaultsOf(sdk: Sdk, account: Address): Promise<VaultRef[]> {
  return sdk.atro.vaultsOf(account);
}
