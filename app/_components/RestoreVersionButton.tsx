"use client";

import { useState } from "react";
import { restoreVersion } from "@/app/lib/version-actions";

export function RestoreVersionButton({ boardId, versionId }: { boardId: string; versionId: string }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const restore = async () => {
    setState("busy");
    try {
      await restoreVersion(boardId, versionId);
      // A full page load: the canvas keeps a board in memory between visits and would show, and save, the old one.
      window.location.assign(`/boards/${boardId}`);
    } catch {
      setState("failed");
    }
  };
  return (
    <>
      {state === "failed" && <span role="alert" className="text-xs text-error">Couldn&apos;t restore it. Try again.</span>}
      <button
        type="button"
        onClick={restore}
        disabled={state === "busy"}
        className="rounded-control bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition hover:opacity-90 active:scale-[.98] disabled:opacity-50"
      >
        {state === "busy" ? "Restoring…" : "Restore"}
      </button>
    </>
  );
}
