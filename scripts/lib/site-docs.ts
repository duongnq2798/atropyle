import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOCS_BASE_URL, ERROR_CODES, ERROR_INFO, errorDocsUrl, VERSION } from '../../packages/sdk/src/index';

/** The CLI's JSON schemas; their $id points at DOCS_BASE_URL/schemas/<name>.json (packages/cli/scripts/gen-schemas.ts). */
export const SCHEMAS_DIR = join(import.meta.dirname, '..', '..', 'packages', 'cli', 'schemas');
/** The site's own Latin faces (apps/web/src/fonts), copied under docs/assets/fonts: no font from another origin. */
const FONTS_DIR = join(import.meta.dirname, '..', '..', 'apps', 'web', 'src', 'fonts', 'files');
const FONTS = {
  'fraunces.woff2': 'fraunces-latin-standard-normal.woff2',
  'inter.woff2': 'inter-latin-wght-normal.woff2',
  'mono.woff2': 'jetbrains-mono-latin-wght-normal.woff2',
} as const;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
/** Escaped, with `code` spans as <code>. The texts are the SDK's own, never chain data. */
const inline = (s: string) => escapeHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>');

/**
 * What each CLI schema describes, by file: the docs home lists them with these words. A new schema without a line here
 * fails test/site/site-docs.test.ts.
 */
export const SCHEMA_NOTES: Readonly<Record<string, string>> = {
  'doctor.json': 'Node.js, every RPC, the chain ID, latency and the integrity of the deployment.',
  'error.json': 'Every failure: a code, a message, a hint and the link to its entry on this site.',
  'explain-tx.json': 'What the circuit decided in a mined transaction: its 23 input bits and the state change.',
  'inspect-tapeout.json': 'A TapeOut circuit as an asset: its NFT, its ERC-6551 container, its DeWEB files.',
  'plan-check.json': 'A plan file checked: its tokens on chain and the current fee.',
  'plan-init.json': 'A new atropyle.plan.json, written from flags.',
  'prepare.json': 'Transactions prepared and simulated, ready for your own wallet. Nothing is signed.',
  'simulate.json': 'What an action would do now or later, or the timeline of a plan file.',
  'status.json': 'A vault: its state, deadlines, timeline, coverage and roles.',
  'vaults.json': 'The vaults where an account is the owner, an heir or a guardian.',
  'verify.json': 'The proof of the circuit over all 67,108,864 inputs, and a vault checked against it.',
  'watch.json': "A vault's next event or deadline, waited for until a timeout.",
};

/** The error reference, grouped by where the error comes from. A code no group names lands in "Other". */
export const ERROR_GROUPS: readonly { id: string; title: string; say: string; codes: readonly string[] }[] = [
  {
    id: 'vault',
    title: 'The vault said no',
    say: 'The contracts refused the call. Nothing was sent, and nothing moved.',
    codes: [
      'NOT_OWNER',
      'NOT_GUARDIAN',
      'ALREADY_RELEASED',
      'DRILL_EXPIRED',
      'INVALID_HEIRS',
      'INVALID_GUARDIANS',
      'INVALID_TIMING',
      'INVALID_ASSETS',
      'INVALID_TARGET',
      'RECOVERY_DISABLED',
      'UNSUPPORTED_FEE_TOKEN',
      'NOT_VAULT',
      'BAD_POLICY_OUTPUT',
      'INSUFFICIENT_GAS',
      'REENTRANCY',
      'ALREADY_INITIALIZED',
      'FEE_TRANSFER_FAILED',
    ],
  },
  {
    id: 'wallet',
    title: 'Your wallet',
    say: 'The wallet is on another network or account, or the signature was declined.',
    codes: ['WRONG_CHAIN', 'WRONG_ACCOUNT', 'USER_REJECTED'],
  },
  {
    id: 'network',
    title: 'The network',
    say: 'Atropyle reads X Layer through more than one RPC, and stops when they fail or disagree.',
    codes: ['RPC_RATE_LIMITED', 'RPC_UNAVAILABLE', 'RPC_DISAGREEMENT', 'QUORUM_UNAVAILABLE'],
  },
  {
    id: 'circuit',
    title: 'The circuit and the deployment',
    say: 'The circuit or the deployed contracts are not the ones this version knows.',
    codes: ['POLICY_MISMATCH', 'POLICY_UNAVAILABLE', 'DEPLOYMENT_MISSING', 'DEPLOYMENT_INVALID'],
  },
  {
    id: 'input',
    title: 'What you passed in',
    say: 'A plan file, an address, an option or a link that does not read.',
    codes: ['PLAN_INVALID', 'INVALID_ADDRESS', 'INVALID_OPTIONS', 'LINK_INVALID'],
  },
  {
    id: 'service',
    title: 'The alert service',
    say: 'The optional email alerts of atropyle.xyz. The vault itself never needs them.',
    codes: ['NOT_FOUND', 'RATE_LIMITED', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_READY'],
  },
];

// Light only, in the Vellum palette of the site (a decision of the maintainer on 26 Nov 2026), with its three faces.
const STYLE = `@font-face{font-family:D;src:url(/docs/assets/fonts/fraunces.woff2)format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:S;src:url(/docs/assets/fonts/inter.woff2)format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:M;src:url(/docs/assets/fonts/mono.woff2)format("woff2");font-weight:100 800;font-display:swap}
:root{color-scheme:only light;--bg:#f6f1e7;--s1:#fffdf8;--s2:#f0eadf;--s3:#e7dfd1;--ink:#16130f;--muted:#5e574c;--line:#ddd3c2;--strong:#80766a;--thread:#86590e;--sans:S,ui-sans-serif,system-ui,sans-serif;--mono:M,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
*{box-sizing:border-box}html{scroll-padding-top:5rem}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 var(--sans);font-feature-settings:"cv11","ss01";-webkit-font-smoothing:antialiased}
a{color:var(--ink);text-decoration:underline;text-decoration-color:var(--strong);text-underline-offset:4px;text-decoration-thickness:1px}
a:hover{text-decoration-color:var(--thread)}a:focus-visible{outline:2px solid var(--thread);outline-offset:2px;border-radius:2px}
code,pre,.mono{font-family:var(--mono);font-variant-ligatures:none;font-variant-numeric:tabular-nums}
code{font-size:.88em;background:var(--s3);padding:.08em .35em;border-radius:4px;white-space:nowrap}
h2 code{background:none;padding:0;font-size:.78em}
.wrap{max-width:62rem;margin:0 auto;padding:0 1rem}
header{position:sticky;top:0;z-index:1;background:var(--bg);border-bottom:1px solid var(--line)}
header .wrap{display:flex;align-items:center;justify-content:space-between;gap:1rem;height:3.75rem}
.brand{display:flex;align-items:center;gap:.5rem;text-decoration:none;font:400 1.35rem/1 D,Georgia,serif;letter-spacing:-.01em}
.brand svg{width:1.6rem;height:1.6rem;color:var(--thread)}
.tag{font:500 .7rem/1 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:.3rem .5rem}
nav{display:flex;gap:1.25rem;font-size:.875rem;white-space:nowrap}nav a{text-decoration:none;color:var(--muted)}nav a:hover,nav a[aria-current]{color:var(--ink)}
main{padding:3.5rem 0 4rem}
.eyebrow{font:500 .75rem/1.4 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 1rem}
h1{font:380 clamp(2.25rem,5vw,3.5rem)/1.06 D,Georgia,serif;letter-spacing:-.02em;margin:0;text-wrap:balance;font-variation-settings:"opsz" 96}
.lead{font-size:clamp(1.06rem,1.6vw,1.2rem);color:var(--muted);max-width:40rem;margin:1.25rem 0 0;text-wrap:pretty}
h2{font:400 clamp(1.5rem,2.6vw,1.9rem)/1.2 D,Georgia,serif;letter-spacing:-.01em;margin:3.5rem 0 .5rem}
h2+p{color:var(--muted);margin:0 0 1.25rem;max-width:40rem}
.grid{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr))}
.card{display:flex;flex-direction:column;gap:.5rem;background:var(--s1);border:1px solid var(--line);border-radius:1rem;padding:1.25rem 1.25rem 1.1rem}
a.card{text-decoration:none;transition:border-color .15s}a.card:hover{border-color:var(--thread)}
.card b{font-weight:600}.card span{color:var(--muted);font-size:.9rem}.card .go{margin-top:auto;color:var(--thread);font-size:.875rem}
pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--ink);color:#f6f1e7;border-radius:.6rem;padding:.8rem 1rem;font-size:.875rem;line-height:1.5}
pre .p{color:#e8b65a;user-select:none}
table{width:100%;border-collapse:collapse;background:var(--s1);border:1px solid var(--line);border-radius:1rem;overflow:hidden;font-size:.925rem}
th,td{text-align:left;vertical-align:top;padding:.75rem 1rem;border-top:1px solid var(--line)}
th{border-top:0;font:500 .72rem/1.4 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);background:var(--s2)}
td:first-child{white-space:nowrap}td:last-child{white-space:nowrap;text-align:right}
.crumb{font-size:.875rem;color:var(--muted);margin:0 0 1.25rem}.crumb a{color:var(--muted)}
.jump{display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fit,minmax(17rem,1fr));margin-top:2.5rem;background:var(--s1);border:1px solid var(--line);border-radius:1rem;padding:1.25rem}
.jump p{margin:0 0 .5rem;font-weight:600;font-size:.9rem}.jump p a{text-decoration:none}
.chips{display:flex;flex-wrap:wrap;gap:.35rem}.chips a{font:500 .72rem/1 var(--mono);text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:.35rem .55rem;color:var(--muted)}
.chips a:hover{border-color:var(--thread);color:var(--ink)}
.codes{display:grid;gap:.75rem}
.codes>section{background:var(--s1);border:1px solid var(--line);border-left:3px solid var(--line);border-radius:.75rem;padding:1rem 1.25rem}
.codes>section:target{border-color:var(--thread);border-left-color:var(--thread);box-shadow:0 0 0 3px rgb(134 89 14/.12)}
.codes>section h3{margin:0 0 .35rem;font:600 .95rem/1.4 var(--mono)}.codes>section h3 a{text-decoration:none}.codes>section h3 a:hover::after{content:" #";color:var(--thread)}
.codes>section p{margin:0}.hint{color:var(--muted);margin-top:.35rem!important}.hint::before{content:"What to do: ";font-weight:600;color:var(--ink)}
footer{border-top:1px solid var(--line);color:var(--muted);font-size:.85rem}footer .wrap{padding-top:1.5rem;padding-bottom:2.5rem;display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;justify-content:space-between}
@media (max-width:40rem){nav{gap:1rem}nav a.wide,.tag{display:none}thead{display:none}table,tbody,tr,td{display:block}tr{border-top:1px solid var(--line)}tr:first-child{border-top:0}td,td:first-child,td:last-child{border:0;padding:.2rem 1rem;text-align:left;white-space:normal}td:first-child{padding-top:.85rem}td:last-child{padding-bottom:.85rem;font-size:.85rem}}
@media (prefers-reduced-motion:reduce){a.card{transition:none}}`;

/** The mark of the site (apps/web/src/app/icon.svg): the thread through the gate. Inline, so it needs no file. */
const MARK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 18c2.5 0 4.5-1 4.5-4v-3a5.5 5.5 0 0 1 11 0v3c0 3 2 4 4.5 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** No script, one hashed inline style, fonts and images from this site only. */
function page(title: string, current: 'home' | 'errors', body: string): string {
  const hash = createHash('sha256').update(STYLE).digest('base64');
  const csp = `default-src 'none'; style-src 'sha256-${hash}'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'`;
  const here = (k: typeof current) => (k === current ? ' aria-current="page"' : '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="only light">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${escapeHtml(title)}</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/docs/assets/fonts/fraunces.woff2" as="font" type="font/woff2" crossorigin>
<style>${STYLE}</style>
</head>
<body>
<header><div class="wrap">
<a class="brand" href="/docs/">${MARK}Atropyle <span class="tag">Docs</span></a>
<nav aria-label="Docs"><a class="wide" href="/docs/"${here('home')}>Start</a><a href="/docs/reference/errors.html"${here('errors')}>Error codes</a><a class="wide" href="/developers/">Developers</a><a href="/">Open the app</a></nav>
</div></header>
<main><div class="wrap">
${body}
</div></main>
<footer><div class="wrap"><span>Zero keys: the SDK, the CLI and the MCP server prepare transactions. You sign them in your own wallet.</span><span>No scripts, trackers or cookies on these pages · v${escapeHtml(VERSION)}</span></div></footer>
</body>
</html>
`;
}

const codeId = (code: string) => code.toLowerCase();

/** One section per SDK error code; its id is the anchor that errorDocsUrl() links to (the code in lower case). */
export function errorsPage(info: Readonly<Record<string, { message: string; hint: string }>> = ERROR_INFO): string {
  const codes = Object.keys(info);
  const named = new Set(ERROR_GROUPS.flatMap((g) => g.codes));
  const groups = [
    ...ERROR_GROUPS.map((g) => ({ ...g, codes: g.codes.filter((c) => c in info) })),
    {
      id: 'other',
      title: 'Other',
      say: 'Anything else. The message says what happened.',
      codes: codes.filter((c) => !named.has(c)),
    },
  ].filter((g) => g.codes.length > 0);
  const section = (code: string) => {
    const e = info[code];
    return `<section id="${codeId(code)}">\n<h3><a href="#${codeId(code)}">${escapeHtml(code)}</a></h3>\n<p>${inline(e.message)}</p>\n<p class="hint">${inline(e.hint)}</p>\n</section>`;
  };
  const jump = groups
    .map(
      (g) =>
        `<div><p><a href="#${g.id}">${escapeHtml(g.title)}</a></p><div class="chips">${g.codes.map((c) => `<a href="#${codeId(c)}">${escapeHtml(c)}</a>`).join('')}</div></div>`,
    )
    .join('\n');
  const body = groups
    .map(
      (g) =>
        `<h2 id="${g.id}">${escapeHtml(g.title)}</h2>\n<p>${escapeHtml(g.say)}</p>\n<div class="codes">\n${g.codes.map(section).join('\n')}\n</div>`,
    )
    .join('\n');
  return page(
    'Error codes · Atropyle docs',
    'errors',
    `<p class="crumb"><a href="/docs/">Docs</a> / Error codes</p>
<p class="eyebrow">Reference · ${codes.length} codes</p>
<h1>Error codes</h1>
<p class="lead">Every error that the Atropyle SDK, CLI and MCP server report has a <code>code</code>, a message and a hint. The JSON output links to its entry here with <code>docsUrl</code>.</p>
<nav class="jump" aria-label="Error codes">
${jump}
</nav>
${body}`,
  );
}

function indexPage(schemas: readonly string[], schemasDir: string): string {
  const rows = schemas
    .map((f) => {
      const id = JSON.parse(readFileSync(join(schemasDir, f), 'utf8')) as { title?: string };
      const command = (id.title ?? f).replace(/ --json$/, '');
      return `<tr><td><code>${escapeHtml(command)}</code></td><td>${escapeHtml(SCHEMA_NOTES[f] ?? '')}</td><td><a href="schemas/${escapeHtml(f)}">${escapeHtml(f)}</a></td></tr>`;
    })
    .join('\n');
  const errors = Object.keys(ERROR_INFO).length;
  return page(
    'Atropyle docs',
    'home',
    `<p class="eyebrow">Docs · v${escapeHtml(VERSION)} · X Layer</p>
<h1>Build on Atropyle without ever holding a key.</h1>
<p class="lead">Read a vault, simulate what happens next, prove the circuit that decides every release, and prepare transactions for the owner's own wallet. From code, from a terminal, or from an AI agent.</p>
<h2>Start in one line</h2>
<p>Each one runs on its own. None asks for a private key.</p>
<div class="grid">
<div class="card"><b>Prove the circuit yourself</b><span>All 67,108,864 inputs, against the processor on X Layer.</span><pre><span class="p">$ </span>npx atropyle verify</pre></div>
<div class="card"><b>Read and prepare from code</b><span>The TypeScript SDK: read, simulate, verify, prepare.</span><pre><span class="p">$ </span>npm install @atropyle/sdk</pre></div>
<div class="card"><b>Give an agent the tools</b><span>The MCP server on stdio. It prepares; the user signs.</span><pre><span class="p">$ </span>npx -y @atropyle/mcp@${escapeHtml(VERSION)}</pre></div>
</div>
<h2>Reference</h2>
<p>What the tools print, and what each failure means.</p>
<div class="grid">
<a class="card" href="reference/errors.html"><b>Error codes</b><span>${errors} codes in ${ERROR_GROUPS.length + 1} groups, each with what to do next.</span><span class="go">Read the codes →</span></a>
<a class="card" href="#schemas"><b>JSON schemas</b><span>${schemas.length} schemas: the shape of every <code>--json</code> output of the CLI.</span><span class="go">See the schemas ↓</span></a>
<a class="card" href="/developers/"><b>Developers guide</b><span>The SDK in about 40 lines, the CLI, the MCP server and the skills.</span><span class="go">Open the guide →</span></a>
<a class="card" href="/proof/"><b>The proof</b><span>Every situation a vault can meet, checked in your browser.</span><span class="go">Run the proof →</span></a>
</div>
<h2 id="schemas">JSON schemas of <code>atropyle --json</code></h2>
<p>Every command prints one JSON object with <code>schemaVersion: 1</code>. Each schema's <code>$id</code> is its address here.</p>
<table>
<thead><tr><th scope="col">Command</th><th scope="col">What it prints</th><th scope="col">Schema</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`,
  );
}

/**
 * Writes `docs/` of the production site: the error reference and the CLI schemas, so every URL under DOCS_BASE_URL
 * that the SDK, the CLI or a schema $id names resolves. Returns the paths written, relative to `out`.
 */
export function writeSiteDocs(out: string, schemasDir: string = SCHEMAS_DIR): string[] {
  const docs = join(out, 'docs');
  mkdirSync(join(docs, 'reference'), { recursive: true });
  mkdirSync(join(docs, 'schemas'), { recursive: true });
  writeFileSync(join(docs, 'reference', 'errors.html'), errorsPage());
  const schemas = readdirSync(schemasDir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  for (const f of schemas) cpSync(join(schemasDir, f), join(docs, 'schemas', f));
  mkdirSync(join(docs, 'assets', 'fonts'), { recursive: true });
  for (const [to, from] of Object.entries(FONTS)) cpSync(join(FONTS_DIR, from), join(docs, 'assets', 'fonts', to));
  writeFileSync(join(docs, 'index.html'), indexPage(schemas, schemasDir));
  return [
    'docs/index.html',
    'docs/reference/errors.html',
    ...schemas.map((f) => `docs/schemas/${f}`),
    ...Object.keys(FONTS).map((f) => `docs/assets/fonts/${f}`),
  ];
}

/** Where DOCS_BASE_URL lives; the vercel target serves it at the root of its domain. */
export const DOCS_ORIGIN = new URL(DOCS_BASE_URL).origin;

/**
 * Every file under DOCS_BASE_URL that something outside the site links to, relative to the site root: the docs home
 * (docsHome), the error reference (errorDocsUrl, the docsUrl of every SDK error) and the $id of every CLI schema. Read
 * from those sources, so a new schema or a moved page fails site:check instead of a reader's link.
 */
export function referencedDocsPaths(schemasDir: string = SCHEMAS_DIR): string[] {
  const base = `${DOCS_BASE_URL}/`;
  const urls = [base, ...ERROR_CODES.map((code) => errorDocsUrl(code))];
  const schemas = readdirSync(schemasDir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  for (const f of schemas) {
    const id = (JSON.parse(readFileSync(join(schemasDir, f), 'utf8')) as { $id?: unknown }).$id;
    if (typeof id !== 'string' || !id.startsWith(base)) throw new Error(`${f}: its $id is not under ${base}`);
    urls.push(id);
  }
  const paths = urls.map((u) => {
    const p = new URL(u).pathname.replace(/^\/+/, '');
    return p.endsWith('/') ? `${p}index.html` : p;
  });
  return [...new Set(paths)];
}

/** The anchor of every SDK error on the error reference: the fragment of errorDocsUrl. */
export const errorAnchors = (): string[] => ERROR_CODES.map((code) => new URL(errorDocsUrl(code)).hash.slice(1));
