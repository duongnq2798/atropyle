import { Composition } from 'remotion';
import { Chain } from './chain/chain';
import { CHAIN_FRAMES } from './chain/chain-timeline';
import { Loom } from './loom/loom';
import { FPS, FULL, LOOP } from './loom/timeline';

export function Root() {
  return (
    <>
      <Composition
        id="Loom"
        component={Loom}
        defaultProps={{ timing: 'full' as const }}
        durationInFrames={FULL.frames}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="LoomLoop"
        component={Loom}
        defaultProps={{ timing: 'loop' as const }}
        durationInFrames={LOOP.frames}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition id="Chain" component={Chain} durationInFrames={CHAIN_FRAMES} fps={FPS} width={1920} height={1080} />
    </>
  );
}
