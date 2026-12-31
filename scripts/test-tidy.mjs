// Self-check for "Tidy up". Run: npx tsx scripts/test-tidy.mjs
import assert from "node:assert/strict";
import { tidy } from "../app/lib/tidy.ts";

const card = (id, x, y, w = 220, h = 160) => ({ id, x, y, w, h });
const after = (cards, spots) => cards.map((c) => ({ ...c, ...spots.get(c.id) }));
const noOverlap = (cs, why) => cs.forEach((a, i) => cs.slice(i + 1).forEach((b) =>
  assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `${why}: ${a.id} covers ${b.id}`)));
const span = (cs) => Math.max(...cs.map((c) => c.x + c.w)) - Math.min(...cs.map((c) => c.x));

// A staircase of pictures with some lost 200,000 px away: the board that prompted this.
const stairs = Array.from({ length: 9 }, (_, i) => card(`s${i}`, i * 116, i * 116, 220, 90 + ((i * 53) % 200)));
const lost = Array.from({ length: 5 }, (_, i) => card(`l${i}`, 60000 + i * 30000, 20000 * i));
let cards = [...stairs, ...lost];
let done = after(cards, tidy(cards, []));
noOverlap(done, "stairs");
assert.ok(span(done) < 2500, "lost cards come back");
assert.equal(tidy(done, []).size, 0, "tidying twice changes nothing");

// Rows keep their left-to-right order even when the tops are a little uneven.
cards = [card("a", 0, 12), card("b", 300, 0), card("c", 600, 7)];
done = after(cards, tidy(cards, []));
assert.deepEqual(done.toSorted((p, q) => p.y - q.y || p.x - q.x).map((c) => c.id), ["a", "b", "c"]);

// Linked cards keep their arrangement; a lost one comes back beside them; loose ones don't land on them.
const map = [card("m0", 0, 0), card("m1", 400, -200), card("m2", 400, 200), card("m3", 90000, 0)];
cards = [...map, card("p0", 10, 10), card("p1", 420, -190), card("p2", 5000, 5000)];
done = after(cards, tidy(cards, [["m0", "m1"], ["m0", "m2"], ["m0", "m3"]]));
assert.deepEqual(done.slice(0, 3), map.slice(0, 3));
noOverlap(done, "map");
assert.ok(span(done) < 3000);

// Tidying a selection leaves room for the cards that weren't selected.
const others = [card("o", 100, 100, 400, 400)];
cards = [card("a", 0, 0), card("b", 50, 50), card("c", 300, 300)];
noOverlap([...after(cards, tidy(cards, [], others)), ...others], "selection");

// Mixed sizes, many boards.
for (let seed = 1; seed < 60; seed++) {
  const r = (n) => (Math.imul(seed * 7919 + n * 104729, 2654435761) >>> 0) / 2 ** 32;
  cards = Array.from({ length: 2 + (seed % 25) }, (_, i) => card(`${i}`, r(i) * 3000, r(i + 100) * 2000, 80 + r(i + 200) * 400, 60 + r(i + 300) * 400));
  noOverlap(after(cards, tidy(cards, [])), `seed ${seed}`);
}
assert.equal(tidy([], []).size, 0);
console.log("tidy: all passed");
