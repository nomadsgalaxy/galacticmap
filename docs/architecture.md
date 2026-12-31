# How the code is laid out

A map of the repo so you can find things fast. For why it's built this way, `plan.md` has the full spec and
decisions; `log.md` is the history.

## The big picture

One Next.js 16 app (App Router, `cacheComponents: true`) that does everything: pages, Server Actions, REST
API and SSE streams. It talks to SQLite through Prisma and keeps uploads on local disk under `data/`. Two
optional sidecars sit next to it:

- `collab-server/` is a Yjs WebSocket relay for live multiplayer (cursors + co-editing). Off unless
  `NEXT_PUBLIC_COLLAB_URL` is set. The DB stays the source of truth; this only relays.
- `mcp-server/` is a stdio MCP server that wraps `/api/v1`, so Claude and other MCP clients can read and edit
  boards with a personal API token. See its README.

Heads up, this isn't the Next.js most docs describe. Read `node_modules/next/dist/docs/` before changing
routing, caching or Server Actions (see `AGENTS.md`).

## Pages (`app/`)

| Route | What it is |
|---|---|
| `/` | Board manager (your boards) |
| `/login`, `/signup` | Auth (`app/(auth)/`). Email/password plus GitHub/GitLab OAuth when keys exist |
| `/boards/[id]` | The editor (`app/(editor)/boards/[id]/`) |
| `/boards/[id]/share`, `/members`, `/history` | Publish settings, membership/invites, saved versions |
| `/p/[secret]` | Public read-only view of a published board, with suggestions and votes |
| `/embed/[secret]` | Bare read-only embed (used by the galacticmap.app landing page) |
| `/galaxy` | Cross-board view: every board you can see, plus "hyperlanes" between them |
| `/invite/[token]` | Accept a board invitation |
| `/settings/account`, `/settings/tokens` | Account deletion, API tokens |
| `/admin` | Instance admin (only for `ADMIN_EMAILS`) |
| `/privacy` | Privacy policy |

## API (`app/api/`)

- `api/v1/*`: the public REST API. Bearer `gbk_…` tokens, scoped read or read/write, same RBAC as the UI.
  Boards, nodes, edges, variables, `me`, plus `boards/:id/outline` (the board as text for agents),
  `boards/:id/snapshot` (the board as a PNG with numbered nodes), `boards/:id/nodes/:nodeId/image` (an
  image node's picture, scaled), `boards/:id/assets` (image upload with a token) and `boards/:id/changes` (batched changes, applied or proposed). Writes are pushed live to open editors
  as `graph` frames on the editor stream. Shared helpers (`json`, `authed`, `readJson`) live in `api/v1/`.
- `api/boards/[id]/graph` (PATCH): the editor's save path. `export` and `boards/import` handle the portable
  board format. `live` and `suggest-stream` feed the realtime spectator and suggestion streams.
- `api/p/[secret]/*`: public endpoints for a published board: graph, SSE stream, suggest, vote, list
  suggestions. Rate limited, and Turnstile-gated when it's configured.
- `api/assets`: image upload and serving. `api/unfurl`: link-card previews. `api/auth`: Auth.js.

## Server logic (`app/lib/`)

| File | Does |
|---|---|
| `db.ts` | Prisma client singleton |
| `types.ts` | Shared types and **`parseNodeData`**, the Zod gate every `node.data` passes through. New node types or fields must be added here or saves fail or get stripped |
| `authz.ts` | Role → capability map. Default deny. The only place permissions are decided |
| `session.ts`, `auth-config.ts` | Current principal; which sign-in methods are on |
| `boards.ts`, `board-service.ts`, `board-actions.ts`, `board-io.ts` | Board reads, writes, Server Actions, import/export |
| `share-actions.ts`, `public-db.ts` | Publishing a board subset and reading the public snapshot |
| `member-actions.ts`, `version-actions.ts`, `tag-actions.ts`, `token-actions.ts` | Members/invites, versions, tags, API tokens |
| `api-token.ts` | Token minting. Only the sha256 is stored |
| `agent-service.ts` | The agent side of the API: `describe_board` and `apply_changes` (batched ops with refs, apply or propose) |
| `board-outline.ts`, `board-layout.ts`, `board-snapshot.ts` | The board-as-text outline for agents, free-space placement and clustering, and the board drawn as SVG. All pure, tested in `scripts/test-agent.mjs` |
| `agent-images.ts` | Images for agents: an image node's picture, the snapshot rasterized with sharp, and token uploads (type taken from the decoded bytes). Same board gates as the rest of the API |
| `variables.ts` | `$var(...)` parsing and `Sum`/`Avg` evaluation. Pure TS, safe on client and server |
| `galaxy.ts`, `galaxy-actions.ts` | Cross-board view and links |
| `ai.ts`, `ai-actions.ts` | Generate map, expand node, summarize. Hidden unless `ANTHROPIC_API_KEY` is set |
| `live-bus.ts` | In-memory per-board event bus for the public SSE stream. Single instance only |
| `ratelimit.ts`, `net.ts` | In-memory token bucket; real client IP behind `TRUSTED_PROXY_HOPS` |
| `tidy.ts` | Tidy up: packs loose cards, keeps linked ones as arranged, brings lost ones back. Pure, tested in `scripts/test-tidy.mjs` |
| `place-cards.ts` | Where new cards and batches of images land. Pure, tested in `scripts/test-place-cards.mjs` |
| `graph-changes.ts` | What an undo changed, so its save leaves everyone else's work alone. Pure, tested in `scripts/test-graph-changes.mjs` |
| `cache-tags.ts` | Cache tag names, shared by readers and mutators |
| `admin.ts`, `admin-actions.ts` | Instance-admin reads and actions |
| `feedback.ts`, `feedback-actions.ts` | The footer's feedback form: checks and saves what people send. It's read at `/admin` |
| `storage/driver.ts` | Local disk storage for uploads (`data/uploads`). Swap point for S3/R2 |
| `theme/` | Material 3 colour derivation and the theme manager |

`live-bus.ts` and `ratelimit.ts` are in-memory, which is fine for the one container we run. Going to more than
one instance means swapping both for Redis.

## Editor (`app/(editor)/boards/[id]/_components/`)

`BoardCanvas.tsx` is the React Flow canvas. `nodes/` has one component per node type (text, image, link,
swatch, spreadsheet, tracker, cloud). `edges/` has the connector rendering and the orthogonal router, which is
specified in `docs/connector-routing.md`. Also here: `Inspector`, `CommandPalette` (Ctrl/⌘+K), `TagPanel`,
`VariablesContext`, and PNG/SVG/PDF export.

Shared UI used outside the editor (theme picker, bug reporter, import button, invite form) is in
`app/_components/`.

The canvas never calls the server directly. Everything it saves or loads goes through
`app/lib/board-client.ts`, which wraps the Server Actions and API routes.

## Browser edition (`browser/`)

A second, small Next.js app that builds to static files (`npm run build:browser`) and reuses the canvas above.
It's separate because the main app's Server Actions, API routes and auth can't be exported statically.

- `board-client.ts` replaces `app/lib/board-client.ts` through a path alias in `browser/tsconfig.json`. It has the
  same exports, saved to IndexedDB. Add an export to one and you need it in the other. `HOSTED` is false there, and
  the canvas uses it to hide what needs a server.
- `db.ts` is the IndexedDB layer: one record per board, one per image.
- `board-file.ts` writes and reads the export file. Imports are untrusted, so every field is checked there. Tested in
  `scripts/test-board-file.mjs` (`npm run test:browser`).
- A board opens at `/board/#<id>`, because a static host can't serve a page per board.

## Data (`prisma/schema.prisma`)

Users and boards: `User`, `Board`, `BoardMembership`, `Invitation`. Board content: `Node`, `Edge`,
`NodeGroup`, `Asset`, `BoardVersion`, `CrossBoardLink`. Publishing: `PublicShare`, `PublicShareNode`,
`PublicShareEdge`. Suggestions: `Suggestion`, `SuggestionVote`, `SuggestionThrottle`. API: `ApiToken`.
Feedback: `Feedback`.

Local dev DB is `data/app.db`. Change the schema with `npm run db:migrate`; prod applies migrations on container
start.

## Scripts and tests

There's no test runner. `scripts/test-*.mjs` are standalone checks you run with `node` (orthogonal routing, line
jumps, spreadsheet formulas, variables, collab, MCP and more). `scripts/mint-test-token.mjs` makes an API token for
local testing, and `scripts/optimize-assets.mjs` recompresses uploads.

## Licensing note

The app ships under the Open Community License (see `LICENSE` / `NOTICE`). Things like the connector router and
the formula engine are original implementations built from public algorithms, not ports of third-party code.
Keep it that way when adding features.
