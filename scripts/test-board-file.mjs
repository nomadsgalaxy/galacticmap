// Self-check for the browser edition's board file: export then import, and hostile files. Run: npm run test:browser
import assert from "node:assert/strict";
import { packBoard, unpackBoard, sniffImage } from "../browser/board-file.ts";

const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
// Longer than one base64 chunk and not a multiple of 3, so a bad chunk join would show.
const bigPng = new Uint8Array(100_001).map((_, i) => png[i] ?? (i * 31) % 256);

const node = (id, type, data, extra = {}) => ({
  id, type, parentId: null, layout: "manual", collapsed: false, order: 0, x: 0, y: 0, width: null, height: null, zIndex: 0, data, ...extra,
});
const board = {
  id: "b1", title: "Sample ✨", updatedAt: 1,
  nodes: [
    node("t", "text", { text: "**Plan** $cost(30)", tags: ["one", "two"], fontSize: 20 }, { x: -12.5, y: 40, collapsed: true }),
    node("i", "image", { assetId: "a1", alt: "dot", fit: "cover", zoom: 2 }, { width: 220, height: 160, zIndex: 3 }),
    node("s", "swatch", { hex: "#22d3ee", rotation: 15 }, { width: 120, height: 120 }),
    node("l", "link", { url: "https://example.com/a?b=c", title: "Example" }, { parentId: "t", order: 2 }),
    node("g", "spreadsheet", { rows: 4, cols: 4, cells: { A1: "2", B1: "=A1*3" } }),
    node("v", "tracker", { title: "Totals", lines: ["Sum($cost)"] }),
  ],
  edges: [{
    id: "e1", source: "t", target: "s", kind: "connector", type: "animated", animated: false, label: "leads to",
    data: { color: "#ff0000", width: 3, routing: "step", waypoints: [{ x: 1, y: 2 }], sourceHandle: "br", targetHandle: "l" },
  }],
  groups: [{ id: "g1", label: "Ideas", color: "#00ff00", tags: ["one"], nodeIds: ["t", "s"] }],
};
const assets = [
  { id: "a1", boardId: "b1", blob: new Blob([bigPng], { type: "image/png" }) },
  { id: "unused", boardId: "b1", blob: new Blob([png], { type: "image/png" }) },
];
const file = await (await packBoard(board, assets)).text();

// Ids are new after an import, so name each one by its position before comparing.
const plain = ({ nodes, edges, groups, title }, images) => {
  const n = new Map(nodes.map((x, i) => [x.id, `node${i}`]));
  const a = new Map(images.map((x, i) => [x.id, `asset${i}`]));
  return JSON.parse(JSON.stringify({
    title,
    nodes: nodes.map((x) => ({ ...x, id: n.get(x.id), parentId: n.get(x.parentId) ?? null, data: { ...x.data, assetId: a.get(x.data.assetId) } })),
    edges: edges.map((x) => ({ ...x, id: "", source: n.get(x.source), target: n.get(x.target) })),
    groups: groups.map((g) => ({ ...g, id: "", nodeIds: g.nodeIds.map((id) => n.get(id)) })),
  }));
};

// ── Export then import gives the same board, under new ids ──
const back = await unpackBoard(file);
assert.deepEqual(plain(back.board, back.assets), plain(board, assets));
assert.equal(back.assets.length, 1, "an image no card uses is left out");
assert.equal(back.assets[0].blob.type, "image/png");
assert.deepEqual(new Uint8Array(await back.assets[0].blob.arrayBuffer()), bigPng);
assert.ok(back.board.nodes.every((n) => !board.nodes.some((o) => o.id === n.id)));
assert.ok(back.assets.every((a) => a.boardId === back.board.id));

// ── Hostile or damaged files ──
const importWith = async (change) => {
  const doc = JSON.parse(file);
  change(doc);
  return unpackBoard(JSON.stringify(doc));
};
const refused = (change, why) => assert.rejects(importWith(change), why);

for (const url of ["javascript:alert(1)", " java\nscript:alert(1)", "data:text/html,<script>1</script>", "vbscript:x", "blob:https://x/y"]) {
  const { board: b } = await importWith((d) => { d.nodes[3].data.url = url; });
  assert.equal(b.nodes[3].data.url, undefined, `dropped: ${url}`);
}
for (const url of ["example.com", "localhost:3000", "see the notes"]) {
  assert.equal((await importWith((d) => { d.nodes[3].data.url = url; })).board.nodes[3].data.url, url);
}

const svg = btoa('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
await refused((d) => { d.assets[0].dataBase64 = svg; }, /Only PNG/); // still says mimeType image/png
await refused((d) => { d.assets[0].dataBase64 = "%%%"; }, /can't be read/);
const lied = await importWith((d) => { d.assets[0].mimeType = "text/html"; });
assert.equal(lied.assets[0].blob.type, "image/png", "the type comes from the bytes");
assert.equal(sniffImage(new Uint8Array(0)), null);

const styled = await importWith((d) => {
  d.edges[0].data = { color: "url(https://evil.example)", waypoints: "x", sourceHandle: "zz", width: 1e9, onclick: "alert(1)", routing: "step" };
  d.edges[0].type = "tree";
  d.groups[0].color = "red;background:url(//evil.example)";
  d.nodes[0].data.onload = "alert(1)";
  d.nodes[0].style = { background: "url(//evil.example)" };
});
assert.deepEqual(JSON.parse(JSON.stringify(styled.board.edges[0].data)), { routing: "step" });
assert.equal(styled.board.edges[0].type, "animated");
assert.equal(styled.board.groups[0].color, null);
assert.equal(styled.board.nodes[0].data.onload, undefined);
assert.equal(styled.board.nodes[0].style, undefined);

const loop = await importWith((d) => { d.nodes[0].parentId = "l"; d.nodes[2].parentId = "s"; });
for (const n of loop.board.nodes) {
  let hops = 0;
  for (let cur = n; cur?.parentId; cur = loop.board.nodes.find((x) => x.id === cur.parentId)) assert.ok(++hops < 10, "parent loop");
}
assert.equal((await importWith((d) => { d.edges[0].targetId = "gone"; })).board.edges.length, 0);

await refused((d) => { d.nodes[1].id = "t"; }, /share an id/);
await refused((d) => { d.nodes[0].type = "iframe"; }, /damaged/);
await refused((d) => { d.nodes[2].data.hex = "red"; }, /card 3 \(swatch\)/);
await assert.rejects(unpackBoard(file.replace('"posX":-12.5', '"posX":1e999')), /damaged/);
await refused((d) => { d.format = "other"; }, /isn't a Galactic Map board/);
await assert.rejects(unpackBoard("null"), /isn't a Galactic Map board/);
await assert.rejects(unpackBoard("<html>"), /isn't valid JSON/);

console.log("board file: all passed");
