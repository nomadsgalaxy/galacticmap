const PROTOCOLS = ["http:", "https:", "mailto:"];
// "example.com", "example.com:8080/path" or "localhost:3000": an address typed without its https://. Checked before
// parsing, because URL reads "localhost:3000" as a scheme.
const BARE_HOST = /^(localhost|[\p{L}\p{N}_-]+(\.[\p{L}\p{N}_-]+)+)(:\d+)?([/?#]|$)/iu;

/** The address a link card opens, or null when it isn't a web or mail link. */
export function linkHref(raw: string): string | null {
  const text = raw.trim();
  try {
    const url = new URL(BARE_HOST.test(text) ? `https://${text}` : text);
    return PROTOCOLS.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
