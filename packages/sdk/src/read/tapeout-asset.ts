import { type Address, erc20Abi, getAddress, type Hex, type PublicClient, parseAbi } from 'viem';
import { toAddress } from '../address';
import type { Deployment } from '../deployments/index';
import { AtropyleError, decodeError, isContractAnswer } from '../errors';
import { type Untrusted, untrusted } from '../untrusted';

/**
 * A TapeOut circuit and what it owns (WOW Pick 5): the circuit NFT is an ERC-721 of its processor, its ERC-6551
 * container is an account that the NFT's holder controls, and a DeWEB site is a set of files that the SiteRegistry
 * keeps for that container. Whoever holds the circuit NFT controls the container (ERC-6551), and so the site in it:
 * an Atropyle vault can hand that NFT to an heir. Read-only. Its own entry, `@atropyle/sdk/tapeout`, which the main
 * entry never imports: the web app and every other reader of vaults bundle none of it.
 */

/** DeWEB on X Layer (chain 196): the contracts the gateway at tapekit.org reads, checked 18/11/2026. */
export const DEWEB_XLAYER = {
  chainId: 196,
  /** Zone 2 of the gateway's names is X Layer. */
  zone: 2,
  registry: '0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6',
  binding: '0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9',
  opener: '0x536adD8F30f03b69f6fbF29d425A816A0dC50106',
} as const satisfies Record<string, Address | number>;

/** What the caller names: `4.2.440.tape`, `https://4-2-440.tapekit.org/`, or a processor and a circuit id. */
export type TapeoutAssetRef = string | { processor: string; circuitId: bigint | number | string };

export interface ParsedTapeoutRef {
  kind: 'name' | 'gateway' | 'pair';
  circuitId: bigint;
  /** The processor's index in the TapeOut factory; known from a name or a gateway URL. */
  processorIndex: number | null;
  /** Known from a pair. */
  processor: Address | null;
}

export interface InspectTapeoutOptions {
  /** Files whose details are read (size, type, hash); the paths beyond are counted. Default 100, at most 500. */
  maxFiles?: number;
  /** ERC-20 balances of the container to read besides the deployment's fee tokens. */
  tokens?: readonly string[];
}

export interface TapeoutFile {
  path: Untrusted;
  size: number;
  contentType: Untrusted;
  sha256: Hex;
  updatedAt: number;
  chunkCount: number;
}

export interface TapeoutBalance {
  token: Address;
  symbol: Untrusted;
  decimals: number | null;
  balance: bigint;
}

export interface TapeoutAsset {
  chainId: number;
  blockNumber: bigint;
  /** Independent RPC operators that each answered every read, pinned to blockNumber, the same way. */
  operators: number;
  ref: ParsedTapeoutRef & { input: string };
  processor: Address;
  processorIndex: number | null;
  circuitId: bigint;
  /** The canonical DeWEB name and its gateway URL; null when the processor's index is not known (a pair). */
  name: string | null;
  gatewayUrl: string | null;
  /** The circuit NFT: an ERC-721 of the processor. */
  nft: { owner: Address; name: Untrusted; symbol: Untrusted };
  /** The ERC-6551 account of the NFT, which whoever holds the NFT controls. */
  container: {
    address: Address;
    deployed: boolean;
    /** owner() of the account: the NFT's holder. null until the account is deployed. */
    owner: Address | null;
    /** token() names this processor and circuit on this chain; null until the account is deployed. */
    tokenMatches: boolean | null;
  };
  site: {
    /** The SiteRegistry keeps files for this container (the container was opened through the DeWEB opener). */
    opened: boolean;
    /** DomainBinding: the container has a paid, live binding. */
    live: boolean;
    /** DomainBinding: the canonical name is bound to this container; null without a name. */
    nameLive: boolean | null;
    paidUntil: bigint;
    fallbackPath: Untrusted | null;
    fileCount: number;
    files: TapeoutFile[];
    /** More paths than `maxFiles`: their details were not read. */
    truncated: boolean;
  };
  balances: { native: bigint; tokens: TapeoutBalance[] };
}

const tapeoutFactoryListAbi = parseAbi([
  'function cpuCount() view returns (uint256)',
  'function cpuAt(uint256 index) view returns (address)',
  'function isCPU(address cpu) view returns (bool)',
]);
const erc721Abi = parseAbi(['function ownerOf(uint256 tokenId) view returns (address)']);
const erc6551Abi = parseAbi([
  'function owner() view returns (address)',
  'function token() view returns (uint256 chainId, address tokenContract, uint256 tokenId)',
]);
const openerAbi = parseAbi(['function accountOf(address circuits, uint256 tokenId) view returns (address)']);
const registryAbi = parseAbi([
  'function isOpenedContainer(address container) view returns (bool)',
  'function pathCount(address container) view returns (uint256)',
  'function pathsRange(address container, uint256 start, uint256 count) view returns (string[])',
  'function fileInfo(address container, string path) view returns (uint32 size, string contentType, bytes32 sha256Hash, uint40 updatedAt, uint256 chunkCount)',
  'function fallbackPath(address container) view returns (string)',
]);
const bindingAbi = parseAbi([
  'function isLive(string name, address container) view returns (bool)',
  'function isContainerLive(address container) view returns (bool)',
  'function containerPaidUntil(address container) view returns (uint256)',
]);

const invalid = (message: string, details: Record<string, unknown> = {}) =>
  new AtropyleError('INVALID_OPTIONS', {
    message,
    hint: 'Name a .tape name, a gateway URL, or a processor and a circuit id.',
    details,
  });

const NAME = /^(\d{1,77})\.(\d{1,9})\.(\d{1,9})\.tape$/;
const GATEWAY = /^(\d{1,77})-(\d{1,9})-(\d{1,9})(?:-open)?\.tapekit\.org$/;

function fromParts(kind: 'name' | 'gateway', id: string, zone: string, index: string): ParsedTapeoutRef {
  if (Number(zone) !== DEWEB_XLAYER.zone) {
    throw invalid(`Zone ${zone} is not X Layer: DeWEB names on X Layer read <id>.2.<processor index>.tape.`, { zone });
  }
  const circuitId = BigInt(id);
  if (circuitId === 0n) throw invalid('A circuit id starts at 1.');
  return { kind, circuitId, processorIndex: Number(index), processor: null };
}

/**
 * Reads what the caller names, before any RPC: a canonical name (`4.2.440.tape`, optionally `tape://4.2.440.tape`),
 * a gateway URL (`https://4-2-440.tapekit.org/`, any path), `<processor>:<circuit id>`, or the pair as an object.
 */
export function parseTapeoutRef(ref: TapeoutAssetRef): ParsedTapeoutRef {
  if (typeof ref === 'object' && ref !== null) {
    let circuitId: bigint;
    try {
      circuitId = BigInt(ref.circuitId);
    } catch {
      throw invalid('The circuit id is not an integer.');
    }
    if (circuitId <= 0n) throw invalid('A circuit id starts at 1.');
    return { kind: 'pair', circuitId, processorIndex: null, processor: toAddress(ref.processor, 'processor') };
  }
  if (typeof ref !== 'string') throw invalid('Nothing to inspect.');
  const s = ref.trim();
  const name = NAME.exec(s.replace(/^tape:\/\//i, '').toLowerCase());
  if (name) return fromParts('name', name[1], name[2], name[3]);
  const pair = /^(0x[0-9a-fA-F]{40})[:#/](\d{1,77})$/.exec(s);
  if (pair) return parseTapeoutRef({ processor: pair[1], circuitId: pair[2] });
  let url: URL | null = null;
  try {
    url = /^https?:\/\//i.test(s) ? new URL(s) : null;
  } catch {
    url = null;
  }
  const host = url ? GATEWAY.exec(url.hostname.toLowerCase()) : null;
  if (url?.protocol === 'https:' && host) return fromParts('gateway', host[1], host[2], host[3]);
  throw invalid('Not a .tape name, a tapekit.org gateway URL, or <processor>:<circuit id>.', {
    input: s.slice(0, 100),
  });
}

/** `<id>.2.<index>.tape` and its gateway, as the gateway's config.js names a circuit on X Layer. */
export function tapeoutName(circuitId: bigint, processorIndex: number): { name: string; gatewayUrl: string } {
  const zone = DEWEB_XLAYER.zone;
  return {
    name: `${circuitId}.${zone}.${processorIndex}.tape`,
    gatewayUrl: `https://${circuitId}-${zone}-${processorIndex}.tapekit.org/`,
  };
}

/**
 * symbol() and decimals() of a token, as readTokenInfo of read/tokens.ts reads them (copied, so this entry shares no
 * chunk with the main one): a revert or no answer reads as empty, any RPC failure is rethrown.
 */
async function tokenInfo(
  client: PublicClient,
  token: Address,
  blockNumber: bigint,
  withDecimals: boolean,
): Promise<{ name: Untrusted; symbol: Untrusted; decimals: number | null }> {
  const at = { address: token, abi: erc20Abi, blockNumber } as const;
  const [symbol, name, decimals] = await Promise.allSettled([
    client.readContract({ ...at, functionName: 'symbol' }),
    client.readContract({ ...at, functionName: 'name' }),
    withDecimals ? client.readContract({ ...at, functionName: 'decimals' }) : Promise.resolve(null),
  ]);
  for (const r of [symbol, name, decimals]) {
    if (r.status === 'rejected' && !isContractAnswer(r.reason)) throw decodeError(r.reason);
  }
  const d = decimals.status === 'fulfilled' ? decimals.value : null;
  return {
    symbol: untrusted(symbol.status === 'fulfilled' ? symbol.value : undefined),
    name: untrusted(name.status === 'fulfilled' ? name.value : undefined),
    decimals: typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 36 ? d : null,
  };
}

/** A contract that answers with a revert, not an RPC failure: the latter is rethrown. */
async function orRevert<T>(p: Promise<T>, onRevert: () => never): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (isContractAnswer(e)) onRevert();
    throw decodeError(e);
  }
}

/** Runs `f` over `items`, `width` at a time, in order. */
async function inBatches<T, R>(items: readonly T[], width: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += width) out.push(...(await Promise.all(items.slice(i, i + width).map(f))));
  return out;
}

/**
 * Reads a TapeOut circuit, its ERC-6551 container, the DeWEB site in it and the container's balances, every read
 * pinned to one block. `client` is the quorum client of the verification operators (verify/quorum.ts), so each answer
 * is the same from every operator; `operators` is how many. Chain text (paths, content types, the NFT's name and
 * symbol, token symbols) is Untrusted.
 */
export async function readTapeoutAsset(
  client: PublicClient,
  deployment: Deployment,
  ref: TapeoutAssetRef,
  operators: number,
  o: InspectTapeoutOptions = {},
): Promise<TapeoutAsset> {
  const parsed = parseTapeoutRef(ref);
  const maxFiles = o.maxFiles ?? 100;
  if (!Number.isInteger(maxFiles) || maxFiles < 0 || maxFiles > 500) throw invalid('maxFiles must be 0 to 500.');
  const extra = (o.tokens ?? []).map((t, i) => toAddress(t, `tokens[${i}]`));
  if (deployment.chainId !== DEWEB_XLAYER.chainId || !deployment.tapeout) {
    throw invalid(`TapeOut circuits and DeWEB sites are read on X Layer (chain 196), not chain ${deployment.chainId}.`);
  }
  const factory = deployment.tapeout.factory;
  const blockNumber = await client.getBlockNumber();
  const at = { blockNumber } as const;
  const call = <T>(p: Parameters<PublicClient['readContract']>[0]) =>
    client.readContract({ ...p, ...at } as never) as Promise<T>;

  let processor: Address;
  if (parsed.processor) {
    processor = parsed.processor;
    const isCpu = await call<boolean>({
      address: factory,
      abi: tapeoutFactoryListAbi,
      functionName: 'isCPU',
      args: [processor],
    });
    if (!isCpu) throw invalid(`${processor} is not a processor of the TapeOut factory ${factory}.`, { processor });
  } else {
    const index = parsed.processorIndex as number;
    const count = await call<bigint>({ address: factory, abi: tapeoutFactoryListAbi, functionName: 'cpuCount' });
    if (BigInt(index) >= count) {
      throw invalid(`The TapeOut factory has ${count} processors; there is no index ${index}.`, { index });
    }
    processor = getAddress(
      await call<Address>({
        address: factory,
        abi: tapeoutFactoryListAbi,
        functionName: 'cpuAt',
        args: [BigInt(index)],
      }),
    );
  }
  const id = parsed.circuitId;
  const owner = await orRevert(
    call<Address>({ address: processor, abi: erc721Abi, functionName: 'ownerOf', args: [id] }),
    () => {
      throw invalid(`Circuit #${id} does not exist on processor ${processor}.`, {
        processor,
        circuitId: id.toString(),
      });
    },
  );
  const [nftInfo, containerRaw] = await Promise.all([
    tokenInfo(client, processor, blockNumber, false),
    call<Address>({ address: DEWEB_XLAYER.opener, abi: openerAbi, functionName: 'accountOf', args: [processor, id] }),
  ]);
  const container = getAddress(containerRaw);
  const code = await client.getCode({ address: container, blockNumber });
  const deployed = code !== undefined && code !== '0x';
  let accountOwner: Address | null = null;
  let tokenMatches: boolean | null = null;
  if (deployed) {
    const [o6551, token] = await Promise.all([
      call<Address>({ address: container, abi: erc6551Abi, functionName: 'owner' }),
      call<readonly [bigint, Address, bigint]>({ address: container, abi: erc6551Abi, functionName: 'token' }),
    ]);
    accountOwner = getAddress(o6551);
    tokenMatches =
      token[0] === BigInt(deployment.chainId) && token[1].toLowerCase() === processor.toLowerCase() && token[2] === id;
  }

  const names = parsed.processorIndex === null ? null : tapeoutName(id, parsed.processorIndex);
  const reg = { address: DEWEB_XLAYER.registry, abi: registryAbi } as const;
  const bind = { address: DEWEB_XLAYER.binding, abi: bindingAbi } as const;
  const [opened, live, paidUntil, nameLive] = await Promise.all([
    call<boolean>({ ...reg, functionName: 'isOpenedContainer', args: [container] }),
    call<boolean>({ ...bind, functionName: 'isContainerLive', args: [container] }),
    call<bigint>({ ...bind, functionName: 'containerPaidUntil', args: [container] }),
    names ? call<boolean>({ ...bind, functionName: 'isLive', args: [names.name, container] }) : null,
  ]);

  let fileCount = 0;
  let files: TapeoutFile[] = [];
  let fallback: Untrusted | null = null;
  if (opened) {
    fileCount = Number(await call<bigint>({ ...reg, functionName: 'pathCount', args: [container] }));
    const paths: string[] = [];
    for (let start = 0; start < Math.min(fileCount, maxFiles); start += 200) {
      const n = Math.min(200, Math.min(fileCount, maxFiles) - start);
      paths.push(
        ...(await call<readonly string[]>({
          ...reg,
          functionName: 'pathsRange',
          args: [container, BigInt(start), BigInt(n)],
        })),
      );
    }
    files = await inBatches(paths, 8, async (path) => {
      const [size, contentType, sha256, updatedAt, chunkCount] = await call<
        readonly [number, string, Hex, number, bigint]
      >({ ...reg, functionName: 'fileInfo', args: [container, path] });
      return {
        path: untrusted(path, 200),
        size: Number(size),
        contentType: untrusted(contentType, 100),
        sha256,
        updatedAt: Number(updatedAt),
        chunkCount: Number(chunkCount),
      };
    });
    const fb = await call<string>({ ...reg, functionName: 'fallbackPath', args: [container] });
    fallback = fb === '' ? null : untrusted(fb, 200);
  }

  const tokenList = [...new Set([...deployment.feeTokens, ...extra].map((t) => getAddress(t)))];
  const [native, tokens] = await Promise.all([
    client.getBalance({ address: container, blockNumber }),
    Promise.all(
      tokenList.map(async (token): Promise<TapeoutBalance> => {
        const [info, balance] = await Promise.all([
          tokenInfo(client, token, blockNumber, true),
          call<bigint>({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [container] }),
        ]);
        return { token, symbol: info.symbol, decimals: info.decimals, balance };
      }),
    ),
  ]);

  return {
    chainId: deployment.chainId,
    blockNumber,
    operators,
    ref: { ...parsed, input: typeof ref === 'string' ? ref.trim() : `${parsed.processor}:${id}` },
    processor,
    processorIndex: parsed.processorIndex,
    circuitId: id,
    name: names?.name ?? null,
    gatewayUrl: names?.gatewayUrl ?? null,
    nft: { owner: getAddress(owner), name: nftInfo.name, symbol: nftInfo.symbol },
    container: { address: container, deployed, owner: accountOwner, tokenMatches },
    site: {
      opened,
      live,
      nameLive,
      paidUntil,
      fallbackPath: fallback,
      fileCount,
      files,
      truncated: fileCount > files.length,
    },
    balances: { native, tokens },
  };
}
