// Where new cards go when nobody picked a spot. Pure; tested in scripts/test-place-cards.mjs.
import { findSpot, overlaps, type Rect } from "./board-layout";

export const IMAGE_WIDTH = 220;
const GAP = 24;

/** Card size for a picture: a fixed width at the picture's own proportions. Unknown or extreme ones get a sane box. */
export function imageCardSize(width?: number, height?: number): { width: number; height: number } {
  const h = width && height ? Math.round((IMAGE_WIDTH * height) / width) : 160;
  return { width: IMAGE_WIDTH, height: Math.min(520, Math.max(60, h)) };
}

/** Lay a batch of pictures out in columns, filling the shortest first. Spots are relative to the block's corner. */
export function packImages(sizes: { width: number; height: number }[]) {
  const columns = new Array<number>(Math.ceil(Math.sqrt(sizes.length))).fill(0); // each column's height so far
  const spots = sizes.map(({ height }) => {
    const c = columns.indexOf(Math.min(...columns));
    const spot = { x: c * (IMAGE_WIDTH + GAP), y: columns[c] };
    columns[c] += height + GAP;
    return spot;
  });
  return { spots, w: columns.length * (IMAGE_WIDTH + GAP) - GAP, h: Math.max(...columns) - GAP };
}

/** Top-left for a w×h block centred on `center`, or the nearest free spot if something is already there. */
export function spotNear(center: { x: number; y: number }, w: number, h: number, taken: Rect[]): { x: number; y: number } {
  const here = { x: Math.round(center.x - w / 2), y: Math.round(center.y - h / 2), w, h };
  return taken.some((t) => overlaps(here, t)) ? findSpot(taken, here, "right", w, h) : { x: here.x, y: here.y };
}
