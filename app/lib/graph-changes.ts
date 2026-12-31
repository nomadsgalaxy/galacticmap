// What an undo or redo changed, so the save can leave the rest of the board alone. Pure; tested in
// scripts/test-graph-changes.mjs.

type Item = { id: string };

/**
 * Items that are new or different in `after`, and the ids that are gone from it. Children of a node that came back
 * count as changed: deleting it unlinked them in storage, but not on the canvas.
 */
export function graphChanges<T extends Item & { parentId?: string | null }>(before: T[], after: T[]): { changed: T[]; removed: string[] } {
  const was = new Map(before.map((x) => [x.id, JSON.stringify(x)]));
  const kept = new Set(after.map((x) => x.id));
  return {
    changed: after.filter((x) => was.get(x.id) !== JSON.stringify(x) || (x.parentId && !was.has(x.parentId))),
    removed: before.filter((x) => !kept.has(x.id)).map((x) => x.id),
  };
}

/** Each node's parent once `incoming` is applied over `stored`. A missing parent or a loop becomes no parent. */
export function resolveParents(
  stored: (Item & { parentId: string | null })[],
  incoming: (Item & { parentId: string | null })[],
): Map<string, string | null> {
  const parentOf = new Map([...stored, ...incoming].map((n) => [n.id, n.parentId]));
  for (const { id } of incoming) {
    const seen = new Set([id]);
    let up = parentOf.get(id) ?? null;
    if (up && !parentOf.has(up)) parentOf.set(id, (up = null));
    while (up) {
      if (seen.has(up)) {
        parentOf.set(id, null);
        break;
      }
      seen.add(up);
      up = parentOf.get(up) ?? null;
    }
  }
  return new Map(incoming.map((n) => [n.id, parentOf.get(n.id) ?? null]));
}
