"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/db";
import { requireUserId } from "@/app/lib/session";
import { getStorage } from "@/app/lib/storage/driver";
import { signOut } from "@/auth";

export type DeleteState = { error?: string } | undefined;

// Permanently delete the signed-in user and everything that cascades from them: boards only they own
// (+ nodes, edges, groups, public shares, suggestions, versions), their uploaded assets, memberships,
// invitations, and cross-board links. Type-to-confirm (email) is re-checked here, not just in the UI.
export async function deleteAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const userId = await requireUserId();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) redirect("/login");

  const confirm = String(formData.get("confirm") ?? "").trim().toLowerCase();
  if (!user.email || confirm !== user.email.toLowerCase()) {
    return { error: "Type your email address exactly to confirm." };
  }

  const assets = await prisma.$transaction(async (tx) => {
    // Boards and images cascade from whoever created them, so hand over the ones somebody else still relies on:
    // boards with another owner, and images on boards that aren't going away.
    const shared = await tx.boardMembership.findMany({
      where: { role: "OWNER", userId: { not: userId }, board: { userId } },
      select: { boardId: true, userId: true },
    });
    for (const m of shared) await tx.board.update({ where: { id: m.boardId }, data: { userId: m.userId } });
    const kept = await tx.board.findMany({
      where: { userId: { not: userId }, assets: { some: { userId } } },
      select: { id: true, userId: true },
    });
    for (const b of kept) await tx.asset.updateMany({ where: { boardId: b.id, userId }, data: { userId: b.userId } });

    const own = await tx.asset.findMany({ where: { userId }, select: { storageKey: true } });
    await tx.user.delete({ where: { id: userId } }); // cascades the rest
    return own;
  });

  // The rows are gone; the files on disk don't cascade.
  const storage = getStorage();
  await Promise.allSettled(assets.map((a) => (a.storageKey ? storage.delete(a.storageKey) : Promise.resolve())));

  await signOut({ redirectTo: "/login?deleted=1" });
}
