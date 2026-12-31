// "Tidy up": where cards should go. Pure; tested in scripts/test-tidy.mjs.
import { clusters, findSpot, union, type Rect } from "./board-layout";
import { pack } from "./place-cards";

export type Card = Rect & { id: string };
type Spot = { x: number; y: number };

const FAR = 1200; // empty space wider than this means a card got lost, not that someone placed it there
const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const apart = (a: Rect, b: Rect) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
const middle = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];

/**
 * Loose cards go into a wall, in reading order. Cards that are linked (connector, parent or group) keep the
 * arrangement someone gave them, unless part of it is far away or on top of something else. `others` stay put.
 * Returns only the cards that move.
 */
export function tidy(cards: Card[], links: string[][], others: Rect[] = []): Map<string, Spot> {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const root = new Map(cards.map((c) => [c.id, c.id]));
  const find = (id: string): string => (root.get(id) === id ? id : find(root.get(id)!));
  for (const link of links) {
    const ids = link.filter((id) => byId.has(id));
    for (const id of ids.slice(1)) root.set(find(id), find(ids[0]));
  }
  const sets = new Map<string, Card[]>();
  for (const c of cards) sets.set(find(c.id), [...(sets.get(find(c.id)) ?? []), c]);

  const spots = new Map<string, Spot>();
  const taken = [...others];
  let home: Rect | null = null; // everything placed so far

  // Put a block down where it is if that's free and near the rest, else in the closest free space beside `near`.
  const place = (block: Card[], near: Rect | null, solid: Rect[] = block): void => {
    const box = union(block)!;
    const stays = (!near || apart(box, near) <= FAR) && !solid.some((r) => taken.some((t) => hits(r, t)));
    const to = stays ? box : findSpot(taken, near ?? box, "right", box.w, box.h);
    const moved = block.map((c) => ({ ...c, x: c.x + to.x - box.x, y: c.y + to.y - box.y }));
    for (const c of moved) spots.set(c.id, { x: c.x, y: c.y });
    taken.push(...moved);
    home = union(home ? [home, ...moved] : moved);
  };

  for (const set of [...sets.values()].filter((s) => s.length > 1).sort((a, b) => b.length - a.length)) {
    const [main, ...strays] = clusters(set, (c) => c, FAR).sort((a, b) => b.length - a.length);
    place(main, home);
    const body = union(main.map((c) => ({ ...c, ...spots.get(c.id)! })))!;
    for (const s of strays) place(s, body);
  }

  const loose = [...sets.values()].filter((s) => s.length === 1).map((s) => s[0]);
  if (loose.length) {
    const width = Math.max(...loose.map((c) => c.w), Math.sqrt(1.5 * loose.reduce((sum, c) => sum + (c.w + 24) * (c.h + 24), 0)));
    const wallOf = (order: Card[]) => {
      const { spots: at, w, h } = pack(order, width);
      const x = Math.round(middle(loose.map((c) => c.x + c.w / 2)) - w / 2), y = Math.round(middle(loose.map((c) => c.y + c.h / 2)) - h / 2);
      return order.map((c, i) => ({ ...c, x: x + at[i].x, y: y + at[i].y }));
    };
    const byRow = loose.toSorted((a, b) => a.y - b.y || a.x - b.x);
    // A wall that's already packed comes out the same from its exact order. Pressing the button again must not shuffle it.
    const again = wallOf(byRow);
    const packed = again.every((c) => Math.abs(c.x - again[0].x - byId.get(c.id)!.x + byRow[0].x) < 1 && Math.abs(c.y - again[0].y - byId.get(c.id)!.y + byRow[0].y) < 1);
    const wall = packed ? byRow : wallOf(readingOrder(loose));
    place(wall, home, [union(wall)!]);
  }

  for (const [id, s] of spots) {
    const c = byId.get(id)!;
    if (Math.abs(s.x - c.x) < 1 && Math.abs(s.y - c.y) < 1) spots.delete(id);
  }
  return spots;
}

// Cards whose tops are roughly level read as one row, left to right.
function readingOrder(cards: Card[]): Card[] {
  const rows: Card[][] = [];
  for (const c of cards.toSorted((a, b) => a.y - b.y)) {
    const row = rows.at(-1);
    if (row && c.y < row[0].y + row[0].h / 2) row.push(c);
    else rows.push([c]);
  }
  return rows.flatMap((r) => r.sort((a, b) => a.x - b.x));
}
