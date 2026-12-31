import { z } from "zod";

// What the feedback form may send. Kept apart from the action so scripts/test-feedback.mjs can check it.

/** Path only. Queries are dropped, and so are the secrets in invite and share links. */
export function feedbackPage(path: string): string {
  return path.split(/[?#]/)[0].replace(/^\/(invite|p|embed)\/[^/]+/, "/$1/…").slice(0, 300);
}

export const feedbackSchema = z.object({
  kind: z.enum(["bug", "idea", "other"]),
  message: z.string().trim().min(1, "Write a message first.").max(4000, "Keep it under 4,000 characters."),
  email: z
    .union([z.literal(""), z.string().trim().email("That email address doesn't look right.").max(254)])
    .transform((e) => e || null),
  page: z.string().transform(feedbackPage),
});
