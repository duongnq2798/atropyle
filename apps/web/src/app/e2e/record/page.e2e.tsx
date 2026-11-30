import witness from '@/content/witness.json';
import { recordView } from '@/home/record';
import { RecordScene } from '@/home/record-scene';

/**
 * Only in builds with ATROPYLE_E2E=1 (next.config.mjs pageExtensions). The home page shows the record only on the
 * witness's own chain (X Layer mainnet), and the e2e build reads the devnet: here the committed witness is shown on
 * its own chain, so test/e2e/nojs.spec.ts can read its final frame and its replay without JavaScript.
 */
const view = recordView(witness, witness.chainId);

export default function RecordHarness() {
  if (!view) throw new Error('src/content/witness.json tells no record');
  return (
    <div className="story">
      <RecordScene view={view} />
    </div>
  );
}
