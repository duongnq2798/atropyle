// Records, read-only, every JSON-RPC answer readTapeoutAsset needs for one real DeWEB site on X Layer mainnet, from
// both verification operators, into test/unit/fixtures/tapeout-<name>.json. Run after `npm run build -w packages/sdk`:
//   node packages/sdk/test/mainnet/record-tapeout.mjs 1.2.396.tape
// It only reads (eth_chainId, eth_blockNumber, eth_call, eth_getCode, eth_getBalance); nothing is signed or sent.
import { writeFileSync } from 'node:fs';
import { createPublicClient, createTransport, http } from 'viem';
import { getDeployment } from '../../dist/index.js';
import { readTapeoutAsset } from '../../dist/tapeout.js';
import { quorumTransport } from '../../dist/verify.js';

const ref = process.argv[2] ?? '1.2.396.tape';
const OPERATORS = { okx: 'https://rpc.xlayer.tech', drpc: 'https://xlayer.drpc.org' };
const rpc = { okx: [], drpc: [] };

function recording(name, url) {
  const inner = http(url, { retryCount: 2 });
  return (p) => {
    const t = inner(p);
    return createTransport(
      {
        key: name,
        name,
        type: 'recording',
        retryCount: 0,
        request: async ({ method, params }) => {
          const list = params ?? [];
          const result = await t.request({ method, params: list });
          const key = JSON.stringify(list);
          if (!rpc[name].some((e) => e.method === method && JSON.stringify(e.params) === key)) {
            rpc[name].push({ method, params: list, result });
          }
          return result;
        },
      },
      { url },
    );
  };
}

const client = createPublicClient({
  transport: quorumTransport([recording('okx', OPERATORS.okx), recording('drpc', OPERATORS.drpc)]),
  cacheTime: 0,
  ccipRead: false,
});
const asset = await readTapeoutAsset(client, getDeployment('xlayer'), ref, 2);
const out = new URL(`../unit/fixtures/tapeout-${ref.replace(/\.tape$/, '')}.json`, import.meta.url);
writeFileSync(out, `${JSON.stringify({ ref, recordedAt: new Date().toISOString().slice(0, 10), rpc }, null, 1)}\n`);
console.log(
  `${ref}: block ${asset.blockNumber}, ${asset.site.fileCount} files, container ${asset.container.address}, ` +
    `${rpc.okx.length} + ${rpc.drpc.length} answers -> ${out.pathname}`,
);
