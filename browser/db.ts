// Boards and images in IndexedDB. A board is one record; its images are separate records, so saving a card
// doesn't rewrite them.
import type { LocalAsset, LocalBoard } from "./board-file";

/** Fired on window when a change could not be written, because not every canvas edit reports its own failure. */
export const SAVE_FAILED = "gb-save-failed";

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("galacticmap", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("boards", { keyPath: "id" });
      req.result.createObjectStore("assets", { keyPath: "id" }).createIndex("boardId", "boardId");
    };
    req.onsuccess = () => {
      req.result.onclose = () => { opening = null; };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null; // let the next call try again
    throw e;
  });
  return opening;
}

const result = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

/** Run `work` in one transaction: it all lands, or none of it does. */
async function write(work: (boards: IDBObjectStore, assets: IDBObjectStore) => void | Promise<void>): Promise<void> {
  try {
    const tx = (await open()).transaction(["boards", "assets"], "readwrite");
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("The change was not saved"));
    });
    done.catch(() => {}); // awaited below, unless `work` throws first
    try {
      await work(tx.objectStore("boards"), tx.objectStore("assets"));
    } catch (e) {
      try { tx.abort(); } catch { /* already aborted */ }
      throw e;
    }
    await done;
  } catch (e) {
    window.dispatchEvent(new Event(SAVE_FAILED));
    throw e;
  }
}

export async function listBoards(): Promise<LocalBoard[]> {
  const boards = await result<LocalBoard[]>((await open()).transaction("boards").objectStore("boards").getAll());
  return boards.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadBoard(id: string): Promise<{ board: LocalBoard; assets: LocalAsset[] } | null> {
  const tx = (await open()).transaction(["boards", "assets"]);
  const [board, assets] = await Promise.all([
    result<LocalBoard | undefined>(tx.objectStore("boards").get(id)),
    result<LocalAsset[]>(tx.objectStore("assets").index("boardId").getAll(id)),
  ]);
  return board ? { board, assets } : null;
}

export const addBoard = (board: LocalBoard, images: LocalAsset[] = []) =>
  write((boards, assets) => {
    boards.add(board);
    for (const a of images) assets.add(a);
  });

/** Read a board, change it in place and store it, in one transaction so two quick edits can't lose each other. */
export const updateBoard = (id: string, change: (board: LocalBoard) => void) =>
  write(async (boards) => {
    const board = await result<LocalBoard | undefined>(boards.get(id));
    if (!board) throw new Error("Board not found");
    change(board);
    board.updatedAt = Date.now();
    boards.put(board);
  });

// shortcut: an image stays stored after its card is deleted (undo needs it) until the board is deleted; clean up
// on open if people run out of space.
export const addAsset = (asset: LocalAsset) => write((_boards, assets) => void assets.add(asset));

export const deleteBoard = (id: string) =>
  write(async (boards, assets) => {
    boards.delete(id);
    for (const key of await result(assets.index("boardId").getAllKeys(id))) assets.delete(key);
  });
