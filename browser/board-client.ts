// The browser edition's version of app/lib/board-client.ts: the same calls the canvas makes, saved to IndexedDB.
// browser/tsconfig.json points the canvas here. Each function mirrors its Server Action, minus the permissions.
import type * as Hosted from "@/app/(editor)/boards/[id]/actions";
import type { GroupDTO as Group } from "@/app/lib/tag-actions";
import type { SnapshotEdge, SnapshotNode } from "@/app/lib/types";
import { resolveParents, withCells } from "@/app/lib/graph-changes";
import { parseNodeData } from "@/app/lib/types";
import { toImageBlob, type LocalAsset } from "./board-file";
import { addAsset, updateBoard } from "./db";

export { SAVE_FAILED } from "./db";
export type GroupDTO = Group;
export const HOSTED: boolean = false;
export type NodePosition = { id: string; x: number; y: number; width?: number; height?: number; zIndex?: number };

const ok = { ok: true } as const;
const find = <T extends { id: string }>(items: T[], id: string, what: string): T => {
  const item = items.find((x) => x.id === id);
  if (!item) throw new Error(`${what} not found`);
  return item;
};
const normTags = (tags: unknown[]) => [...new Set(tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean))].slice(0, 50);

// ── Cards ──
export const createNode: typeof Hosted.createNode = async (boardId, type, position, data, parentId, size) => {
  const dims = size ? [size.width, size.height] : type === "swatch" ? [120, 120] : type === "image" ? [220, 160] : [null, null];
  const node: SnapshotNode = {
    id: crypto.randomUUID(), type, parentId: parentId ?? null, layout: "manual", collapsed: false, order: 0,
    x: position.x, y: position.y, width: dims[0], height: dims[1], zIndex: 0, data: parseNodeData(type, data),
  };
  await updateBoard(boardId, (b) => void b.nodes.push(node));
  return node;
};

export const updateNodeData: typeof Hosted.updateNodeData = async (boardId, nodeId, data) => {
  await updateBoard(boardId, (b) => {
    const node = find(b.nodes, nodeId, "Node");
    node.data = parseNodeData(node.type, { ...node.data, ...data });
  });
  return ok;
};

export const updateCells: typeof Hosted.updateCells = async (boardId, nodeId, changes) => {
  await updateBoard(boardId, (b) => {
    const node = find(b.nodes, nodeId, "Node");
    node.data = parseNodeData(node.type, withCells(node.data, changes));
  });
  return ok;
};

// The canvas saves a move as the page closes, and an IndexedDB write doesn't outlive the page. localStorage is
// written at once, so a move waits there until its real save lands, and is replayed when the board next opens.
const movesKey = (boardId: string) => `gb-unsaved-moves:${boardId}`;

export async function savePositions(boardId: string, positions: NodePosition[]): Promise<void> {
  const pending = JSON.stringify(positions);
  try { localStorage.setItem(movesKey(boardId), pending); } catch { /* full: the save below still runs */ }
  const moved = new Map(positions.map((p) => [p.id, p]));
  await updateBoard(boardId, (b) => {
    for (const n of b.nodes) Object.assign(n, moved.get(n.id));
  });
  if (localStorage.getItem(movesKey(boardId)) === pending) localStorage.removeItem(movesKey(boardId));
}

export async function replayMoves(boardId: string): Promise<void> {
  const pending = localStorage.getItem(movesKey(boardId));
  if (pending) await savePositions(boardId, JSON.parse(pending) as NodePosition[]);
}

export const setNodeParent: typeof Hosted.setNodeParent = async (boardId, nodeId, parentId) => {
  await updateBoard(boardId, (b) => {
    const seen = new Set<string>();
    for (let cur = parentId; cur && !seen.has(cur); cur = find(b.nodes, cur, "Parent").parentId) {
      if (cur === nodeId) throw new Error("Cannot parent a node to its own descendant");
      seen.add(cur);
    }
    find(b.nodes, nodeId, "Node").parentId = parentId;
  });
  return ok;
};

export const toggleCollapse: typeof Hosted.toggleCollapse = async (boardId, nodeId, collapsed) => {
  await updateBoard(boardId, (b) => { find(b.nodes, nodeId, "Node").collapsed = collapsed; });
  return ok;
};

// ── Connectors ──
export const createEdge: typeof Hosted.createEdge = async (boardId, source, target, opts) => {
  const edge: SnapshotEdge = {
    id: crypto.randomUUID(), source, target, kind: "connector", type: "animated", animated: true, label: null,
    data: {
      ...(opts?.sourceHandle ? { sourceHandle: opts.sourceHandle } : {}),
      ...(opts?.targetHandle ? { targetHandle: opts.targetHandle } : {}),
    },
  };
  await updateBoard(boardId, (b) => {
    find(b.nodes, source, "Node");
    find(b.nodes, target, "Node");
    b.edges.push(edge);
  });
  return edge;
};

export const swapEdgeEnds: typeof Hosted.swapEdgeEnds = async (boardId, edgeId) => {
  await updateBoard(boardId, (b) => {
    const e = find(b.edges, edgeId, "Edge");
    [e.source, e.target] = [e.target, e.source];
    e.data = { ...e.data, sourceHandle: e.data.targetHandle, targetHandle: e.data.sourceHandle };
  });
  return ok;
};

export const reconnectEdge: typeof Hosted.reconnectEdge = async (boardId, edgeId, conn) => {
  await updateBoard(boardId, (b) => {
    const e = find(b.edges, edgeId, "Edge");
    e.source = find(b.nodes, conn.source, "Node").id;
    e.target = find(b.nodes, conn.target, "Node").id;
    e.data = { ...e.data, sourceHandle: conn.sourceHandle ?? undefined, targetHandle: conn.targetHandle ?? undefined };
  });
  return ok;
};

export const updateEdgeLabel: typeof Hosted.updateEdgeLabel = async (boardId, edgeId, label) => {
  await updateBoard(boardId, (b) => { find(b.edges, edgeId, "Edge").label = label.slice(0, 120) || null; });
  return ok;
};

export const updateEdgeStyle: typeof Hosted.updateEdgeStyle = async (boardId, edgeId, patch) => {
  await updateBoard(boardId, (b) => {
    const e = find(b.edges, edgeId, "Edge");
    e.data = { ...e.data, ...patch.data };
    e.animated = patch.animated ?? e.animated;
  });
  return ok;
};

// ── Whole board ──
export const deleteElements: typeof Hosted.deleteElements = async (boardId, nodeIds, edgeIds) => {
  const goneNodes = new Set(nodeIds), goneEdges = new Set(edgeIds);
  await updateBoard(boardId, (b) => {
    b.nodes = b.nodes.filter((n) => !goneNodes.has(n.id));
    b.edges = b.edges.filter((e) => !goneEdges.has(e.id) && !goneNodes.has(e.source) && !goneNodes.has(e.target));
    for (const n of b.nodes) if (n.parentId && goneNodes.has(n.parentId)) n.parentId = null;
  });
  return ok;
};

type SyncNode = Pick<SnapshotNode, "id" | "type" | "x" | "y" | "width" | "height" | "zIndex" | "parentId" | "collapsed" | "order" | "data">;
type SyncEdge = Pick<SnapshotEdge, "id" | "source" | "target" | "type" | "animated" | "label" | "data">;

/** Save part of the canvas: write what's given, delete only what's in `removed`. Another tab may have added the rest. */
export async function syncBoardGraph(
  boardId: string, nodes: SyncNode[], edges: SyncEdge[], removed: { nodes: string[]; edges: string[] },
): Promise<{ ok: true }> {
  await updateBoard(boardId, (b) => {
    const stored = new Map(b.nodes.map((n) => [n.id, n.data]));
    // Content over a limit was refused when it was typed; keep the last saved version, or the export won't import.
    const clean = (n: SyncNode) => {
      try {
        return parseNodeData(n.type, n.data);
      } catch (e) {
        const last = stored.get(n.id);
        if (last) return last;
        throw e;
      }
    };
    // A Map keeps each card's place in the stacking order when it's overwritten.
    const nodeById = new Map(b.nodes.map((n) => [n.id, n]));
    const edgeById = new Map(b.edges.map((e) => [e.id, e]));
    for (const id of removed.nodes) nodeById.delete(id);
    for (const id of removed.edges) edgeById.delete(id);
    const parentOf = resolveParents([...nodeById.values()], nodes);
    for (const n of nodes) nodeById.set(n.id, { ...n, layout: "manual", data: clean(n), parentId: parentOf.get(n.id) ?? null });
    for (const e of edges) edgeById.set(e.id, { ...e, kind: "connector" });
    b.nodes = [...nodeById.values()];
    for (const n of b.nodes) if (n.parentId && !nodeById.has(n.parentId)) n.parentId = null;
    b.edges = [...edgeById.values()].filter((e) => nodeById.has(e.source) && nodeById.has(e.target));
  });
  return ok;
}

export async function renameBoard(boardId: string, title: string): Promise<void> {
  await updateBoard(boardId, (b) => { b.title = title.slice(0, 200); });
}

// ── Tags and groups ──
export async function addTagsToNodes(boardId: string, nodeIds: string[], tags: string[]): Promise<{ ok: true }> {
  await updateBoard(boardId, (b) => {
    for (const n of b.nodes) {
      if (nodeIds.includes(n.id)) n.data = { ...n.data, tags: normTags([...((n.data.tags as string[] | undefined) ?? []), ...tags]) };
    }
  });
  return ok;
}

export async function createGroup(boardId: string, nodeIds: string[], label?: string, color?: string): Promise<GroupDTO> {
  const group: GroupDTO = { id: crypto.randomUUID(), label: label?.trim().slice(0, 80) || null, color: color ?? null, tags: [], nodeIds };
  await updateBoard(boardId, (b) => void b.groups.push(group));
  return group;
}

export async function updateGroup(
  boardId: string,
  groupId: string,
  patch: { label?: string | null; color?: string | null; tags?: string[]; nodeIds?: string[] },
): Promise<GroupDTO> {
  let saved!: GroupDTO;
  await updateBoard(boardId, (b) => {
    saved = find(b.groups, groupId, "Group");
    if (patch.label !== undefined) saved.label = patch.label?.slice(0, 80) || null;
    if (patch.color !== undefined) saved.color = patch.color;
    if (patch.tags !== undefined) saved.tags = normTags(patch.tags);
    if (patch.nodeIds !== undefined) saved.nodeIds = patch.nodeIds;
  });
  return saved;
}

export async function deleteGroup(boardId: string, groupId: string): Promise<{ ok: true }> {
  await updateBoard(boardId, (b) => { b.groups = b.groups.filter((g) => g.id !== groupId); });
  return ok;
}

// ── Images ── served from object URLs, made when a board opens and dropped when it closes.
const urls = new Map<string, string>();
const showAsset = (a: LocalAsset) => void urls.set(a.id, URL.createObjectURL(a.blob));
export const showAssets = (assets: LocalAsset[]) => assets.forEach(showAsset);
export function hideAssets() {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
}
export const assetUrl = (assetId: string): string | undefined => urls.get(assetId);

export async function uploadAsset(boardId: string, file: File): Promise<string> {
  const asset = { id: crypto.randomUUID(), boardId, blob: await toImageBlob(file) };
  await addAsset(asset);
  showAsset(asset);
  return asset.id;
}

// ── Needs a server. The canvas hides these when HOSTED is false. ──
const absent = async (): Promise<never> => {
  throw new Error("The browser edition doesn't have this feature");
};
export const generateMap: typeof import("@/app/lib/ai-actions").generateMap = absent;
export const expandNodeAI: typeof import("@/app/lib/ai-actions").expandNodeAI = absent;
export const summarizeBranch: typeof import("@/app/lib/ai-actions").summarizeBranch = absent;
export const saveVersion: typeof import("@/app/lib/version-actions").saveVersion = absent;
export const acceptSuggestion: typeof import("@/app/lib/share-actions").acceptSuggestion = absent;
export const discardSuggestionItems: typeof import("@/app/lib/share-actions").discardSuggestionItems = absent;
