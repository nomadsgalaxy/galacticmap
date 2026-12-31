"use server";

import { headers } from "next/headers";
import { prisma } from "@/app/lib/db";
import { feedbackSchema } from "@/app/lib/feedback";
import { getClientIp } from "@/app/lib/net";
import { rateLimiter } from "@/app/lib/ratelimit";
import { getPrincipal } from "@/app/lib/session";

/** Save feedback from the footer dialog. Works signed out, so people who can't get in can still say so. */
export async function sendFeedback(input: unknown): Promise<{ error?: string }> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const [principal, h] = await Promise.all([getPrincipal(), headers()]);
  // 5 at once, then one every 5 minutes.
  const { allowed } = rateLimiter.check(`feedback:${principal?.userId ?? getClientIp({ headers: h })}`, 1 / 300, 5);
  if (!allowed) return { error: "That's a lot of feedback at once. Try again in a few minutes." };

  await prisma.feedback.create({
    data: {
      ...parsed.data,
      userId: principal?.userId,
      email: principal ? null : parsed.data.email,
      userAgent: h.get("user-agent")?.slice(0, 400),
    },
  });
  return {};
}
