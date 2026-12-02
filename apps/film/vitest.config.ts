import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The web app's sources import each other through `@/` (apps/web/tsconfig.json); the film imports a few of them.
const webSrc = fileURLToPath(new URL('../web/src/', import.meta.url));

export default defineConfig({
  resolve: { alias: [{ find: /^@\//, replacement: webSrc }] },
  test: { include: ['test/**/*.test.ts'] },
});
