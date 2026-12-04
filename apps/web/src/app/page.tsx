import type { Metadata } from 'next';
import { chainIdOf, ENV } from '@/config/env';
import { shareMetadata } from '@/config/share-metadata';
import witness from '@/content/witness.json';
import { AgentBand, CloseScene, CompareBand, NumbersBand, Quiet, TrustBand } from '@/home/bands';
import { FilmBand } from '@/home/film';
import { HomeHero } from '@/home/hero';
import { recordView } from '@/home/record';
import { RecordLink, RecordScene } from '@/home/record-scene';
import { HomeStageIsland } from '@/home/stage-island';
import { WeaveArt } from '@/home/weave-svg';

// The link people post. On vercel its card carries og:url and the large image.
export const metadata: Metadata = shareMetadata(ENV.target, '/');

/** The witness of this build's chain (spec §18.4.3 T7b), or null: no scene and no link to it. */
const record = recordView(witness, chainIdOf(ENV));

/**
 * The home page (spec §18.4.3 Task 7a): the hero (Task 4, 5′), the three numbers under it (the plain-home pass), then
 * the film (vercel plays it, DeWEB links it), then the story along its spine: a quiet paragraph, the stage (Task 6),
 * the two endings of a wallet, another quiet paragraph, the trust band, the agent band and the closing scene. The
 * weave and the bands are server components: the weave's paths and the bands' words are in the HTML and in no script
 * (test/build/home.test.ts). The stage is prerendered whole, and its code loads after the first load
 * (stage-island.tsx). After the trust band, the record (T7b): one real vault on mainnet, from
 * src/content/witness.json, with the hero's link to it.
 */
export default function HomePage() {
  return (
    <>
      <HomeHero art={<WeaveArt />} record={record ? <RecordLink /> : null} />
      <NumbersBand span={record?.span} />
      <FilmBand />
      <div className="story">
        <Quiet k="quiet1" />
        <HomeStageIsland />
        <CompareBand />
        <Quiet k="quiet2" />
        <TrustBand />
        {record ? <RecordScene view={record} /> : null}
        <AgentBand />
        <CloseScene branches={record?.branches} />
      </div>
    </>
  );
}
