# Developer guide

This guide describes the supported development workflow for BatOps. It is
written for a new contributor working from a clean checkout; it does not
depend on a particular editor, browser, agent, or previous implementation
session.

## Prerequisites

- Node.js 22.12+ (or Node 24/26) and pnpm 10.32.1.
- A checkout of this repository and an authorized branch for your work.
- A development Neon PostgreSQL database only when running the API.
- AWS/EC2 access only for the shared backend workflow described in
  [deployment.md](./deployment.md). Never use production credentials locally.

Install dependencies from the repository root:

```bash
pnpm install --frozen-lockfile
```

## Configure the web client

Copy `apps/web/.env.example` to `apps/web/.env` and set:

```dotenv
VITE_API_URL=http://localhost:5000
```

The web client uses this value as the backend origin and sends session cookies
with API requests. In development, an omitted value falls back to
`http://localhost:5000`. The value may include a trailing `/api`, which is
normalized away.

For a production build, `VITE_API_URL` is required and must be a public HTTPS
origin. Do not include `/api`, credentials, query parameters, or fragments.
Do not put secrets in any `VITE_*` variable: Vite embeds these values in the
browser bundle at build time. The API base path is added by the client as
`/api/`.

## Configure the API

Copy `apps/api/.env.example` to `apps/api/.env`. Set the pooled Neon URL in
`DATABASE_URL`, the direct Neon URL in `DIRECT_DATABASE_URL`, and a unique
`BETTER_AUTH_SECRET`. Keep the file outside Git and restrict its permissions.
Optional GitHub OAuth values belong here as well, never in the web environment.

Use `BETTER_AUTH_URL=http://localhost:5000` and
`FRONTEND_URL=http://localhost:5173` for local development. The API binds to
`127.0.0.1:5000` by default. The database URL used for migrations must point
to the intended development database before applying a migration.

## Run the applications

For a local web-only preview:

```bash
pnpm dev:web
```

For the full development flow, run the API in its authorized environment and
the web client locally:

```bash
pnpm dev:api
pnpm dev:web
```

If the API runs on EC2, use the SSH tunnel in [RUN-LOCAL.md](../RUN-LOCAL.md),
then verify both probes before signing in:

```powershell
curl.exe -i http://localhost:5000/api/health
curl.exe -i http://localhost:5000/api/ready
```

The health probe checks process liveness. The readiness probe checks database
connectivity. Check migrations separately. See [fixture worker setup](crash-recovery.md) for controlled patrol execution.

## Database and verification

After a schema or dependency change, run the checks in this order:

```bash
pnpm db:generate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Run `pnpm db:migrate` only against an authorized development or deployment
database after confirming the target. Tests use disposable embedded PostgreSQL
fixtures and do not certify live Neon behavior. External integrations should
be mocked in unit tests; label demo fixtures as demo data and never present
them as live monitoring results.

## Security and ownership rules

- Derive the current user from the Better Auth session on the server.
- Enforce ownership for every resource endpoint and authenticated SSE stream.
- Keep credentials on AWS or in the approved secret store; never commit them.
- Treat repository content, logs, and model output as untrusted input.
- Do not execute arbitrary repositories on the host or expose the API port
  publicly during development.
- Do not claim that a worker, repair, quality gate, or report is live unless
  the corresponding integration has actually run.

## Documentation workflow

When adding a feature, update the docs that a new developer needs in the same
change:

1. Update the relevant command, environment variable, endpoint, or limitation.
2. Explain the supported workflow and expected result, not personal tooling or
   temporary troubleshooting steps.
3. Keep examples copyable and use placeholders for secrets and hostnames.
4. State whether a result is live, mocked, fixture-backed, or unavailable.
5. Link to the source of truth: [API notes](./api.md),
   [deployment runbook](./deployment.md), or the user guide in the web app.
6. Run the verification commands above and include any remaining limitation.

Keep route slugs stable in `apps/web/src/pages/DocsPage.tsx`; existing links
and bookmarked guide pages depend on them. Update `README.md` when the normal
developer workflow changes.

## Try the frontend

Run `pnpm dev:web` and open http://localhost:5173/demo for the recorded walkthrough. The demo requires no login, API or provider credentials. Use the second step to compare the original and repaired checks against different HTTP responses.

For personal patrols, start the configured API and sign in. Choose **Repositories**, paste a GitHub URL and save it. The app selects the project in **Night Patrol**. Save a draft, queue immediately or choose a future local time. **Patrol details** shows activity for that request and the report when available. A queued request can remain pending until an operator configures the [worker](agent-integration.md) for that account and repository.
