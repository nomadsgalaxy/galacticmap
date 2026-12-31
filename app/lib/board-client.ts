// Everything the canvas saves or loads goes through this module. This is the hosted edition's version: Server
// Actions and API routes. The browser edition (browser/) swaps in browser/board-client.ts, which has the same
// exports backed by IndexedDB, so an export added here needs one there too.
import * as actions from "@/app/(editor)/boards/[id]/actions";
import type { GroupDTO as Group } from "@/app/lib/tag-actions";

export {
  createNode, createEdge, deleteElements, reconnectEdge, setNodeParent, syncBoardGraph, toggleCollapse,
} from "@/app/(editor)/boards/[id]/actions";
export { generateMap, expandNodeAI, summarizeBranch } from "@/app/lib/ai-actions";
export { saveVersion } from "@/app/lib/version-actions";
export { addTagsToNodes, createGroup, deleteGroup, updateGroup } from "@/app/lib/tag-actions";
export { renameBoard } from "@/app/lib/board-actions";
export { acceptSuggestion, discardSuggestionItems } from "@/app/lib/share-actions";
export type GroupDTO = Group;

/** Window event for a save that failed. The canvas shows it and keeps offering to send everything again. */
export const SAVE_FAILED = "gb-save-failed";

// Cards and the Inspector call these without waiting for them, so a failure has to announce itself.
const announced = <A extends unknown[], R>(save: (...args: A) => Promise<R>) => (...args: A): Promise<R> =>
  save(...args).catch((e) => {
    window.dispatchEvent(new Event(SAVE_FAILED));
    throw e;
  });
export const updateNodeData = announced(actions.updateNodeData);
export const updateCells = announced(actions.updateCells);
export const updateEdgeStyle = announced(actions.updateEdgeStyle);
export const updateEdgeLabel = announced(actions.updateEdgeLabel);
export const swapEdgeEnds = announced(actions.swapEdgeEnds);

/** True when there's a server: sharing, suggestions, versions, collaboration and link previews need one. */
export const HOSTED: boolean = true;

export type NodePosition = { id: string; x: number; y: number; width?: number; height?: number; zIndex?: number };

export async function savePositions(boardId: string, positions: NodePosition[]): Promise<void> {
  const res = await fetch(`/api/boards/${boardId}/graph`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ positions }),
    keepalive: true,
  });
  if (!res.ok) throw new Error("Could not save positions");
}

/** Store an image and return its asset id. Throws with a reason a person can read. */
export async function uploadAsset(boardId: string, file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("boardId", boardId);
  const res = await fetch("/api/assets", { method: "POST", body: fd }).catch(() => {
    throw new Error("The upload didn't go through. Check your connection.");
  });
  if (res.status === 401) throw new Error("You've been signed out. Sign in again in another tab first.");
  if (res.status === 413) throw new Error("Images can be up to 10 MB.");
  if (res.status === 415) throw new Error("Only PNG, JPEG, GIF and WebP images are supported.");
  if (!res.ok) throw new Error("The server didn't accept it.");
  return ((await res.json()) as { id: string }).id;
}

export const assetUrl = (assetId: string): string => `/api/assets/${assetId}`;
