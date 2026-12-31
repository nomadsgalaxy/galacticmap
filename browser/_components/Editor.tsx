"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { hideAssets, replayMoves, showAssets } from "../board-client";
import type { LocalBoard } from "../board-file";
import { loadBoard } from "../db";

const BoardCanvas = dynamic(() => import("@/app/(editor)/boards/[id]/_components/BoardCanvas"), { ssr: false });

const NO_SUGGESTIONS: [] = [];

export function Editor({ boardId }: { boardId: string }) {
  const [board, setBoard] = useState<LocalBoard | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let open = true;
    // A failed replay only loses a move, so the board still opens.
    replayMoves(boardId).catch(() => {}).then(() => loadBoard(boardId)).then(
      (found) => {
        if (!open) return;
        if (!found) return setProblem("This board isn't in this browser. Boards stay in the browser they were made in.");
        showAssets(found.assets);
        setBoard(found.board);
      },
      () => open && setProblem("This browser won't let the page store data, so boards can't be opened here."),
    );
    return () => {
      open = false;
      hideAssets();
    };
  }, [boardId]);

  if (problem) {
    return (
      <main className="m-auto max-w-sm p-6 text-center text-sm text-on-surface-variant">
        <p className="mb-3">{problem}</p>
        <Link href="/" className="font-medium text-primary hover:underline">Back to your boards</Link>
      </main>
    );
  }
  return (
    <main className="h-[100dvh] w-full">
      {board && (
        <BoardCanvas
          boardId={board.id}
          title={board.title}
          canEdit
          canManageMembers={false}
          aiEnabled={false}
          meName=""
          initialNodes={board.nodes}
          initialEdges={board.edges}
          initialGroups={board.groups}
          initialSuggestions={NO_SUGGESTIONS}
        />
      )}
    </main>
  );
}
