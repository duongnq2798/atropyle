import { useLayoutEffect, useRef } from 'react';
import { comboBitsOf, fillBase, PROOF_BLOCKS, paintRange, proofGrid, readPalette } from '../../../web/src/proof/paint';
import { TOKENS } from '../colors';

/** The proof map of the site (/proof/): 2^26 cases, 1024 × 1024 dots of 64 cases, painted with its own paint.ts. */
export const GRID = proofGrid(comboBitsOf(PROOF_BLOCKS));
const PALETTE = readPalette((token) => TOKENS[token], 'light');

const W = 1920;
const H = 1080;

/**
 * The proof field under a camera: the map after `dots` dot indices of every region are checked (paintRange, in the
 * order the proof runs), drawn `zoom` screen px per dot with its top-left corner at (x, y). Close up, each case dot is
 * a round point; further back the map is drawn as the image it is.
 */
export function FieldCamera({ dots, zoom, x, y }: { dots: number; zoom: number; x: number; y: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new ImageData(GRID.size, GRID.size);
    fillBase(img.data, PALETTE);
    paintRange(img.data, GRID, PALETTE, 0, dots);
    ctx.clearRect(0, 0, W, H);
    const pointAlpha = Math.min(1, Math.max(0, (zoom - 3) / 1.5));
    if (pointAlpha < 1) {
      const off = new OffscreenCanvas(GRID.size, GRID.size);
      off.getContext('2d')?.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = zoom < 1;
      ctx.globalAlpha = 1 - pointAlpha;
      ctx.drawImage(off, x, y, GRID.size * zoom, GRID.size * zoom);
    }
    if (pointAlpha > 0) {
      ctx.globalAlpha = pointAlpha;
      const nx = Math.min(GRID.size, Math.ceil((W - x) / zoom));
      const ny = Math.min(GRID.size, Math.ceil((H - y) / zoom));
      const round = zoom >= 7;
      const r = zoom * 0.36;
      const side = zoom * 0.74;
      const d = img.data;
      for (let gy = 0; gy < ny; gy++) {
        for (let gx = 0; gx < nx; gx++) {
          const i = (gy * GRID.size + gx) * 4;
          ctx.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`;
          const cx = x + (gx + 0.5) * zoom;
          const cy = y + (gy + 0.5) * zoom;
          if (round) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(cx - side / 2, cy - side / 2, side, side);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }, [dots, zoom, x, y]);
  return <canvas ref={ref} width={W} height={H} style={{ position: 'absolute', inset: 0 }} />;
}
