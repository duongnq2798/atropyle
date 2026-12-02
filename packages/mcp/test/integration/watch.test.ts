import { createAtropyle, parseDeployment } from '@atropyle/sdk';
import Ajv2020 from 'ajv/dist/2020';
import { type Address, createWalletClient, type Hex, http, keccak256, toHex } from 'viem';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAtropyleMcpServer } from '../../src/index';
import { type Connected, connect } from '../helpers/connect';
import { account, devnet } from './env';

/**
 * Three agents, one estate, on the devnet. The owner's side creates a Drill and checks in; the heir's agent watches
 * the vault through the MCP server, sees every move, and has the release explained. Every transaction goes through
 * unlocked anvil accounts; the MCP server itself never signs. The devnet is restored afterwards, because these tests
 * move its clock.
 */

type Tool = Awaited<ReturnType<Connected['client']['listTools']>>['tools'][number];
interface WatchOut {
  outcome: 'event' | 'due' | 'timeout';
  events: { name: string; transactionHash: Hex; args: Record<string, unknown> }[];
  transitions: { from: string; to: string; transactionHash: Hex }[];
  decisionTx: Hex | null;
  status: { state: string; pending: string };
  next: { kind: string } | null;
  resume: { fromBlock: string };
  summary: string;
}

let c: Connected;
let tools: Tool[];
let snapshotId: string;
const ajv = new Ajv2020({ strict: false, allErrors: true });

async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
  const res = await fetch(devnet().rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const body = (await res.json()) as { result?: unknown; error?: { message: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}

const atro = () =>
  createAtropyle({
    chain: { ...parseDeployment(devnet().deployment), rpcUrls: [devnet().rpcUrl], quorumRpcUrls: [[devnet().rpcUrl]] },
    builderCode: null,
  });
/** An unlocked anvil account: eth_sendTransaction, no key anywhere. */
const wallet = (a: Address) =>
  createWalletClient({ account: a, chain: atro().chain, transport: http(devnet().rpcUrl) });

async function call(name: string, args: Record<string, unknown>) {
  const r = await c.client.callTool({ name, arguments: args });
  expect(r.isError ?? false, JSON.stringify(r.content)).toBe(false);
  const { $schema: _s, ...schema } = (tools.find((t) => t.name === name) as Tool).outputSchema as Record<
    string,
    unknown
  >;
  const validate = ajv.compile(schema);
  expect(validate(r.structuredContent), JSON.stringify(validate.errors)).toBe(true);
  return r.structuredContent as Record<string, unknown>;
}

/** Starts a watch, lets it poll once, then makes the vault move. */
async function watchWhile(vault: Address, fromBlock: string | undefined, move: () => Promise<unknown>) {
  const watching = call('atropyle_watch_vault', {
    vault,
    timeout: 60,
    interval: 2,
    ...(fromBlock === undefined ? {} : { fromBlock }),
  });
  await new Promise((r) => setTimeout(r, 1500));
  await move();
  return (await watching) as unknown as WatchOut;
}

beforeAll(async () => {
  snapshotId = (await rpc('evm_snapshot')) as string;
  c = await connect(() =>
    createAtropyleMcpServer({ sdk: { chain: parseDeployment(devnet().deployment), builderCode: null } }),
  );
  tools = (await c.client.listTools()).tools;
});
afterAll(async () => {
  await c.close();
  await rpc('evm_revert', [snapshotId]);
});

describe('an heir agent watches a Drill from creation to release', () => {
  const owner = () => account(1);
  const heir = () => account(6);
  const poker = () => account(7);
  let vault: Address;
  let resume: string;

  it('the owner creates a Drill', async () => {
    const a = atro();
    const plan = a.plan.template('simple', {
      heirs: [{ account: heir() }],
      drill: true,
      assets: [{ kind: 'erc20', token: devnet().feeTokens[0] }],
    });
    const tx = await a.prepare.createVault(plan, {
      owner: owner(),
      drill: true,
      salt: keccak256(toHex('mcp-integration:watch')),
    });
    await a.send(tx, wallet(owner()));
    vault = tx.vault;
    const read = await call('atropyle_get_vault', { vault, as: heir() });
    expect(read.roles).toEqual(['heir']);
  });

  it('sees the owner check in', async () => {
    const a = atro();
    const out = await watchWhile(vault, undefined, async () =>
      a.send(await a.vault(vault).prepare({ type: 'checkIn' }, { as: owner() }), wallet(owner())),
    );
    expect(out.outcome).toBe('event');
    expect(out.events.map((e) => e.name)).toContain('Alive');
    expect(out).toMatchObject({ transitions: [], decisionTx: null, status: { state: 'active' } });
    expect(out.next).toMatchObject({ kind: 'alarm' });
    resume = out.resume.fromBlock;
  });

  it('sees the alarm deadline pass with no transaction at all', async () => {
    // Two missed one-minute periods, then one empty block: only the clock moved.
    const out = await watchWhile(vault, resume, () => rpc('evm_increaseTime', [125]).then(() => rpc('evm_mine')));
    expect(out).toMatchObject({ outcome: 'due', events: [], status: { state: 'active', pending: 'grace' } });
    expect(out.summary).toContain('the policy now allows active -> grace');
    resume = out.resume.fromBlock;
  });

  it('sees the alarm, then the release, and each names the decision to explain', async () => {
    const a = atro();
    const poke = async () => a.send(await a.vault(vault).prepare({ type: 'poke' }, { as: poker() }), wallet(poker()));
    const alarm = await watchWhile(vault, resume, poke);
    expect(alarm).toMatchObject({
      outcome: 'event',
      transitions: [{ from: 'active', to: 'grace' }],
      status: { state: 'grace' },
      next: { kind: 'release' },
    });
    expect(alarm.decisionTx).toBe(alarm.transitions[0].transactionHash);

    const release = await watchWhile(vault, alarm.resume.fromBlock, async () => {
      await rpc('evm_increaseTime', [125]);
      await poke();
    });
    expect(release).toMatchObject({
      outcome: 'event',
      transitions: [{ from: 'grace', to: 'releasedInherit' }],
      status: { state: 'releasedInherit' },
    });
    expect(release.events.map((e) => e.name)).toContain('Released');

    const explained = await call('atropyle_explain_decision', { tx: release.decisionTx as string });
    expect(explained).toMatchObject({ confirmed: true, status: 'success' });
    expect((explained.decisions as Record<string, unknown>[])[0]).toMatchObject({
      vault,
      call: { function: 'poke' },
      state: { name: 'grace' },
      next: { name: 'releasedInherit' },
      out: { release: true },
      verdict: 'confirmed',
    });

    // The heir's own step: distribute is permissionless, prepared for the heir to sign in their own wallet.
    const distribute = await call('atropyle_prepare_action', { vault, action: { type: 'distribute' }, as: heir() });
    expect(distribute.blocked).toBeNull();
    expect((distribute.handoff as { link: string }).link).toContain('#/sign?p=');
  });
});
