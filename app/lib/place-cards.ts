// Where new cards go when nobody picked a spot. Pure; tested in scripts/test-place-cards.mjs.
import { findSpot, overlaps, type Rect } from "./board-layout";

export const IMAGE_WIDTH = 220;
const GAP = 24;

/** Card size for a picture: a fixed width at the picture's own proportions. Unknown or extreme ones get a sane box. */
export function imageCardSize(width?: number, height?: number): { width: number; height: number } {
  const h = width && height ? Math.round((IMAGE_WIDTH * height) / width) : 160;
  return { width: IMAGE_WIDTH, height: Math.min(520, Math.max(60, h)) };
}

/** Lay cards out in a wall up to `width` wide, each as high up as it fits. Spots are relative to the wall's corner. */
export function pack(sizes: { w: number; h: number }[], width: number) {
  const placed: Rect[] = [];
  for (const { w, h } of sizes) {
    let best = { x: 0, y: Infinity };
    for (const x of [0, ...placed.map((p) => p.x + p.w + GAP)]) {
      if (x && x + w > width) continue;
      const y = Math.max(0, ...placed.filter((p) => p.x < x + w + GAP && x < p.x + p.w + GAP).map((p) => p.y + p.h + GAP));
      if (y < best.y || (y === best.y && x < best.x)) best = { x, y };
    }
    placed.push({ ...best, w, h });
  }
  return { spots: placed.map(({ x, y }) => ({ x, y })), w: Math.max(...placed.map((p) => p.x + p.w)), h: Math.max(...placed.map((p) => p.y + p.h)) };
}

/** Lay a batch of new pictures out in columns. */
export function packImages(sizes: { width: number; height: number }[]) {
  return pack(sizes.map((s) => ({ w: s.width, h: s.height })), Math.ceil(Math.sqrt(sizes.length)) * (IMAGE_WIDTH + GAP) - GAP);
}

/** Top-left for a w×h block centred on `center`, or the nearest free spot if something is already there. */
export function spotNear(center: { x: number; y: number }, w: number, h: number, taken: Rect[]): { x: number; y: number } {
  const here = { x: Math.round(center.x - w / 2), y: Math.round(center.y - h / 2), w, h };
  return taken.some((t) => overlaps(here, t)) ? findSpot(taken, here, "right", w, h) : { x: here.x, y: here.y };
}
