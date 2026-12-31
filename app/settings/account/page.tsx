import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireUserId } from "@/app/lib/session";
import { prisma } from "@/app/lib/db";
import { DeleteAccount } from "./DeleteAccount";

export default function AccountSettingsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl p-6 pb-24">
      <PageHeader back="/" backLabel="Back to dashboard" title="Account" />
      <section className="mb-6 rounded-panel border border-outline-variant bg-surface-container p-4">
        <h2 className="text-sm font-semibold text-on-surface">API tokens</h2>
        <p className="mb-3 mt-1 text-sm text-on-surface-variant">Let an agent or a script work on your boards.</p>
        <Link href="/settings/tokens" className="rounded-control border border-outline-variant px-3 py-1.5 text-sm text-on-surface-variant transition hover:bg-surface-variant hover:text-on-surface">
          Manage tokens
        </Link>
      </section>
      <Suspense fallback={<p className="text-sm text-on-surface-variant">Loading…</p>}>
        <DangerZone />
      </Suspense>
    </main>
  );
}

async function DangerZone() {
  const userId = await requireUserId();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user?.email) redirect("/login");

  return (
    <section className="mt-2 rounded-panel border border-error/40 bg-error-container/20 p-4">
      <h2 className="text-sm font-semibold text-on-surface">Delete your account</h2>
      <p className="mb-4 mt-1 text-sm text-on-surface-variant">
        Permanently deletes your account, every board that only you own, and the images on them. Boards with
        another owner stay with them, and so do images you added to other people&apos;s boards. This can&apos;t be undone. Export anything you want to keep
        first (each board has an Export option on the dashboard).
      </p>
      <DeleteAccount email={user.email} />
    </section>
  );
}
