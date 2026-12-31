// Self-check for which addresses a link card opens. Run: npx tsx scripts/test-link-url.mjs
import assert from "node:assert/strict";
import { linkHref } from "../app/lib/link-url.ts";

const opens = {
  "https://example.com/a?b=c#d": "https://example.com/a?b=c#d",
  "HTTP://example.com": "http://example.com/",
  "mailto:hi@example.com": "mailto:hi@example.com",
  "example.com": "https://example.com/",
  " www.example.com/a b ": "https://www.example.com/a%20b",
  "example.com:8080/x": "https://example.com:8080/x",
  "localhost:3000": "https://localhost:3000/",
  "bücher.example": "https://xn--bcher-kva.example/",
};
for (const [raw, href] of Object.entries(opens)) assert.equal(linkHref(raw), href, raw);

for (const raw of [
  "", "not a link", "/boards/1", "//example.com", "javascript:alert(1)", " JavaScript:alert(1)", "java\nscript:alert(1)",
  "\u0001javascript:alert(1)", "javascript://example.com/%0aalert(1)", "data:text/html,hi", "vbscript:x", "file:///etc/hosts",
  "blob:https://example.com/1", "ftp://example.com",
]) assert.equal(linkHref(raw), null, JSON.stringify(raw));

console.log("link url: all passed");
