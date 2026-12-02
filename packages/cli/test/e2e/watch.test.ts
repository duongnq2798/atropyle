import { describe, expect, it } from 'vitest';
import { cli, DEP, devnet, expectSchema, json } from './helpers';

describe('atropyle watch', () => {
  it('times out quietly on a vault nobody touches, with the next deadline and where to resume', async () => {
    const vault = devnet().vaults.simple;
    const r = await cli(['watch', vault, '--timeout', '2s', '--interval', '2s', '--json', ...DEP()]);
    expect(r.code, r.stdout + r.stderr).toBe(0);
    const out = json(r);
    expectSchema('watch', out);
    expect(out).toMatchObject({ vault, outcome: 'timeout', events: [], decisionTx: null });
    expect(BigInt(out.resume.fromBlock)).toBe(BigInt(out.toBlock) + 1n);
    expect(out.next).toMatchObject({ kind: expect.stringMatching(/^(alarm|release|drillExpiry)$/) });

    const human = await cli(['watch', vault, '--timeout', '2s', '--interval', '2s', ...DEP()]);
    expect(human.code, human.stderr).toBe(0);
    expect(human.stdout).toContain('nothing happened in');
    expect(human.stdout).toContain(`Resume     --from-block ${out.resume.fromBlock}`);
  });

  it('bounds the timeout and the interval: a wrong value is INVALID_OPTIONS, exit 2', async () => {
    const vault = devnet().vaults.simple;
    for (const flags of [
      ['--timeout', '11m'],
      ['--interval', '1s'],
      ['--from-block', 'latest'],
    ]) {
      const r = await cli(['watch', vault, ...flags, '--json', ...DEP()]);
      expect(r.code, flags.join(' ')).toBe(2);
      expect(json(r).error.code).toBe('INVALID_OPTIONS');
    }
  });
});
