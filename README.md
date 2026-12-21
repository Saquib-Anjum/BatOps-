# BatOps-

**You sleep. BatOps protects.**

BatOps is a Night Shift project for overnight software reliability. The public homepage is at / and the authenticated BatCave is at /dashboard. Start the web client with pnpm dev:web. Repository registration saves configuration only; patrol requests persist, but no worker performs monitoring, repairs, quality checks or report generation yet. The dashboard uses the operations API, not seeded metrics.

OpenAI Codex assisted with the Phase 2 UI, original SVGs and browser checks. Tirion was unavailable locally. Signed-in preview checks used browser fixtures, not a live account.

## User guide

Run `pnpm dev:web` after setup and open [the searchable guide](http://localhost:5173/docs). The guide works without signing in. Saving changes requires the API and a session.

| Task | Guide |
| --- | --- |
| Save your first draft | [Quick start](http://localhost:5173/docs/start) |
| Configure a project | [Repositories](http://localhost:5173/docs/repositories) |
| Choose intervals, schedule and cancel | [Night Patrol](http://localhost:5173/docs/patrols) |
| Read events and export existing reports | [Activity and reports](http://localhost:5173/docs/activity) |
| Review preferences and sessions | [Account settings](http://localhost:5173/docs/settings) |
| Diagnose connection and queue issues | [Troubleshooting](http://localhost:5173/docs/help) |

Select a workflow stage with the pointer or use Tab and Enter to preview the planned sequence. The preview never queues work. Pause the skyline using the round control, or enable reduced motion in your operating system.

## Frontend development

Edit guide topics in `apps/web/src/pages/DocsPage.tsx`. Keep each slug stable for shared links. Check claims against [the API contract](docs/api.md). Register public pages in `routes/AppRoutes.tsx` under `apps/web/src`. Dashboard pages use `layouts/DashboardLayout.tsx` and `constants/navigation.ts`. Session checks run through `routes/ProtectedRoute.tsx` and the API enforces ownership.

After changes run `pnpm db:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `VITE_API_URL=https://3.107.33.25 pnpm build` in order. Route rendering tests use fixtures. For a browser check, search for UTC in Docs, open Schedule a patrol, then reload the topic URL. Check keyboard selection and reduced motion on the home page.

Codex implemented the interactive UI and guide with React, CSS and Canvas. Browser checks used Playwright and Chromium. Tirion was unavailable for this pass.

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
| VITE_API_URL=https://3.107.33.25 pnpm build | Type-check and compile the API and web app |

The browser uses Better Auth's React client with HTTP-only session cookies. Express handles auth before JSON parsing and derives overview identity from the session. @batops/shared contains the response contracts. Prisma uses a PostgreSQL driver adapter with the Neon pooled runtime URL. Migrations use the direct URL. Tests require no cloud credentials.

## Night Shift

OpenAI Codex assisted with Phase 1 and Phase 3 planning, code and tests. Tirion must be the primary build tool for the hackathon. Its use and the Omega run have yet to be demonstrated. See the [official rules](https://www.wemakedevs.org/hackathons/nightshift/rules) and [submission checklist](https://www.wemakedevs.org/hackathons/nightshift). Before submission choose an open-source license, verify public visibility and the event quality gate, document a six-hour unattended run, and provide the recovery demo and feedback form.

