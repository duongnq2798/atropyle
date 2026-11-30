import { notFound } from 'next/navigation';
import witness from '@/content/witness.json';
import { recordView } from '@/home/record';
import { RecordScene } from '@/home/record-scene';

/**
 * Only in builds with ATROPYLE_E2E=1 (next.config.mjs pageExtensions). The home page shows the record only on the
 * witness's own chain (X Layer mainnet), and the e2e build reads the devnet: here the committed witness is shown on
 * its own chain, so test/e2e/nojs.spec.ts can read its final frame and its replay without JavaScript. The file is read
 * as unknown: `{}` (no record, src/home/witness.ts) builds too, and this page is then a 404.
 */
const raw: unknown = witness;
const chainId = (raw as { chainId?: unknown } | null)?.chainId;
const view = recordView(raw, typeof chainId === 'number' ? chainId : 0);

export default function RecordHarness() {
  if (!view) notFound();
  return (
    <div className="story">
      <RecordScene view={view} />
    </div>
  );
}
