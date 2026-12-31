import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { Principal } from "@/app/lib/authz";

/** Current principal (or null). Reads the session — dynamic; call inside <Suspense> in RSC. */
export async function getPrincipal(): Promise<Principal> {
  const session = await auth();
  return session?.user?.id ? { userId: session.user.id } : null;
}

/** Require a signed-in user, else redirect to /login, which sends them on to `returnTo` after. */
export async function requireUserId(returnTo?: string): Promise<string> {
  const principal = await getPrincipal();
  if (!principal) redirect(returnTo ? `/login?callbackUrl=${encodeURIComponent(returnTo)}` : "/login");
  return principal.userId;
}
