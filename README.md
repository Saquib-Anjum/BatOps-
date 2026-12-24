# BatOps

**You sleep. BatOps protects.**

BatOps is an autonomous software reliability platform for monitoring an
authorized application, investigating failures, preparing verified repairs,
and giving developers a clear morning report. It is designed around a
controlled workflow:

```text
Monitor → Detect → Investigate → Repair → Test → Quality Gate → Pull Request → Report
```

BatOps separates the web dashboard, API, and worker so a running patrol can
continue even when a developer's browser or SSH connection is closed. Patrols,
incidents, agent actions, test results, quality results, and recovery events
are designed to be recorded with explicit statuses.

## What BatOps does

### Developer dashboard

- Public landing page and authenticated user account flow.
- Protected operations dashboard at `/dashboard`.
- Repository configuration for an authorized project.
- Patrol configuration for duration, interval, schedule, and repair attempts.
- Activity timeline for workflow events and agent status.
- Incident, execution, pull request, quality, and morning report views.
- Settings for timezone, notifications, and account sessions.
- Responsive dark command-center interface with keyboard navigation and
  reduced-motion support.

### Reliability workflow

The planned workflow uses two cooperating agents and deterministic tools:

1. **BatSignal** monitors allowlisted health endpoints and collects sanitized
   evidence when a failure is detected.
2. **BatSignal** investigates the authorized repository and produces a typed
   repair plan with affected files, evidence, and confidence.
3. **DarkKnight** prepares an isolated workspace and generates the smallest
   practical repair.
4. The system runs repository tests, type checks, build, and quality analysis
   against the candidate change.
5. A pull request is created only after the result and limitations are
   recorded.
6. The report summarizes completed work, unresolved incidents, checks, and
   pull request links.

Failed tests or quality gates must never be presented as verified repairs.
Retries must be idempotent so they do not create duplicate incidents,
branches, or pull requests.

## Current implementation status

The current repository provides the web foundation and operations API:

- Email/password authentication with Better Auth.
- Protected routes and server-side session identity.
- Repository registration and ownership checks.
- Patrol request persistence, validation, scheduling fields, and cancellation.
- Dashboard overview, activity, incident, execution, pull request, quality,
  report, integration, and settings API contracts.
- Authenticated activity-stream endpoint with cursor-based reconnection.
- Prisma database schema and committed migrations.
- Public documentation pages at `/docs`.

Repository registration stores configuration; it does not grant GitHub access.
The [worker](docs/agent-integration.md) defaults to controlled fixtures. Opt-in review mode supports a single authorized TypeScript health module, isolated checks and local candidate commits.
[Bounded CI schedules](docs/api.md#v2-bounded-ci-schedules) support opt-in discovery on one approved revision. General repairs, automated publication and live overnight acceptance remain pending. Review mode reports missing exact-commit quality evidence as unverified.

## Architecture

```mermaid
flowchart LR
  Web[React web dashboard] -->|REST and SSE| API[Express API]
  API --> Auth[Better Auth sessions]
  API --> DB[(Neon PostgreSQL)]
  DB --> Worker[Omega worker]
  Worker --> Investigator[BatSignal investigator]
  Worker --> Repair[DarkKnight repair engineer]
  Repair --> Tirion[Tirion]
  Repair --> Tests[Tests and quality checks]
  Repair --> GitHub[Authorized GitHub repository]
  Worker --> Runs[Durable run checkpoints and logs]
```

## How a patrol works

This is the intended high-level path from a configured repository to a
developer-facing result:

```mermaid
flowchart TD
  Start[User starts or schedules a patrol] --> Monitor[BatSignal monitors an allowlisted health check]
  Monitor -->|Healthy| Continue[Continue monitoring]
  Monitor -->|Failure| Investigate[Investigate logs and repository evidence]
  Investigate --> Plan[Create an evidence-based repair plan]
  Plan --> Repair[DarkKnight prepares an isolated repair workspace]
  Repair --> Tirion[Tirion generates a minimal candidate patch]
  Tirion --> Verify[Run tests, typecheck, build, and quality checks]
  Verify -->|Pass| PR[Create or update an authorized pull request]
  Verify -->|Fail| Review[Record failure and request review]
  PR --> Report[Publish activity and morning report data]
  Review --> Report
```

The dashboard receives the API's persisted state and activity events. It does
not invent incidents, test results, quality gates, or pull requests.

## Recovery and durability

Omega is intended to own durable workflow state, while Neon provides the
dashboard-facing projection. Important steps are checkpointed so a worker
restart can resume the same run instead of repeating completed side effects:

```mermaid
flowchart LR
  Event[Workflow event] --> Checkpoint[Omega checkpoint]
  Checkpoint --> Disk[Persistent run logs]
  Checkpoint --> Database[Neon projection]
  Restart[Worker restart] --> Load[Load last valid checkpoint]
  Load --> Reconcile[Reconcile database and external effects]
  Reconcile --> Resume[Resume with same run ID]
  Resume --> Event
```

## Technology and integrations

| Area | Technology | Role |
| --- | --- | --- |
| Web | React, Vite, strict TypeScript | Dashboard, forms, activity views, and user guide |
| UI | Tailwind CSS, shadcn/ui, Lucide React, Motion | Accessible command-center interface |
| Client state | React Router, RTK Query, React Hook Form, Zod, Recharts, Sonner | Routing, server data, forms, validation, charts, and notifications |
| API | Node.js, Express, TypeScript, Better Auth, Pino, SSE | Authenticated REST API, sessions, logging, and live activity events |
| Data | Prisma and Neon PostgreSQL | Schema, migrations, durable application data, and dashboard projections |
| Orchestration | Omega | Durable workflow execution, scheduling, checkpoints, and recovery |
| Repair generation | Tirion | Primary repair/build tool used by DarkKnight for candidate changes |
| Repository automation | Octokit and GitHub | Authorized repository inspection and pull request operations |
| Quality | SonarQube Cloud | Candidate commit quality and gate analysis |
| Infrastructure | AWS EC2, PM2, GitHub Actions | Worker/API hosting, process management, and CI/CD |
| Safety | Isolated execution sandbox | Limits untrusted repository and model-output execution |

BatSignal, DarkKnight, and BatCore have distinct responsibilities: BatSignal
investigates, DarkKnight repairs, and BatCore is the Omega workflow
orchestrator. Robin (testing), Guardian (quality), and Alfred (reporting) are
deterministic tools/functions rather than additional AI agents.

### Repository layout

| Path | Responsibility |
| --- | --- |
| `apps/web` | React, Vite, routing, dashboard, forms, API client, and user guide |
| `apps/api` | Express server, Better Auth, validation, ownership checks, and REST/SSE endpoints |
| `apps/worker` | Worker orchestration, agents, tools, scheduling, checkpoints, and reports |
| `packages/database` | Prisma schema, migrations, and generated database client |
| `packages/shared` | Shared TypeScript contracts and validation types |
| `packages/integrations` | Reusable integration adapters |
| `docs` | API, development, deployment, and recovery documentation |

## Getting started

See the [developer guide](docs/development.md) for supported setup,
configuration, verification, security, and documentation maintenance. The
[deployment guide](docs/deployment.md) covers Windows, Ubuntu, EC2, and
recovery procedures.

### Requirements

- Node.js 22.12+ (or Node 24/26).
- pnpm 10.32.1.
- A development Neon PostgreSQL database when running the API.

Install from the repository root:

```bash
pnpm install --frozen-lockfile
```

Copy `apps/web/.env.example` to `apps/web/.env` and set:

```dotenv
VITE_API_URL=http://localhost:5000
```

Copy `apps/api/.env.example` to `apps/api/.env`. Configure the pooled and
direct Neon URLs, a unique `BETTER_AUTH_SECRET`, and these local origins:

```dotenv
HOST=127.0.0.1
PORT=5000
BETTER_AUTH_URL=http://localhost:5000
FRONTEND_URL=http://localhost:5173
```

Start the applications in separate terminals:

```bash
pnpm dev:api
pnpm dev:web
```

Open `http://localhost:5173`. The in-app user guide is available at
`http://localhost:5173/docs`.

| Command | Purpose |
| --- | --- |
| pnpm install --frozen-lockfile | Install dependencies |
| pnpm db:generate | Generate Prisma Client in @batops/database |
| pnpm db:migrate | Apply committed migrations to the configured direct database |
| pnpm dev:web | Start @batops/web on localhost:5173 |
| pnpm dev:api | Start @batops/api on 127.0.0.1:5000 with apps/api/.env |
| pnpm dev:worker | Start the Linux Omega worker in the configured mode |
| pnpm lint | Check source with Biome |
| pnpm typecheck | Check all TypeScript sources |
| pnpm test | Run the Vitest suite with one worker and disposable database fixtures |
| pnpm build | Type-check and build the API, web app and worker |

The browser uses Better Auth's React client with HTTP-only session cookies.
Express derives user identity from the session and enforces ownership.
`@batops/shared` contains shared response contracts. Prisma uses the pooled
Neon runtime URL and the direct URL for migrations. Tests do not certify live
Neon or external provider behavior.

## API overview

The API is under `/api` and uses Better Auth session cookies. Key endpoints are:

- `GET /api/health` and `GET /api/ready` for liveness and database readiness.
- `/api/auth/*` for authentication and session operations.
- `/api/dashboard/overview` for the signed-in dashboard summary.
- `/api/repositories` and `/api/patrols` for project and patrol configuration.
- `/api/incidents`, `/api/executions`, and `/api/activity` for workflow data.
- `/api/activity/stream` for authenticated server-sent events.
- `/api/pull-requests`, `/api/quality`, and `/api/reports` for result views.
- `/api/settings` and `/api/integrations` for user configuration.

See [docs/api.md](docs/api.md) for validation rules, ownership behavior, and
currently unsupported operations.

## Security model

- Identity comes from Better Auth sessions, not client-supplied user IDs.
- Resource endpoints and activity streams enforce ownership server-side.
- Secrets stay outside the repository and are never exposed in `VITE_*`
  variables.
- Repository content, logs, and model output are treated as untrusted input.
- Monitoring targets must be allowlisted and protected against SSRF.
- Worker execution must use an isolated, non-root, resource-limited sandbox.
- Human review is required before merge or deployment.

## Documentation

- [Phase 6 recovery demo and six-hour watch](docs/phase-6-demo.md)

- [Developer guide](docs/development.md) — setup, configuration, verification,
  security, and documentation workflow.
- [API notes](docs/api.md) — endpoint behavior, validation, and limitations.
- [Development and deployment](docs/deployment.md) — environment and recovery
  procedures.
- [Local run guide](RUN-LOCAL.md) — local web client, AWS API, and SSH tunnel.

When adding a feature, document the supported workflow, configuration,
security boundaries, expected result, and current limitations. Clearly label
fixtures, mocks, and unavailable integrations.


For a public TypeScript repository with a failing push workflow, see [CI patrol setup and verification](docs/ci-review.md).
