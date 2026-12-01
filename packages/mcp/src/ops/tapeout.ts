import { type AtropyleClient, decodeError, readTransport } from '@atropyle/sdk';
import type { TapeoutAsset } from '@atropyle/sdk/tapeout';
import { createPublicClient, type PublicClient, type Transport } from 'viem';
import { plural } from './explain';
import type { InspectTapeoutInput } from './inputs';
import { type InspectTapeoutOutput, InspectTapeoutOutputSchema } from './schemas';
import { finish } from './untrusted';
import { operatorHosts } from './verify';

export interface InspectTapeoutHooks {
  /** One transport per independent operator. Defaults to one per group of `operators`. */
  transports?: readonly Transport[];
  /**
   * The URL groups of `transports`, one per operator, for the output (host names only). Without `transports`, the
   * groups read; default deployment.quorumRpcUrls.
   */
  operators?: string[][];
}

/** The sentence every answer carries: what holding the circuit NFT means. */
export const CONTROL_SENTENCE = 'Whoever holds the circuit NFT controls the container (ERC-6551).';

type TapeoutWarning = {
  code: 'CONTAINER_NOT_DEPLOYED' | 'CONTAINER_TOKEN_MISMATCH' | 'FILES_TRUNCATED';
  message: string;
};

function warningsOf(a: TapeoutAsset): TapeoutWarning[] {
  const ws: TapeoutWarning[] = [];
  if (!a.container.deployed) {
    ws.push({
      code: 'CONTAINER_NOT_DEPLOYED',
      message: 'The ERC-6551 account of this circuit has no code yet: it holds nothing until it is deployed.',
    });
  } else if (a.container.tokenMatches === false) {
    ws.push({
      code: 'CONTAINER_TOKEN_MISMATCH',
      message: "The account at the opener's address names another token than this circuit. Do not rely on it.",
    });
  }
  if (a.site.truncated) {
    ws.push({
      code: 'FILES_TRUNCATED',
      message: `The site has ${a.site.fileCount} files; the details of the first ${a.site.files.length} were read.`,
    });
  }
  return ws;
}

const short = (x: string) => `${x.slice(0, 6)}…${x.slice(-4)}`;

function explanationOf(a: TapeoutAsset): string[] {
  const label = a.name ?? `circuit #${a.circuitId} of processor ${a.processor}`;
  const lines = [
    `${label}: circuit #${a.circuitId} on processor ${a.processor}${a.processorIndex === null ? '' : ` (TapeOut factory index ${a.processorIndex})`}, an ERC-721 held by ${a.nft.owner}.`,
    `Its ERC-6551 container is ${a.container.address}${a.container.deployed ? `, whose owner() is ${a.container.owner}` : ', not deployed yet'}. ${CONTROL_SENTENCE}`,
  ];
  if (a.site.opened) {
    const live =
      a.site.nameLive === null
        ? a.site.live
          ? 'its binding is live'
          : 'its binding is not live'
        : a.site.nameLive
          ? `${a.name} is live on DeWEB`
          : `${a.name} is not live on DeWEB`;
    lines.push(
      `The DeWEB SiteRegistry keeps ${plural(a.site.fileCount, 'file')} for it; ${live}${a.site.paidUntil > 0n ? `, paid until ${new Date(Number(a.site.paidUntil) * 1000).toISOString().slice(0, 10)}` : ''}.`,
    );
  } else {
    lines.push('The DeWEB SiteRegistry keeps no site for this container.');
  }
  const held = a.balances.tokens.filter((t) => t.balance > 0n).length;
  lines.push(
    `The container holds ${a.balances.native} wei of native OKB and a balance of ${plural(held, 'listed token')} (amounts in the output).`,
  );
  lines.push(
    `Every read is pinned to block ${a.blockNumber} and answered the same by ${plural(a.operators, 'RPC operator')}.`,
  );
  return lines;
}

function summaryOf(a: TapeoutAsset): string {
  const label = a.name ?? `Circuit #${a.circuitId} of ${short(a.processor)}`;
  const site = a.site.opened ? `a DeWEB site of ${plural(a.site.fileCount, 'file')}` : 'no DeWEB site';
  return `${label} is held by ${a.nft.owner}; its ERC-6551 container ${a.container.address} has ${site}. ${CONTROL_SENTENCE} Read at block ${a.blockNumber} through ${plural(a.operators, 'RPC operator')} that agree.`;
}

/**
 * Inspects a TapeOut circuit as an asset (WOW Pick 5): its owner, its ERC-6551 container, the DeWEB site files in it
 * and the container's balances, through the quorum of the deployment's verification operators. Read-only. File paths,
 * content types and names read from the chain are moved to the untrusted block.
 */
export async function inspectTapeoutAsset(
  atro: AtropyleClient,
  input: InspectTapeoutInput,
  hooks: InspectTapeoutHooks = {},
): Promise<InspectTapeoutOutput> {
  // Loaded on first use: the other tools never need the quorum or the TapeOut reader.
  const [{ quorumTransport }, { readTapeoutAsset }] = await Promise.all([
    import('@atropyle/sdk/verify'),
    import('@atropyle/sdk/tapeout'),
  ]);
  const groups = hooks.operators ?? (hooks.transports ? null : atro.deployment.quorumRpcUrls.map((g) => [...g]));
  const transports = hooks.transports ?? (groups ?? []).map((g) => readTransport(g));
  // Transports given without their URLs (the MCP server's verifyTransports) are named, not guessed.
  const hosts = groups ? operatorHosts(groups) : transports.map((_, i) => [`operator ${i + 1}`]);
  let asset: TapeoutAsset;
  try {
    const client = createPublicClient({
      transport: quorumTransport(transports),
      cacheTime: 0,
      // Never follow an OffchainLookup to a URL a contract chooses.
      ccipRead: false,
    }) as PublicClient;
    asset = await readTapeoutAsset(client, atro.deployment, input.ref, transports.length, {
      ...(input.maxFiles === undefined ? {} : { maxFiles: input.maxFiles }),
      ...(input.tokens === undefined ? {} : { tokens: input.tokens }),
    });
  } catch (e) {
    throw decodeError(e);
  }
  return finish(InspectTapeoutOutputSchema, {
    ...asset,
    operators: hosts,
    rpcs: asset.operators,
    control: CONTROL_SENTENCE,
    explanation: explanationOf(asset),
    summary: summaryOf(asset),
    warnings: warningsOf(asset),
  });
}
