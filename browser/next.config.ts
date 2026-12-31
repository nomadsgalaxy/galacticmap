import path from "node:path";
import type { NextConfig } from "next";

// The browser edition: a static export of the same canvas, with boards kept in the visitor's browser.
// Build it with `npm run build:browser`; the site lands in browser/out.
const nextConfig: NextConfig = {
  output: "export",
  // GitHub Pages serves a project site from /<repo>/. Set BASE_PATH="" for a site at the root of a domain.
  basePath: process.env.BASE_PATH ?? "/galacticmap",
  // Pages become folders with an index.html, which is what a static host can serve.
  trailingSlash: true,
  // The canvas lives outside this folder, in ../app.
  turbopack: { root: path.join(__dirname, "..") },
};

export default nextConfig;
