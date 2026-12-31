// Self-check for what the feedback form accepts. Run: npx tsx scripts/test-feedback.mjs
import assert from "node:assert/strict";
import { feedbackPage, feedbackSchema } from "../app/lib/feedback.ts";

for (const [path, kept] of Object.entries({
  "/boards/abc": "/boards/abc",
  "/boards/abc/share?x=1#y": "/boards/abc/share",
  "/invite/s3cret": "/invite/…",
  "/invite/s3cret?next=/": "/invite/…",
  "/p/s3cret": "/p/…",
  "/embed/s3cret/x": "/embed/…/x",
  "/privacy": "/privacy",
})) assert.equal(feedbackPage(path), kept, path);

const ok = { kind: "bug", message: " it broke ", email: "", page: "/p/s3cret" };
assert.deepEqual(feedbackSchema.parse(ok), { kind: "bug", message: "it broke", email: null, page: "/p/…" });
for (const bad of [
  { message: "  " }, { message: "x".repeat(4001) }, { kind: "spam" }, { email: "nope" }, { page: 1 },
]) assert.equal(feedbackSchema.safeParse({ ...ok, ...bad }).success, false, JSON.stringify(bad).slice(0, 60));

console.log("feedback: all passed");
