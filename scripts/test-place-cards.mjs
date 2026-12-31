// Self-check for where new cards land. Run: npx tsx scripts/test-place-cards.mjs
import assert from "node:assert/strict";
import { imageCardSize, packImages, spotNear } from "../app/lib/place-cards.ts";

assert.deepEqual(imageCardSize(4000, 3000), { width: 220, height: 165 });
assert.deepEqual(imageCardSize(1000, 1), { width: 220, height: 60 });
assert.deepEqual(imageCardSize(1, 1000), { width: 220, height: 520 });
assert.deepEqual(imageCardSize(), { width: 220, height: 160 });

const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
for (let n = 1; n <= 30; n++) {
  const sizes = Array.from({ length: n }, (_, i) => imageCardSize(100, 40 + ((i * 67) % 200)));
  const { spots, w, h } = packImages(sizes);
  const rects = spots.map((s, i) => ({ ...s, w: sizes[i].width, h: sizes[i].height }));
  rects.forEach((r, i) => {
    assert.ok(r.x + r.w <= w && r.y + r.h <= h, `inside the block: ${n}/${i}`);
    rects.slice(i + 1).forEach((q) => assert.ok(!hit(r, q), `no overlap: ${n}/${i}`));
  });
}

const card = { x: -90, y: -35, w: 180, h: 70 };
assert.deepEqual(spotNear({ x: 0, y: 0 }, 180, 70, []), { x: -90, y: -35 });
const taken = [card];
for (let i = 0; i < 12; i++) {
  const s = { ...spotNear({ x: 0, y: 0 }, 180, 70, taken), w: 180, h: 70 };
  assert.ok(!taken.some((t) => hit(s, t)), `card ${i} covers another`);
  taken.push(s);
}
console.log("place cards: all passed");
