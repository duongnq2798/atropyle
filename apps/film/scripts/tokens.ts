// Writes the light theme's colours (the site's own, from apps/web/src/app/globals.css through the web app's
// scripts/lib/tokens.ts) to src/data/tokens.json, which the Remotion bundle can import. test/data.test.ts fails when
// the file is stale.
import { writeFileSync } from 'node:fs';
import { themeTokens } from '../../web/scripts/lib/tokens';

writeFileSync(
  new URL('../src/data/tokens.json', import.meta.url),
  `${JSON.stringify(themeTokens('light'), null, 2)}\n`,
);
console.log('wrote src/data/tokens.json');
