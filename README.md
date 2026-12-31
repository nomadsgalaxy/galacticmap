<img src="public/logo.svg" alt="Galactic Map" width="72" height="72" />

# Galactic Map

A self-hostable, hybrid **moodboard + mind-map**. Drop images, color swatches, links, text, spreadsheets, and live "variable trackers" onto an infinite canvas, connect them with smart orthogonal connectors, group them into labelled clouds, and publish a read-only public view that anyone can browse (and optionally suggest changes to).

Galactic Map by [NomadsGalaxy](https://www.nomadsgalaxy.com).

## Features

- **Infinite canvas** with pan/zoom, rotation, drag-resize, alignment guides and a gentle grid.
- **Node types** — rich-text (Markdown), images (cropped/zoomed, auto-optimized on upload), color swatches, link cards, spreadsheets with formulas (Excel-style: type to edit, arrows to move, Delete clears a cell, right-click to insert or delete rows and columns), and variable trackers.
- **Smart connectors** — original orthogonal router (clean L/Z/U routing that bends around nodes), line-jumps where trails cross, manual waypoints, and a directional comet that shows flow.
- **Trackable variables** — write `$cost(30)` anywhere and reference it (`Sum($cost)`, `Avg($cost)`) in spreadsheets, trackers, or a HUD; spreadsheet cells can export their result as a variable too. Readable over the API.
- **Grouping** into labelled, colored clouds; tags and tag filtering; branch focus and collapse.
- **Collaboration** — realtime multi-cursor editing, plus a moderated public-suggestions workflow for anonymous visitors.
- **Sharing** — publish a board to a read-only public link with a clean "stream" mode. While a board is published, the images on it can be fetched by anyone who has their address; unpublishing closes that (browsers and CDNs may keep a cached copy for up to a day).
- **Keyboard-first** — hold a node-type key (Tab = text, C = color, L = link, S = spreadsheet, V = tracker) and press an arrow to spawn a connected node in that direction; ⌘/Ctrl+K command palette.

## Tech stack

Next.js (App Router) · React 19 · [React Flow](https://reactflow.dev) (`@xyflow/react`) · Prisma + SQLite (swap the datasource for Postgres) · Auth.js v5 · Tailwind CSS 4 · Material 3 tokens.

## Self-hosting

Requirements: Node.js 20+.

```bash
git clone https://github.com/nomadsgalaxy/galacticmap.git
cd galacticmap
npm install

cp .env.example .env          # then fill in the values below
npx prisma migrate deploy     # create the SQLite schema
npm run dev                   # http://localhost:3000
```

Minimum `.env`:

- `DATABASE_URL` — defaults to a local SQLite file at `data/app.db`.
- `AUTH_SECRET` — generate with `openssl rand -base64 32`.
- `ADMIN_EMAILS` — comma-separated emails that get instance-admin rights.

Optional integrations (GitHub/GitLab OAuth, an Anthropic API key for the AI features, Cloudflare Turnstile for anonymous-suggestion challenges) are documented in `.env.example`; each feature stays hidden until its keys are present.

For production: `npm run build` then `npm run start`. Uploaded images and the SQLite database both live under `data/` — back up that one folder.

## Browser edition

The browser edition is the same canvas as a static site, for trying Galactic Map or keeping a few boards without running a server. There are no accounts, and your boards stay in your own browser.

```bash
npm install
npm run preview:browser       # http://localhost:4173/galacticmap/
```

`npm run build:browser` writes the site to `browser/out`, ready for any static host. It expects to live under `/galacticmap/`. Set `BASE_PATH` when you build to change that, for example `BASE_PATH=/boards`, or `BASE_PATH=` for the root of a domain. The workflow in `.github/workflows/pages.yml` builds it and publishes it to GitHub Pages from `main`.

- **Boards live only in that browser.** Clearing the browsing data deletes them, so use Export on the board list as your backup. The file includes the images.
- **What's left out:** accounts, live collaboration, public shares and suggestions, AI features, the API, MCP, version history, the Galaxy view and automatic link previews. They all need the server.
- **Moving boards:** both editions use the same export file, so a board can move either way. Groups are the exception: the hosted edition doesn't export or import them yet.
- **Use one tab per board.** Two tabs on the same board don't see each other's changes, and an undo in one can overwrite the other.

## Docs

- [`docs/architecture.md`](docs/architecture.md): how the code is laid out.
- [`deploy/README.md`](deploy/README.md): the GitHub auto-update timer.
- [`docs/connector-routing.md`](docs/connector-routing.md): the connector router spec.
- `plan.md` / `log.md`: the original spec and the build log.

## License

Galactic Map is released under the **Open Community License v1.1** with the **SWAtt v1** (software attribution) and **Micro v1** (micro-business) add-on conditions — see [`LICENSE`](./LICENSE) and the [`NOTICE`](./NOTICE) summary.

In short: you're free to use, modify, and redistribute it, including commercially up to €1,000,000 annual gross revenue; derivatives must keep the license and a visible "Galactic Map by NomadsGalaxy" attribution.
