import { readFileSync } from 'node:fs';
import { createAtropyle, parseDeployment, vaultAbi } from '@atropyle/sdk';
import { createPublicClient, createWalletClient, getAbiItem, http } from 'viem';
import { beforeAll, describe, expect, it } from 'vitest';
import { argsOf, commandsOf, SKILL_NAMES, skillFiles } from '../skills-lib';
import { account, cli, DEP, devnet, expectSchema, json, tmp } from './helpers';

/** The poke of the seed that raised the alarm of the Grace vault: a decision of the circuit to explain. */
let decisionTx = '';
beforeAll(async () => {
  const { rpcUrl, vaults } = devnet();
  const logs = await createPublicClient({ transport: http(rpcUrl) }).getLogs({
    address: vaults.grace,
    event: getAbiItem({ abi: vaultAbi, name: 'StateChanged' }),
    fromBlock: 0n,
  });
  decisionTx = logs.find((l) => l.args.from === 0 && l.args.to === 1)?.transactionHash ?? '';
  expect(decisionTx).not.toBe('');
});

async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
  const res = await fetch(devnet().rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  return ((await res.json()) as { result?: unknown }).result;
}

/**
 * Makes <VAULT> move while a `watch` of the skills runs: its owner checks in from an unlocked anvil account. The devnet
 * is reverted afterwards, so the check-in and the block it mines leave nothing behind for the other commands.
 */
async function nudge(): Promise<void> {
  const { rpcUrl, vaults, deployment } = devnet();
  const atro = createAtropyle({
    chain: { ...parseDeployment(deployment), rpcUrls: [rpcUrl], quorumRpcUrls: [[rpcUrl]] },
    builderCode: null,
  });
  const owner = account(1);
  const plan = await atro.vault(vaults.guarded).prepare({ type: 'checkIn' }, { as: owner });
  await atro.send(plan, createWalletClient({ account: owner, chain: atro.chain, transport: http(rpcUrl) }));
}

const values = (): Record<string, string> => ({
  '<OWNER>': account(1),
  '<HEIR_1>': account(2),
  '<HEIR_2>': account(5),
  '<GUARDIAN_1>': account(3),
  '<GUARDIAN_2>': account(4),
  '<NEW_WALLET>': account(6),
  '<VAULT>': devnet().vaults.guarded,
  '<GRACE_VAULT>': devnet().vaults.grace,
  '<TOKEN>': devnet().feeTokens[0],
  '<PLAN_FILE>': 'atropyle.plan.json',
  '<DECISION_TX>': decisionTx,
});
const schemaOf = (args: string[]) => (args[0] === 'plan' ? `plan-${args[1]}` : args[0]);

/**
 * The exit code of every command of the skills on the devnet. A new command must declare its own,
 * so a command that starts to fail (an error envelope also matches the schema) turns this test red.
 * Every command exits 0 except `verify` (3): the devnet CPU is not the TapeOut processor, so the check fails.
 * Keys are the arguments, without the pinned `npx -y atropyle@<version>` prefix (argsOf).
 */
const EXPECTED: Record<string, Record<string, number>> = {
  'atropyle-estate-planning': {
    'doctor --json': 0,
    'plan init --heir <HEIR_1>:70 --heir <HEIR_2>:30 --guardian <GUARDIAN_1> --guardian <GUARDIAN_2> --k 2 --asset erc20:<TOKEN> --owner <OWNER> --drill --json': 0,
    'plan check <PLAN_FILE> --json': 0,
    'simulate --plan <PLAN_FILE> --json': 0,
    'prepare create-vault <PLAN_FILE> --json': 0,
    'vaults <OWNER> --json': 0,
    'status <VAULT> --as <OWNER> --json': 0,
    'verify --vault <VAULT> --json': 3, // the devnet factory's CPU is not the pinned TapeOut processor
    'prepare check-in <VAULT> --as <OWNER> --json': 0,
    'simulate <VAULT> poke --as <HEIR_1> --at +200d --json': 0,
  },
  'atropyle-guardian': {
    'vaults <GUARDIAN_1> --json': 0,
    'verify --vault <VAULT> --json': 3, // the devnet factory's CPU is not the pinned TapeOut processor
    'status <VAULT> --as <GUARDIAN_1> --json': 0,
    'simulate <VAULT> attest-death --as <GUARDIAN_1> --json': 0,
    'prepare attest-death <VAULT> --as <GUARDIAN_1> --json': 0,
    'prepare attest-death <VAULT> --off --as <GUARDIAN_1> --json': 0,
    'prepare vote-recovery <VAULT> --target <NEW_WALLET> --as <GUARDIAN_1> --json': 0,
    'prepare vote-recovery <VAULT> --withdraw --as <GUARDIAN_1> --json': 0,
    'status <GRACE_VAULT> --as <HEIR_1> --json': 0,
    'prepare poke <GRACE_VAULT> --as <HEIR_1> --json': 0,
    'prepare distribute <GRACE_VAULT> --as <HEIR_1> --json': 0,
  },
  'atropyle-heir': {
    'vaults <HEIR_1> --json': 0,
    'verify --vault <VAULT> --json': 3, // the devnet factory's CPU is not the pinned TapeOut processor
    'status <VAULT> --as <HEIR_1> --json': 0,
    'watch <VAULT> --timeout 5m --json': 0,
    'explain-tx <DECISION_TX> --json': 0,
    'prepare poke <GRACE_VAULT> --as <HEIR_1> --json': 0,
    'prepare distribute <GRACE_VAULT> --as <HEIR_1> --json': 0,
  },
};

/** The heir steps of the guardian skill on the grace vault: nothing is due, so the output must say NO_EFFECT. */
const NO_EFFECT = [
  'prepare poke <GRACE_VAULT> --as <HEIR_1> --json',
  'prepare distribute <GRACE_VAULT> --as <HEIR_1> --json',
];

describe.each(SKILL_NAMES)('every command of %s runs on the devnet', (skill) => {
  // One working directory per skill, so `plan init` comes before `plan check`, as in the skill.
  const cwd = tmp();
  const commands = skillFiles(skill).flatMap((f) => commandsOf(readFileSync(f, 'utf8')));
  const expected = EXPECTED[skill] ?? {};

  it('declares an exit code for exactly these commands', () => {
    expect(Object.keys(expected).sort()).toEqual(commands.map(argsOf).sort());
  });

  for (const command of commands) {
    it(command, async () => {
      const v = values();
      const rest = argsOf(command);
      const args = rest.split(/\s+/).map((a) => a.replace(/<[A-Z0-9_]+>/g, (p) => v[p] ?? p));
      const watching = args[0] === 'watch';
      const snapshot = watching ? await rpc('evm_snapshot') : null;
      let r: Awaited<ReturnType<typeof cli>>;
      try {
        let finished = false;
        const run = cli([...args, ...DEP()], { cwd }).finally(() => {
          finished = true;
        });
        // Check in every 2 s until the watch reports, so a slow start cannot miss the only move.
        while (watching && !finished) {
          await new Promise((done) => setTimeout(done, 2000));
          if (!finished) await nudge();
        }
        r = await run;
      } finally {
        if (snapshot !== null) await rpc('evm_revert', [snapshot]);
      }
      const out = json(r);
      if (watching) expect(out, command).toMatchObject({ outcome: 'event', vault: devnet().vaults.guarded });
      expectSchema(schemaOf(args), out);
      expect(r.code, `${command}\n${r.stdout}\n${r.stderr}`).toBe(expected[rest]);
      if (NO_EFFECT.includes(rest)) {
        expect(
          out.warnings.map((w: { code: string }) => w.code),
          command,
        ).toContain('NO_EFFECT');
      }
      if (expected[rest] === 0 || expected[rest] === 3) expect(out.error, command).toBeUndefined();
    });
  }
});
