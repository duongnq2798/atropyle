// npm run deweb:site -- --cpu <addr> --token-id <n> [--showcase-vault <addr>] [--rpc <url>] [--out deployments/deweb.json]
// Read-only. Finds the opened container of circuit <n> on <cpu> and records the site identity, and with
// --showcase-vault the live Atropyle vault that covers the circuit NFT (WOW Pick 5), once the chain confirms it.
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Address, createPublicClient, getAddress, http, isAddress, type PublicClient, parseAbi } from 'viem';
import { DEWEB, findCpuIndex, keyFlagOf, openerAbi, redactHex, registryAbi } from './lib/deweb';
import { makeSite, readSite, writeSite } from './lib/deweb-site';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_OUT = 'deployments/deweb.json';
const posix = (p: string) => p.split(sep).join('/').replaceAll('\\', '/');

class Fail extends Error {
  constructor(
    message: string,
    readonly code = 1,
  ) {
    super(message);
  }
}

function parseArgs(argv: readonly string[], env: NodeJS.ProcessEnv) {
  const o: Record<string, string | undefined> = {
    '--cpu': env.ATRO_CPU,
    '--token-id': env.DEWEB_TOKEN_ID,
    '--showcase-vault': env.DEWEB_SHOWCASE_VAULT,
    '--rpc': 'https://rpc.xlayer.tech',
    '--out': DEFAULT_OUT,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const key = keyFlagOf(a);
    if (key) throw new Fail(`${key}: there is no key mode; deweb:site only reads the chain and writes a file`, 2);
    if (!(a in o)) throw new Fail(`unknown argument: ${redactHex(a)}`, 2);
    const v = argv[++i];
    if (!v || v.startsWith('--')) throw new Fail(`${a} needs a value`, 2);
    o[a] = v;
  }
  const cpu = o['--cpu'] ?? '';
  const token = o['--token-id'] ?? '';
  if (!isAddress(cpu, { strict: false })) {
    throw new Fail(`--cpu is not an address: ${redactHex(cpu) || '(missing)'}`, 2);
  }
  if (!/^[1-9]\d*$/.test(token)) {
    throw new Fail(`--token-id must be a positive integer: ${redactHex(token) || '(missing)'}`, 2);
  }
  const showcase = o['--showcase-vault'];
  if (showcase !== undefined && !isAddress(showcase, { strict: false })) {
    throw new Fail(`--showcase-vault is not an address: ${redactHex(showcase)}`, 2);
  }
  return {
    cpu: getAddress(cpu.toLowerCase()),
    tokenId: BigInt(token),
    showcaseVault: showcase === undefined ? null : getAddress(showcase.toLowerCase()),
    rpcUrl: o['--rpc'] as string,
    out: o['--out'] as string,
  };
}

const vaultAbi = parseAbi([
  'function assets() view returns ((uint8 kind, address token, uint256 id, uint8 heir)[])',
  'function status() view returns ((uint8 state, uint8 pending, uint8 idle, uint64 lastAlive, uint64 lateAt, uint64 alarmAt, uint64 windowEndsAt, uint64 releasedAt, uint64 expiresAt, uint8 inhVotes, address recoveryTarget, address[] recVotes, uint256[] coverage))',
]);
const factoryAbi = parseAbi(['function isVault(address) view returns (bool)']);
/** VaultConfig.Kind.ERC721 (ASSET_KINDS of the SDK). */
const KIND_ERC721 = 1;
/** releasedInherit and releasedRecover (STATE_CODES of the SDK). */
const RELEASED = [5, 7];

/**
 * The showcase vault must be a vault of the Atropyle factory on X Layer, not released and not a Drill (a Drill
 * expires), with the circuit NFT among its assets and covered (the holder still has it and the vault holds the
 * approval). The same rule as the web app's chain read (apps/web/src/succession/confirm.ts).
 */
async function checkShowcase(client: PublicClient, vault: Address, cpu: Address, tokenId: bigint): Promise<void> {
  const deployment = JSON.parse(readFileSync(resolve(ROOT, 'deployments/xlayer.json'), 'utf8')) as { factory: string };
  const factory = getAddress(deployment.factory.toLowerCase());
  const registered = await client.readContract({
    address: factory,
    abi: factoryAbi,
    functionName: 'isVault',
    args: [vault],
  });
  if (!registered) throw new Fail(`--showcase-vault ${vault} is not a vault of the Atropyle factory ${factory}`);
  const [assets, status] = await Promise.all([
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'assets' }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'status' }),
  ]);
  if (RELEASED.includes(status.state)) throw new Fail(`vault ${vault} is already released`);
  if (status.expiresAt !== 0n) throw new Fail(`vault ${vault} is a Drill, which expires: use a real vault`);
  const coverage = status.coverage;
  const i = assets.findIndex(
    (a) => a.kind === KIND_ERC721 && a.token.toLowerCase() === cpu.toLowerCase() && a.id === tokenId,
  );
  if (i < 0) throw new Fail(`vault ${vault} does not list circuit #${tokenId} on ${cpu} among its assets`);
  if (coverage[i] !== 1n) {
    throw new Fail(`vault ${vault} lists circuit #${tokenId}, but cannot move it: approve the vault for it first`);
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2), process.env);
  const client = createPublicClient({ transport: http(args.rpcUrl) });
  const chainId = await client.getChainId();
  if (resolve(ROOT, args.out) === resolve(ROOT, DEFAULT_OUT) && chainId !== DEWEB.chainId) {
    throw new Fail(`${args.rpcUrl} is chain ${chainId}; on a fork, write to another file with --out`, 2);
  }
  const container = await client.readContract({
    address: DEWEB.opener,
    abi: openerAbi,
    functionName: 'accountOf',
    args: [args.cpu, args.tokenId],
  });
  const opened = await client.readContract({
    address: DEWEB.registry,
    abi: registryAbi,
    functionName: 'isOpenedContainer',
    args: [container],
  });
  if (!opened) {
    throw new Fail(
      `circuit #${args.tokenId} on ${args.cpu} has no opened container yet (${container}): open the container first, see docs/deployments.md`,
    );
  }
  const cpuIndex = await findCpuIndex(client, args.cpu);
  // Kept from the file when the flag is absent and the file names the same container, so a rerun never drops it.
  let showcaseVault = args.showcaseVault;
  if (showcaseVault === null) {
    const before = readSite(resolve(ROOT, args.out));
    if (before && before.container === container) showcaseVault = before.showcaseVault;
  }
  if (showcaseVault !== null) await checkShowcase(client as PublicClient, showcaseVault, args.cpu, args.tokenId);
  const site = makeSite({ cpu: args.cpu, cpuIndex, tokenId: args.tokenId, container, showcaseVault });
  writeSite(resolve(ROOT, args.out), site);
  console.log(`Wrote ${posix(args.out)}:`);
  console.log(JSON.stringify(site, null, 2));
  console.log('In Git Bash:');
  console.log(`export DEWEB_CONTAINER=${site.container}`);
  console.log(`export DEWEB_NAME=${site.name}`);
}

try {
  await main();
} catch (e) {
  console.error(redactHex(e instanceof Error ? e.message : String(e)));
  // Not process.exit(): on Windows it can abort in libuv while fetch still holds a keep-alive socket.
  process.exitCode = e instanceof Fail ? e.code : 1;
}
