import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createAtropyle, factoryAbi, getTeam, stateName, vaultAbi } from '@atropyle/sdk';
import {
  type Address,
  custom,
  erc20Abi,
  getAddress,
  type Hex,
  type Log,
  parseAbiItem,
  parseEventLogs,
  type TransactionReceipt,
} from 'viem';
import type { SenderRole, StepKind, Witness, WitnessPayment, WitnessStep } from '../src/home/witness';
import { witnessOf } from '../src/home/witness';

/**
 * Writes src/content/witness.json (spec §18.4.3 Task 7b, R18.6): the life of one vault on X Layer mainnet, read from
 * the chain and nothing else. Read-only: eth_getCode, eth_getLogs, eth_getTransactionByHash,
 * eth_getTransactionReceipt, eth_getBlockByNumber and eth_getTransactionCount through the SDK's public client.
 * Nothing is signed or sent, and no key exists here.
 *
 *   npx tsx scripts/witness.ts --vault 0x… [--from <block>] [--to <block>] [--out <file>]
 *
 * The vault's own logs come from the SDK's history reader (eth_getLogs in windows of logsBlockRange, 100 blocks on the
 * public X Layer RPCs); the owner's approvals of the vault's tokens from the same windows on each token. Every
 * transaction that left one becomes a step: who sent it (getTransaction), its block hash and every log of its
 * receipt (getTransactionReceipt), its block's timestamp. The file is written with JSON.stringify, never a template:
 * bigints as decimal strings, addresses checksummed, a token's name and symbol inside `untrusted`.
 */
const { values } = parseArgs({
  options: {
    vault: { type: 'string' },
    from: { type: 'string' },
    to: { type: 'string' },
    rpc: { type: 'string', default: 'https://rpc.xlayer.tech' },
    out: { type: 'string', default: fileURLToPath(new URL('../src/content/witness.json', import.meta.url)) },
  },
});
if (!values.vault) {
  console.error('witness: --vault <address> is required');
  process.exit(2);
}
/** Blocks read past the release by default, for payments a later distribute() made. */
const AFTER_RELEASE = 600n;
/** A larger range needs --from and --to: each 100 blocks are one eth_getLogs per address. */
const MAX_SPAN = 50_000n;
const APPROVAL = parseAbiItem('event Approval(address indexed owner, address indexed spender, uint256 value)');

/** Pause between two calls, and the longest wait after "over rate limit" before giving up. */
const GAP_MS = 150;
const RETRIES = 8;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let id = 0;
/**
 * One JSON-RPC call at a time, GAP_MS apart, waiting longer after each "over rate limit" (-32016, HTTP 429): the
 * public RPCs throttle a script that reads a few hundred windows and blocks.
 */
const transport = custom({
  async request({ method, params }) {
    for (let attempt = 0; ; attempt++) {
      await sleep(GAP_MS);
      const res = await fetch(values.rpc, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
      });
      const body =
        res.status === 429
          ? null
          : ((await res.json()) as { result?: unknown; error?: { code: number; message: string } });
      const limited = body === null || body.error?.code === -32016 || body.error?.code === -32005;
      if (limited && attempt < RETRIES) {
        await sleep(1000 * 2 ** Math.min(attempt, 4));
        continue;
      }
      if (!body || body.error) throw new Error(`${method}: ${body?.error?.message ?? `HTTP ${res.status}`}`);
      return body.result;
    }
  },
});
const sdk = createAtropyle({ chain: 'xlayer', transport });
const pc = sdk.publicClient;
const d = sdk.deployment;
const vault = getAddress(values.vault);
const handle = sdk.vault(vault);
const head = await pc.getBlockNumber();
const snap = await handle.snapshot({ blockNumber: head });
const owner = getAddress(snap.config.owner);
const guardians = new Set(snap.config.guardians.map((g) => getAddress(g)));
const team = getTeam('xlayer');
const keeper = team.find((m) => m.role === 'keeper')?.address ?? null;
const teamWallets = new Set(team.map((m) => getAddress(m.address)));

/** The first block at which `vault` has code: a binary search over eth_getCode, from the factory's block. */
async function createdBlock(): Promise<bigint> {
  let lo = d.factoryBlock;
  let hi = head;
  if ((await pc.getCode({ address: vault, blockNumber: hi })) === undefined) throw new Error(`${vault} has no code`);
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    const code = await pc.getCode({ address: vault, blockNumber: mid });
    if (code && code !== '0x') hi = mid;
    else lo = mid + 1n;
  }
  return lo;
}

/** The first block whose timestamp is at least `ts`. */
async function blockAt(ts: bigint, from: bigint): Promise<bigint> {
  let lo = from;
  let hi = head;
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    const b = await pc.getBlock({ blockNumber: mid });
    if (b.timestamp >= ts) hi = mid;
    else lo = mid + 1n;
  }
  return lo;
}

const fromBlock = values.from ? BigInt(values.from) : await createdBlock();
const released = snap.status.releasedAt;
async function toBlockOf(): Promise<bigint> {
  if (values.to) return BigInt(values.to);
  if (released === null) return head;
  const b = (await blockAt(released, fromBlock)) + AFTER_RELEASE;
  return b < head ? b : head;
}
const to = await toBlockOf();
if (to - fromBlock > MAX_SPAN) {
  throw new Error(`blocks ${fromBlock} to ${to} are more than ${MAX_SPAN} apart: pass --from and --to`);
}
console.info(`witness: ${vault}, blocks ${fromBlock} to ${to}`);

// The vault's own logs, through the SDK's history reader.
const txs = new Map<Hex, bigint>();
for (const e of await handle.events({ fromBlock, toBlock: to })) txs.set(e.transactionHash, e.blockNumber);
// The owner's approvals of the vault, on each token of the plan, in the deployment's log windows.
const tokens = [...new Set(snap.config.assets.map((a) => getAddress(a.token)))];
const step = BigInt(d.logsBlockRange);
for (const token of tokens) {
  for (let a = fromBlock; a <= to; a += step) {
    const b = a + step - 1n < to ? a + step - 1n : to;
    const logs = await pc.getLogs({
      address: token,
      event: APPROVAL,
      args: { owner, spender: vault },
      fromBlock: a,
      toBlock: b,
    });
    for (const l of logs) if (l.transactionHash) txs.set(l.transactionHash, l.blockNumber ?? a);
  }
}

const roleOf = (sender: Address): SenderRole =>
  sender === owner
    ? 'owner'
    : guardians.has(sender)
      ? 'guardian'
      : keeper !== null && sender === getAddress(keeper)
        ? 'keeper'
        : 'anyone';

/** The step's kind, from the events of its receipt, the strongest first. */
function kindOf(names: Set<string>, approved: boolean): StepKind {
  if (names.has('VaultCreated')) return 'created';
  if (names.has('Released')) return 'released';
  if (names.has('AlarmRaised')) return 'alarm';
  if (names.has('AlarmCancelled')) return 'cancelled';
  if (names.has('Attested')) return 'confirmed';
  if (names.has('Distributed') || names.has('TransferFailed')) return 'delivered';
  if (names.has('Alive')) return 'checkedIn';
  if (approved) return 'approved';
  return 'other';
}

function stepOf(receipt: TransactionReceipt, sender: Address, at: bigint): WitnessStep {
  const logs = receipt.logs as Log[];
  const ours = logs.filter((l) => getAddress(l.address) === vault);
  const vaultEvents = parseEventLogs({ abi: vaultAbi, logs: ours, strict: true });
  const created = parseEventLogs({
    abi: factoryAbi,
    logs: logs.filter((l) => getAddress(l.address) === getAddress(d.factory)),
    eventName: 'VaultCreated',
  }).filter((e) => getAddress(e.args.vault) === vault);
  const approvals = parseEventLogs({
    abi: erc20Abi,
    logs: logs.filter((l) => tokens.includes(getAddress(l.address))),
    eventName: 'Approval',
  }).filter((e) => getAddress(e.args.owner) === owner && getAddress(e.args.spender) === vault);
  const names = new Set<string>([...vaultEvents.map((e) => e.eventName), ...created.map(() => 'VaultCreated')]);
  const fields: Record<string, string> = {};
  const payments: WitnessPayment[] = [];
  for (const e of vaultEvents) {
    if (e.eventName === 'StateChanged') {
      fields.from = stateName(e.args.from);
      fields.to = stateName(e.args.to);
    } else if (e.eventName === 'Distributed') {
      payments.push({
        assetIndex: e.args.assetIndex.toString(10),
        to: getAddress(e.args.to),
        amount: e.args.amountOrId.toString(10),
      });
    } else if (e.eventName === 'TransferFailed') {
      payments.push({ assetIndex: e.args.assetIndex.toString(10), to: getAddress(e.args.to), amount: null });
    }
  }
  const approval = approvals[approvals.length - 1];
  const kind = kindOf(names, approval !== undefined && sender === owner);
  if (kind === 'approved' && approval) {
    fields.token = getAddress(approval.address);
    fields.amount = approval.args.value.toString(10);
  }
  return {
    kind,
    tx: receipt.transactionHash,
    block: receipt.blockNumber.toString(10),
    blockHash: receipt.blockHash,
    at: at.toString(10),
    sender,
    senderRole: roleOf(sender),
    logs: logs.map((l) => ({
      address: getAddress(l.address),
      topics: [...l.topics],
      data: l.data,
      logIndex: String(l.logIndex ?? 0),
    })),
    fields,
    payments,
  };
}

const read: { step: WitnessStep; index: number }[] = [];
const hashes = [...txs.entries()].sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)).map(([h]) => h);
for (const hash of hashes) {
  const [tx, receipt] = await Promise.all([pc.getTransaction({ hash }), pc.getTransactionReceipt({ hash })]);
  if (receipt.status !== 'success') continue;
  const block = await pc.getBlock({ blockNumber: receipt.blockNumber });
  if (block.hash !== receipt.blockHash) throw new Error(`${hash}: the receipt's block hash is not the block's`);
  read.push({ step: stepOf(receipt, getAddress(tx.from), block.timestamp), index: receipt.transactionIndex });
}
// One block can hold two steps: they keep the block's order.
const ordered = read
  .sort((a, b) => Number(BigInt(a.step.block) - BigInt(b.step.block)) || a.index - b.index)
  .map((r) => r.step);
const last = ordered[ordered.length - 1];

const heirs = await Promise.all(
  snap.config.heirs.map(async (h) => ({
    address: getAddress(h.account),
    bps: String(h.bps),
    team: teamWallets.has(getAddress(h.account)),
    txCount: last
      ? String(await pc.getTransactionCount({ address: getAddress(h.account), blockNumber: BigInt(last.block) }))
      : '0',
  })),
);
const assets = snap.status.assets.map((a) => ({
  index: String(a.index),
  token: getAddress(a.token.address),
  decimals: a.token.decimals === null ? null : String(a.token.decimals),
  untrusted: { symbol: a.token.symbol.value, name: a.token.name.value },
}));

const witness: Witness = {
  v: 1,
  chainId: d.chainId,
  vault,
  owner,
  keeper: keeper === null ? null : getAddress(keeper),
  drill: snap.config.drill,
  heirs,
  assets,
  steps: ordered,
  readTo: to.toString(10),
};
if (!witnessOf(witness)) throw new Error('witness: the record does not have the shape of src/home/witness.ts');
writeFileSync(values.out, `${JSON.stringify(witness, null, 2)}\n`);
console.info(`witness: ${ordered.length} steps (${ordered.map((s) => s.kind).join(', ')}) written to ${values.out}`);
