// Self-check for what undo saves. Run: npx tsx scripts/test-graph-changes.mjs
import assert from "node:assert/strict";
import { graphChanges, resolveParents } from "../app/lib/graph-changes.ts";

const a = { id: "a", x: 1 }, b = { id: "b", x: 1 }, c = { id: "c", x: 1 };
assert.deepEqual(graphChanges([a, b], [a, b]), { changed: [], removed: [] });
assert.deepEqual(graphChanges([a, b], [{ ...a, x: 2 }, c]), { changed: [{ id: "a", x: 2 }, c], removed: ["b"] });

const kid = { id: "kid", parentId: "a" };
assert.deepEqual(graphChanges([kid, b], [a, kid, b]), { changed: [a, kid], removed: [] }, "a parent coming back brings its children");

const parents = (stored, incoming) => Object.fromEntries(resolveParents(
  Object.entries(stored).map(([id, parentId]) => ({ id, parentId })),
  Object.entries(incoming).map(([id, parentId]) => ({ id, parentId })),
));
assert.deepEqual(parents({ a: null, b: null }, { b: "a" }), { b: "a" });
assert.deepEqual(parents({ a: "b", b: null }, { b: "a", a: null }), { b: "a", a: null }, "swapping parent and child");
assert.deepEqual(parents({ a: null }, { a: "gone" }), { a: null }, "missing parent");
assert.deepEqual(parents({ a: null }, { a: "a" }), { a: null }, "own parent");
assert.deepEqual(parents({ a: "b", b: null }, { b: "a" }), { b: null }, "loop through a stored node");
assert.deepEqual(parents({}, { a: "b", b: "a" }), { a: null, b: "a" }, "loop inside the change");

console.log("graph changes: all passed");
