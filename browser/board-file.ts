// The export file: one JSON document with the images embedded. Same format as the hosted edition's Export, plus
// `groups`, which the hosted importer ignores. Pure, tested in scripts/test-board-file.mjs.
import { z } from "zod";
import type { BoardExport } from "@/app/lib/board-io";
import type { GroupDTO } from "@/app/lib/tag-actions";
import { NODE_TYPES, parseNodeData, type SnapshotEdge, type SnapshotNode } from "@/app/lib/types";

export type LocalBoard = {
  id: string;
  title: string;
  updatedAt: number;
  nodes: SnapshotNode[];
  edges: SnapshotEdge[];
  groups: GroupDTO[];
};
export type LocalAsset = { id: string; boardId: string; blob: Blob };

const FORMAT: BoardExport["format"] = "galacticboard.board";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // same limit as the hosted edition
// Browsers cap a string at roughly 500 MB, and the file is read and written as one.
export const MAX_FILE_BYTES = 300 * 1024 * 1024;

/** The image type the bytes really are, or null. SVG is refused on purpose, because it can carry script. */
export function sniffImage(b: Uint8Array): string | null {
  const at = (offset: number, sig: string) => [...sig].every((c, i) => b[offset + i] === c.charCodeAt(0));
  if (at(0, "\x89PNG\r\n\x1a\n")) return "image/png";
  if (at(0, "\xff\xd8\xff")) return "image/jpeg";
  if (at(0, "GIF87a") || at(0, "GIF89a")) return "image/gif";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  return null;
}

/** Check an image and retype it from its own bytes, so a stored blob can only ever be used as an image. */
export async function toImageBlob(source: Blob): Promise<Blob> {
  if (source.size > MAX_IMAGE_BYTES) throw new Error("Images can be up to 10 MB.");
  const bytes = new Uint8Array(await source.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) throw new Error("Only PNG, JPEG, GIF and WebP images are supported.");
  return new Blob([bytes], { type });
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const parts: string[] = [];
  const CHUNK = 3 * 8192; // a multiple of 3, so the encoded chunks join without padding in the middle
  for (let i = 0; i < bytes.length; i += CHUNK) parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + CHUNK))));
  return parts.join("");
}

export async function packBoard(board: LocalBoard, assets: LocalAsset[]): Promise<Blob> {
  const used = new Set(board.nodes.filter((n) => n.type === "image").map((n) => n.data.assetId));
  const kept = assets.filter((a) => used.has(a.id));
  const tooBig = () => new Error("This board is too large to export as one file. Split its images over two boards.");
  if (kept.reduce((sum, a) => sum + (a.blob.size * 4) / 3, 0) > MAX_FILE_BYTES) throw tooBig();
  const doc: BoardExport & { groups: GroupDTO[] } = {
    format: FORMAT,
    schemaVersion: 1,
    board: { title: board.title, settings: null },
    nodes: board.nodes.map((n) => ({
      id: n.id, parentId: n.parentId, type: n.type, layout: n.layout, collapsed: n.collapsed, order: n.order,
      posX: n.x, posY: n.y, width: n.width, height: n.height, zIndex: n.zIndex, data: n.data, style: null,
    })),
    edges: board.edges.map((e) => ({
      id: e.id, sourceId: e.source, targetId: e.target, kind: e.kind, type: e.type, animated: e.animated,
      label: e.label, data: e.data, style: null,
    })),
    groups: board.groups,
    assets: await Promise.all(
      kept.map(async (a) => ({ id: a.id, mimeType: a.blob.type, byteSize: a.blob.size, dataBase64: await toBase64(a.blob) })),
    ),
  };
  const file = new Blob([JSON.stringify(doc)], { type: "application/json" });
  if (file.size > MAX_FILE_BYTES) throw tooBig();
  return file;
}

// ── Reading a file. It's untrusted: everything kept is listed here, and anything else in it is dropped. ──
const id = z.string().min(1).max(200);
const coord = z.number().finite().min(-1e7).max(1e7);
const size = z.number().positive().max(1e5);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const anchor = z.enum(["t", "b", "l", "r", "tl", "tr", "bl", "br"]);

const FileNode = z.object({
  id,
  parentId: id.nullish(),
  type: z.enum(NODE_TYPES),
  layout: z.enum(["auto", "manual"]).catch("manual"),
  collapsed: z.boolean().catch(false),
  order: z.number().finite().catch(0),
  posX: coord.nullish(),
  posY: coord.nullish(),
  width: size.nullish(),
  height: size.nullish(),
  zIndex: z.number().int().min(-1e6).max(1e6).catch(0),
  data: z.unknown(),
});
// Connector styling (see EdgeData in AnimatedEdge). A bad value falls back to the default look.
const EdgeStyle = z.object({
  color: hex.optional().catch(undefined),
  width: z.number().min(0.5).max(20).optional().catch(undefined),
  lineStyle: z.enum(["flow", "solid", "dashed", "dotted"]).optional().catch(undefined),
  routing: z.enum(["avoid", "bezier", "smoothstep", "step", "straight"]).optional().catch(undefined),
  avoidStyle: z.enum(["snake", "curve"]).optional().catch(undefined),
  anchor: z.enum(["auto", "fixed"]).optional().catch(undefined),
  waypoints: z.array(z.object({ x: coord, y: coord })).max(200).optional().catch(undefined),
  stub: z.number().min(0).max(200).optional().catch(undefined),
  labelOffset: z.object({ dx: coord, dy: coord }).optional().catch(undefined),
  arrow: z.enum(["none", "start", "end", "both"]).optional().catch(undefined),
  flowSpeed: z.number().min(0.1).max(10).optional().catch(undefined),
  sourceHandle: anchor.optional().catch(undefined),
  targetHandle: anchor.optional().catch(undefined),
});
const FileEdge = z.object({
  sourceId: id,
  targetId: id,
  animated: z.boolean().catch(true),
  label: z.string().max(120).nullish(),
  data: EdgeStyle.nullish().catch(undefined),
});
const FileGroup = z.object({
  label: z.string().max(80).nullish(),
  color: hex.nullish().catch(null),
  tags: z.array(z.string().max(40)).max(50).catch([]),
  nodeIds: z.array(id),
});
const BoardFile = z.object({
  format: z.literal(FORMAT),
  board: z.object({ title: z.string().optional() }).optional(),
  nodes: z.array(FileNode),
  edges: z.array(FileEdge).default([]),
  groups: z.array(FileGroup).default([]),
  assets: z.array(z.object({ id, dataBase64: z.string() })).default([]),
});

// Double-clicking a link card opens its URL, so a script URL must not get in. Something that isn't a full URL
// ("example.com") is only text and stays.
function isUnsafeUrl(url: unknown): boolean {
  try {
    return !["http:", "https:", "mailto:", "tel:"].includes(new URL(String(url)).protocol);
  } catch {
    return false;
  }
}

/** Validate an export file and rebuild it as a new board. Every id is new, so it can't touch existing boards. */
export async function unpackBoard(text: string): Promise<{ board: LocalBoard; assets: LocalAsset[] }> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("This file isn't a Galactic Map board: it isn't valid JSON.");
  }
  if ((json as { format?: unknown } | null)?.format !== FORMAT) throw new Error("This file isn't a Galactic Map board.");
  const parsed = BoardFile.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`This board file is damaged: ${issue.path.join(".")} (${issue.message}).`);
  }
  const doc = parsed.data;
  const boardId = crypto.randomUUID();

  const assets: LocalAsset[] = [];
  const assetIds = new Map<string, string>();
  for (const a of doc.assets) {
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = Uint8Array.from(atob(a.dataBase64), (c) => c.charCodeAt(0));
    } catch {
      throw new Error("This board file is damaged: an image in it can't be read.");
    }
    const asset = { id: crypto.randomUUID(), boardId, blob: await toImageBlob(new Blob([bytes])) };
    assets.push(asset);
    assetIds.set(a.id, asset.id);
  }

  const nodeIds = new Map(doc.nodes.map((n) => [n.id, crypto.randomUUID() as string]));
  if (nodeIds.size !== doc.nodes.length) throw new Error("This board file is damaged: two cards share an id.");
  const parents = new Map(doc.nodes.map((n) => [n.id, n.parentId ?? null]));
  // A parent loop would hang the canvas, so a card that is its own ancestor becomes a loose card.
  const parentOf = (n: { id: string }): string | null => {
    const parent = parents.get(n.id) ?? null;
    const seen = new Set<string>();
    for (let cur = parent; cur && !seen.has(cur); cur = parents.get(cur) ?? null) {
      if (cur === n.id) {
        parents.set(n.id, null);
        return null;
      }
      seen.add(cur);
    }
    return parent ? (nodeIds.get(parent) ?? null) : null;
  };

  const nodes = doc.nodes.map((n, i): SnapshotNode => {
    let data: Record<string, unknown>;
    try {
      data = parseNodeData(n.type, n.data);
    } catch {
      throw new Error(`This board file is damaged: card ${i + 1} (${n.type}) has invalid content.`);
    }
    // An image missing from the file keeps its card, pointing at nothing.
    if (n.type === "image") data.assetId = assetIds.get(String(data.assetId)) ?? crypto.randomUUID();
    if (n.type === "link" && isUnsafeUrl(data.url)) delete data.url;
    return {
      id: nodeIds.get(n.id)!, type: n.type, parentId: parentOf(n), layout: n.layout, collapsed: n.collapsed, order: n.order,
      x: n.posX ?? 0, y: n.posY ?? 0, width: n.width ?? null, height: n.height ?? null, zIndex: n.zIndex, data,
    };
  });
  const edges = doc.edges.flatMap((e): SnapshotEdge[] => {
    const source = nodeIds.get(e.sourceId), target = nodeIds.get(e.targetId);
    if (!source || !target) return [];
    return [{
      id: crypto.randomUUID(), source, target, kind: "connector", type: "animated", animated: e.animated,
      label: e.label ?? null, data: e.data ?? {},
    }];
  });
  const groups = doc.groups.map((g): GroupDTO => ({
    id: crypto.randomUUID(), label: g.label ?? null, color: g.color ?? null, tags: g.tags,
    nodeIds: g.nodeIds.flatMap((n) => nodeIds.get(n) ?? []),
  }));
  const title = doc.board?.title?.trim().slice(0, 200) || "Imported board";
  return { board: { id: boardId, title, updatedAt: Date.now(), nodes, edges, groups }, assets };
}
