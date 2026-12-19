# BatOps-

**You sleep. BatOps protects.**

BatOps is a Night Shift project for overnight software reliability. The public homepage is at / and the authenticated BatCave is at /dashboard. Start the web client with pnpm dev:web. Repository registration saves configuration only; patrol requests persist, but no worker performs monitoring, repairs, quality checks or report generation yet. The dashboard uses the operations API, not seeded metrics.

OpenAI Codex assisted with the Phase 2 UI, original SVGs and browser checks. Tirion was unavailable locally. Signed-in preview checks used browser fixtures, not a live account.

## Getting started

See [development setup and recovery](docs/deployment.md) for Windows and Ubuntu instructions and [API notes](docs/api.md) for current endpoints. Use Node 22.24 and pnpm 10.32.1. Run from the workspace root.

| Command | Purpose |
| --- | --- |
| pnpm install --frozen-lockfile | Install dependencies |
| pnpm db:generate | Generate Prisma Client in @batops/database |
| pnpm db:migrate | Apply committed migrations to the configured direct database |
| pnpm dev:web | Start @batops/web on localhost:5173 |
| pnpm dev:api | Start @batops/api on 127.0.0.1:5000 with apps/api/.env |
| pnpm dev:worker | Reports unavailable until Phase 4 |
| pnpm lint | Check source with Biome |
| pnpm typecheck | Check all TypeScript sources |
| pnpm test | Run HTTP session tests and verify the auth migration with Prisma and embedded PGlite (not live Neon) |
| pnpm build | Type-check and compile the API and web app |

The browser uses Better Auth's React client with HTTP-only session cookies. Express handles auth before JSON parsing and derives overview identity from the session. @batops/shared contains the response contracts. Prisma uses a PostgreSQL driver adapter with the Neon pooled runtime URL. Migrations use the direct URL. Tests require no cloud credentials.

## Night Shift

OpenAI Codex assisted with Phase 1 and Phase 3 planning, code and tests. Tirion must be the primary build tool for the hackathon. Its use and the Omega run have yet to be demonstrated. See the [official rules](https://www.wemakedevs.org/hackathons/nightshift/rules) and [submission checklist](https://www.wemakedevs.org/hackathons/nightshift). Before submission choose an open-source license, verify public visibility and the event quality gate, document a six-hour unattended run, and provide the recovery demo and feedback form.

