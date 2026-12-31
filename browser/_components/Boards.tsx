"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_FILE_BYTES, packBoard, unpackBoard, type LocalBoard } from "../board-file";
import { addBoard, deleteBoard, listBoards, loadBoard } from "../db";

// A plain page load, not next/link: in a static export the router reuses the address a page was first loaded with,
// so after a reload it would open the wrong board. Relative, so it works under any sub-path.
const boardHref = (id: string) => `board/#${id}`;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

async function exportBoard(id: string) {
  const found = await loadBoard(id);
  if (!found) throw new Error("This board is no longer here.");
  const url = URL.createObjectURL(await packBoard(found.board, found.assets));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${found.board.title.replace(/[^\p{L}\p{N}-]+/gu, "_").slice(0, 60)}.galacticboard.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function Boards() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [boards, setBoards] = useState<LocalBoard[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () => listBoards().then(setBoards, () => setError("This browser won't let the page store data, so boards can't be saved here.")),
    [],
  );
  useEffect(() => void refresh(), [refresh]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const store = async (...args: Parameters<typeof addBoard>) => {
    await addBoard(...args);
    void navigator.storage?.persist?.(); // ask the browser not to clear boards when the disk is low
    window.location.assign(boardHref(args[0].id));
  };
  const create = (form: FormData) =>
    run(() => {
      const title = String(form.get("title") ?? "").trim().slice(0, 200) || "Untitled board";
      return store({ id: crypto.randomUUID(), title, updatedAt: Date.now(), nodes: [], edges: [], groups: [] });
    });
  const importFile = (file: File) =>
    run(async () => {
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is too large to import. The limit is 300 MB.");
      const { board, assets } = await unpackBoard(await file.text());
      await store(board, assets);
    });
  const remove = (b: LocalBoard) => {
    if (!window.confirm(`Delete "${b.title}"? There is no undo, and no other copy unless you exported one.`)) return;
    void run(async () => {
      await deleteBoard(b.id);
      await refresh();
    });
  };

  const action = "rounded-control px-2 py-1 text-xs text-on-surface-variant transition disabled:opacity-60";
  return (
    <main className="mx-auto w-full max-w-5xl p-6 pb-24">
      <h1 className="mb-2 text-2xl font-bold tracking-tight text-on-background">Galactic Map</h1>
      <p className="mb-6 max-w-2xl text-sm text-on-surface-variant">
        Your boards live only in this browser, on this device. Nothing is uploaded, and clearing your browsing data
        deletes them. Export a board to keep a backup or to move it to another browser.
      </p>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <form action={create} className="flex flex-1 gap-2">
          <input
            name="title"
            aria-label="New board title"
            placeholder="New board title…"
            className="min-w-0 flex-1 rounded-control border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface outline-none focus-visible:border-primary"
          />
          <button disabled={busy} className="rounded-control bg-primary px-4 py-2 text-sm font-medium text-on-primary shadow-elev-1 transition hover:opacity-90 active:scale-[.98] disabled:opacity-60">
            + New board
          </button>
        </form>
        <button
          onClick={() => fileInput.current?.click()}
          disabled={busy}
          className="rounded-control border border-outline-variant px-4 py-2 text-sm text-on-surface-variant transition hover:bg-surface-variant hover:text-on-surface active:scale-[.98] disabled:opacity-60"
        >
          Import
        </button>
        <input
          ref={fileInput}
          type="file"
          aria-label="Board file to import"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importFile(file);
          }}
        />
      </div>
      {error && <p role="alert" className="mb-6 text-sm text-error">{error}</p>}

      {boards?.length === 0 && (
        <p className="rounded-panel border border-dashed border-outline-variant bg-surface-container-low p-12 text-center text-sm text-on-surface-variant">
          A board is an infinite canvas for moodboards and mind maps. Name your first one above.
        </p>
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {boards?.map((b) => (
          <li key={b.id} className="rounded-panel border border-outline-variant bg-surface-container p-4 transition hover:border-primary hover:shadow-elev-2">
            <a href={boardHref(b.id)} className="block">
              <h2 className="truncate font-medium text-on-surface">{b.title}</h2>
              <p className="mt-1 text-xs text-on-surface-variant">
                {b.nodes.length} {b.nodes.length === 1 ? "item" : "items"}, updated {new Date(b.updatedAt).toLocaleDateString()}
              </p>
            </a>
            <div className="-mx-2 mt-2 flex gap-1">
              <button disabled={busy} onClick={() => void run(() => exportBoard(b.id))} aria-label={`Export ${b.title}`} className={`${action} hover:bg-surface-variant`}>
                Export
              </button>
              <button disabled={busy} onClick={() => remove(b)} aria-label={`Delete ${b.title}`} className={`${action} hover:bg-error-container hover:text-on-error-container`}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
