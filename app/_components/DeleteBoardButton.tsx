"use client";

import { deleteBoard } from "@/app/lib/board-actions";

export function DeleteBoardButton({ id, title }: { id: string; title: string }) {
  return (
    <form
      action={deleteBoard.bind(null, id)}
      onSubmit={(e) => {
        if (!window.confirm(`Delete "${title}" for everyone on it? There is no undo, and no other copy unless you exported one.`))
          e.preventDefault();
      }}
    >
      <button
        aria-label={`Delete ${title}`}
        className="rounded px-2 py-1 text-xs text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
      >
        Delete
      </button>
    </form>
  );
}
