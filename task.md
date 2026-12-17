# BatOps — Master Implementation Specification for Codex

> **You sleep. BatOps protects.**
>
> Detect. Investigate. Fix. Protect.

BatOps is a Batman-inspired autonomous software reliability engineer for the WeMakeDevs Night Shift hackathon. It patrols an authorized application overnight, detects failures, investigates root causes, proposes repairs, validates changes and delivers pull requests and morning reports. This README is both the product specification and the implementation prompt for Codex. Features described here are targets, not claims of completed functionality.

## 1. Instructions to Codex

Act as a senior TypeScript full-stack engineer, agent engineer, security engineer and UI designer. Plan first, then build. Inspect the repository, existing changes, installed tools and official documentation before modifying files. Preserve user changes and Git history. Create AGENTS.md with concise project conventions and commands. Implement one phase at a time, run tests and type checks, and report changed files, decisions, blockers and exact next steps. Start with Phase 1 only and wait for approval before the next phase. Do not push, deploy, change infrastructure, access SSH keys or modify files outside the project without explicit permission. Do not invent integration APIs or claim mock results are real. Follow hackathon start and submission rules; verify them before implementation.

## 2. Environment and architecture

| Component | Location |
|---|---|
| Local project | `C:\\Users\\Saquib Anjum\\Desktop\\batops` |
| Remote project | `/home/ubuntu/hackathon` |
| GitHub repository | `Saquib-Anjum/batops` (verify remote exists) |
| React frontend | Local Windows, port 5173 |
| Express API | AWS Ubuntu, port 5000 |
| Omega worker and Tirion | AWS Ubuntu |
| PostgreSQL | Neon hosted database |
| Code analysis | SonarQube Cloud |

Both directories are checkouts of the same repository; their names need not match. Use GitHub for synchronization, not Mutagen. Keep separate branches for autonomous changes. Never touch the existing AWS `~/switch` project. AWS previously had about 2 GB RAM, 4 GB swap and 4.5 GB free disk; recheck before installing dependencies. Limit concurrency to one. Do not run a local SonarQube server or PostgreSQL container unnecessarily.

```mermaid
flowchart TD
  UI[Local React BatCave] -->|REST and SSE over SSH| API[AWS Express and Better Auth]
  API --> DB[(Neon PostgreSQL)]
  API -->|Persist patrol request| DB
  DB --> W[AWS Omega worker BatCore]
  W --> A[BatSignal investigator]
  A --> B[DarkKnight repair engineer]
  B --> T[Tirion]
  B --> S[SonarQube Cloud]
  B --> G[GitHub]
  W --> D[(Durable disk checkpoints and logs)]
  W --> DB
```

The API and worker are separate processes. Persist patrol requests in Neon; use an atomic claim/lease or a documented Omega scheduling mechanism to prevent duplicate execution. The worker must continue when the laptop or SSH tunnel disconnects.

## 3. Stack

- Frontend: React, Vite, strict TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Motion, React Router, RTK Query, React Hook Form, Zod, Recharts, Sonner.
- API: Node.js, Express, TypeScript, Better Auth, Prisma, Neon PostgreSQL, Zod, Pino, SSE, Vitest.
- Worker: Omega, Tirion, Octokit, SonarQube Cloud, optional supplementary LLM provider only if needed.
- Infrastructure: pnpm workspaces, GitHub Actions, AWS EC2, PM2, isolated execution sandbox.

Use a compatible Node version (AWS previously reported Node 22.24.0); inspect package engine requirements. Pin compatible dependencies and commit the lockfile. Avoid Redis, Kubernetes and unnecessary services.

## 4. Folder structure

```text
batops/                         # Local Desktop folder; remote checkout is ~/hackathon
├── apps/
│   ├── web/
│   │   ├── public/             # Original logo.svg, favicon.svg
│   │   ├── src/
│   │   │   ├── components/{ui,common,landing,auth,dashboard,agents,charts}/
│   │   │   ├── features/{auth,repositories,patrols,incidents,executions,activity,quality,reports}/
│   │   │   ├── pages/{landing,auth,dashboard}/
│   │   │   ├── layouts/
│   │   │   ├── routes/
│   │   │   ├── hooks/
│   │   │   ├── lib/{auth-client.ts,utils.ts}/
│   │   │   ├── store/{store.ts,hooks.ts,api.ts}/
│   │   │   ├── styles/
│   │   │   ├── App.tsx
│   │   │   └── main.tsx
│   │   ├── .env.example
│   │   ├── vite.config.ts
│   │   └── package.json
│   ├── api/
│   │   ├── src/
│   │   │   ├── config/
│   │   │   ├── lib/{auth.ts,logger.ts,env.ts}/
│   │   │   ├── middleware/
│   │   │   ├── modules/{users,repositories,integrations,patrols,incidents,executions,activity,pull-requests,quality,reports,settings}/
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   ├── tests/
│   │   ├── .env.example
│   │   └── package.json
│   └── worker/
│       ├── src/
│       │   ├── agents/{batsignal.ts,darkknight.ts}/
│       │   ├── tools/{monitoring.ts,repository.ts,tirion.ts,testing.ts,sonarqube.ts,github.ts}/
│       │   ├── workflows/{night-patrol.ts,incident-repair.ts}/
│       │   ├── scheduler/
│       │   ├── persistence/{checkpoints.ts,events.ts,database-sync.ts}/
│       │   ├── sandbox/
│       │   ├── reports/morning-report.ts
│       │   ├── config/env.ts
│       │   └── index.ts
│       ├── runs/               # Runtime data, ignored by Git
│       ├── tests/
│       ├── .env.example
│       └── package.json
├── packages/
│   ├── database/{prisma,src,package.json,prisma.config.ts}
│   ├── shared/{src,package.json}
│   └── integrations/{src,package.json}
├── demo-app/
├── docs/{architecture.md,api.md,deployment.md,crash-recovery.md}
├── scripts/
├── .github/workflows/ci.yml
├── .gitignore
├── AGENTS.md
├── README.md
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── tsconfig.base.json
└── package.json
```

Brace notation abbreviates sibling files/directories. Each backend module may contain routes, controller, service, schemas and types. Keep adapters in packages/integrations and worker-specific tool wrappers in apps/worker; avoid duplicate implementations. Create directories as needed, not empty scaffolding for its own sake.

## 5. Visual design — BatCave

Build an original Batman-inspired command center, not a copy of Batman artwork or logos. Use a geometric bat-like SVG mark, restrained cinematic styling and a premium developer dashboard inspired by Linear and Vercel. No copyrighted movie assets or fake customer statistics.

| Token | Color |
|---|---|
| Background | #080808 |
| Sidebar | #0D0D0D |
| Card | #121212 |
| Elevated | #191919 |
| Border | #262626 |
| Primary accent | #FACC15 |
| Secondary accent | #EAB308 |
| Text | #FAFAFA |
| Secondary text | #A1A1AA |
| Muted text | #71717A |
| Success | #22C55E |
| Error | #EF4444 |
| Warning | #F59E0B |
| Information | #38BDF8 |

Use Geist or Inter, JetBrains Mono for logs, compact headings, thin borders, 8–12px corner radii, accessible contrast, responsive sidebar, keyboard navigation and reduced-motion support. Use yellow sparingly for primary actions and active navigation. Provide skeletons, empty states, errors and toasts. Avoid excessive gradients and glowing cards.

### Public pages

Landing page: navbar with brand, features, how it works, GitHub, login and get started. Hero headline: **The Dark Knight of Software Reliability.** Subtitle: An autonomous AI engineer that patrols your codebase overnight and delivers verified fixes before you wake up. CTAs: Start Your Night Patrol and Explore BatOps. Include an original agent workflow visualization, technology integrations, incident-to-PR explanation, recovery and morning reports, footer. Use honest capability labels.

Authentication: `/login`, `/signup`; split screen with original bat geometry and tagline on left, accessible form on right. GitHub login, validation, password visibility, loading/error states. Add forgot/reset password and verification only when an email provider is configured.

### Protected dashboard

Sidebar: Overview, Repositories, Night Patrol, Live Activity, Incidents, Pull Requests, Quality Reports, Execution History, Morning Reports, Settings. Topbar: breadcrumbs, repository selector, system status, Start Night Patrol. User menu and logout.

| Route | Content |
|---|---|
| `/dashboard` | Actual counts, active patrol, two agent cards, recent incidents, workflow graph, quality summary, latest report |
| `/dashboard/repositories` | Authorized repo connection, branch, health endpoint, test/build configuration, Sonar project |
| `/dashboard/patrol` | Start/schedule, duration, interval, attempts, pause/resume/cancel if supported |
| `/dashboard/activity` | SSE timeline with timestamps, agent, severity, message, filters and reconnect state |
| `/dashboard/incidents` | Severity, status, root cause, affected files, repair plan and related execution |
| `/dashboard/pull-requests` | PR URL, changed files, test and quality status, review state |
| `/dashboard/quality` | Actual Sonar gate, findings, coverage and duplication when available |
| `/dashboard/executions` | Checkpoints, step timeline, retries, duration, recovery events |
| `/dashboard/reports` | Morning summary, unresolved issues, PR links, Markdown export |
| `/dashboard/settings` | Profile, integration status, timezone, preferences, sessions |

Use RTK Query for server data; avoid redundant Redux slices. SSE should reconnect with a cursor/event ID and deduplicate events. Do not fabricate live metrics. Display demo fixtures explicitly as demo data.

## 6. Better Auth and Neon

Implement email/password signup, login, logout, session retrieval and protected routes; add GitHub OAuth. Use official Better Auth Express handler, Prisma adapter and React client for installed versions. Generate the required User, Session, Account and Verification schema with supported tooling. Mount auth handler in the documented order relative to JSON parsing. Configure trusted origins and credentialed CORS for `http://localhost:5173`. Use HTTP-only session cookies, secure cookies in HTTPS production, no localStorage session tokens. Client requests must include credentials. Derive user identity from session and enforce ownership on every resource and SSE stream. Never return password hashes or provider secrets.

Neon: create a development project at https://console.neon.tech/; choose region close to AWS if available. Use pooled connection for runtime and direct connection for migrations as appropriate for installed Prisma version. Inspect Prisma configuration and driver adapter requirements; do not blindly copy older Prisma syntax. Use migrations, not destructive resets. GitHub OAuth login is distinct from repository access authorization.

## 7. Database models

Use UUIDs or consistent generated IDs, foreign keys, UTC timestamps, enums and indexes. Better Auth owns its authentication models. Application models:

| Model | Key fields |
|---|---|
| Repository | userId, githubRepositoryId, owner, name, fullName, defaultBranch, healthCheckUrl, testCommand, buildCommand, sonarProjectKey, monitoringEnabled |
| Integration | userId, provider, encrypted secret or secret reference, status |
| Patrol | userId, repositoryId, status, scheduledAt, startedAt, completedAt, durationMinutes, monitoringInterval, maxRepairAttempts, lease/heartbeat |
| Incident | repositoryId, patrolId, title, description, severity, fingerprint, status, rootCause, detectedAt, resolvedAt |
| WorkflowExecution | patrolId, incidentId, externalWorkflowId, status, currentStep, retryCount, checkpoint reference, timestamps |
| AgentExecution | workflowExecutionId, agentName, status, sanitized input/output/error, timestamps |
| ActivityEvent | workflowExecutionId, agentName, eventType, severity, message, metadata, createdAt |
| RepairAttempt | incidentId, workflowExecutionId, attemptNumber, branchName, commitSha, patchSummary, changedFiles, testStatus, qualityGateStatus, status |
| PullRequest | repositoryId, incidentId, repairAttemptId, githubPullRequestId, title, url, status |
| QualityReport | repositoryId, workflowExecutionId, commitSha, analysisId, qualityGateStatus, bugs, vulnerabilities, codeSmells, coverage, duplication |
| MorningReport | userId, patrolId, summary, content, incident and PR counts, createdAt |
| UserSettings | userId, timezone, notificationPreferences, defaultPatrolDuration |

Add unique constraints for repository ownership, incident deduplication within an appropriate active scope, repair attempts, external PR identifiers and event IDs. Index ownership, status, scheduled time and event cursor. Use transactions for atomic claims and related state changes. Store no unredacted secrets in logs or agent outputs.

## 8. API contract

Use `/api` prefix, Zod validation, consistent error envelopes, pagination and filters. Every resource endpoint checks ownership. Use rate limiting and safe error handling.

- Better Auth: `/api/auth/*` official routes.
- GET `/api/health`, `/api/ready`, `/api/dashboard/overview`.
- GET/POST `/api/repositories`; GET/PATCH/DELETE `/api/repositories/:id`.
- GET `/api/integrations`, `/api/integrations/github/repositories`; POST `/api/integrations/sonarqube`; DELETE `/api/integrations/:provider`.
- GET/POST `/api/patrols`; GET `/api/patrols/:id`; POST `/api/patrols/:id/{start,pause,resume,cancel}`.
- GET `/api/incidents`, `/api/incidents/:id`; POST `/api/incidents/:id/retry`.
- GET `/api/executions`, `/api/executions/:id`, `/api/executions/:id/steps`.
- GET `/api/activity`, `/api/activity/stream` (authenticated SSE).
- GET `/api/pull-requests`, `/api/pull-requests/:id`.
- GET `/api/quality/reports`, `/api/quality/repositories/:id`.
- GET `/api/reports`, `/api/reports/:id`, `/api/reports/:id/export`.
- GET/PATCH `/api/settings`.

Return explicit unsupported states rather than pretending pause/resume or integrations work.

## 9. Omega — mandatory implementation reference

Use the supplied Omega starter prompt as the foundation. Install only the following Omega packages from npm, never anything from the `@omega` scope:

```bash
pnpm --filter @batops/worker add @future-agi/omega-core @future-agi/omega-sdk @future-agi/omega-memory
```

Use `https://github.com/future-agi/omega` as the primary reference, especially:

- `examples/cookbook/39-crash-safe-workflow`
- `examples/cookbook/41-nightly-scheduled-agent`

Inspect these paths, package exports, actual SDK APIs and installed CLI help. If paths or APIs differ, document the discrepancy and use supported equivalents. Do not invent flags, methods or credentials. The global CLI installation does not replace project dependencies.

### Two cooperating agents

**BatSignal — Investigator:** monitor allowlisted health endpoints, collect sanitized logs, detect and deduplicate failures, inspect authorized repository context, identify likely root cause and affected files, produce a typed repair plan with evidence and confidence. Hand off to DarkKnight.

**DarkKnight — Repair engineer:** receive plan, prepare isolated workspace, invoke Tirion using documented non-interactive interface, produce minimal diff, run tests/typecheck/build, evaluate SonarQube quality for the exact candidate commit, create or update authorized PR and record outcome. Never auto-merge or deploy.

**BatCore** is Omega orchestration, not a third agent. **Robin** (testing), **Guardian** (quality), **Alfred** (reporting) are deterministic tools/functions, not separate AI agents in the MVP.

### Workflow

Monitor → Detect → Investigate → Repair → Test → Quality Gate → Pull Request → Report.

States: QUEUED, MONITORING, INCIDENT_DETECTED, INVESTIGATING, GENERATING_FIX, TESTING, QUALITY_CHECK, CREATING_PR, COMPLETED, FAILED, PAUSED, NEEDS_REVIEW, CANCELLED. Record every transition. Support manual and scheduled overnight runs, timezone-aware schedules, bounded retries, exponential backoff, timeouts, graceful shutdown and worker heartbeat. A failed test or gate must never be marked verified. If PR analysis requires a PR first, create a draft PR and mark ready only after checks pass. If the plan does not support candidate analysis, report that limitation rather than reusing an unrelated main-branch gate.

### Durable execution and disk logs

Use Omega's documented persistence and recovery mechanism as authoritative workflow state; Neon is the dashboard-facing projection unless a supported unified store is chosen. Persist after meaningful steps. Reconcile DB projection on restart. Keep disk data on persistent EBS, not temporary storage. Atomic writes, stable run IDs, event sequence IDs and idempotency keys are required. Reconcile external side effects (e.g. look up an existing PR by deterministic branch) before retrying. Do not implement a competing orchestration engine.

```text
apps/worker/runs/<execution-id>/
  events.jsonl
  checkpoint.json       # or Omega-native equivalent
  investigation.json
  repair-summary.json
  test-results.json
  quality-report.json
  morning-report.md
```

Log every step with UTC timestamp, run ID, agent/tool, status, duration and sanitized metadata. On restart, resume from last valid checkpoint, record recovery event, avoid duplicate PRs and incidents. Rotate or cap logs without deleting active checkpoints. Demonstrate process interruption and recovery.

## 10. External integrations and setup

### AWS and GitHub synchronization

Local PowerShell (after repository creation and initial commit):

```powershell
cd "$HOME\Desktop\batops"
git remote -v
git status
# Push only after reviewing and authorizing the commit.
ssh hackathon
```

AWS: if `~/hackathon` is completely empty, clone the repository into it; otherwise inspect Git status and remotes first, never overwrite existing files.

```bash
cd ~/hackathon
git clone https://github.com/Saquib-Anjum/batops.git .
# Subsequent updates, with clean working tree:
git pull --ff-only
pnpm install --frozen-lockfile
```

Use separate VS Code windows for local UI and AWS worker. Do not run the clone command if already initialized. Keep agent-generated changes on separate branches. Git identity and gh authentication must be verified independently on both machines.

### SSH tunnel

Windows PowerShell, keep running:

```powershell
ssh -N -o ExitOnForwardFailure=yes -L 5000:127.0.0.1:5000 hackathon
```

Bind AWS API to loopback for development. Local frontend uses `http://localhost:5000`. Do not open AWS port 5000 publicly. Test with `curl.exe http://localhost:5000/api/health` after API starts. Use localhost consistently for auth cookies and callback URLs. Production HTTPS deployment is a separate task.

### GitHub OAuth and repository access

Create OAuth App at https://github.com/settings/developers with homepage `http://localhost:5173` and callback `http://localhost:5000/api/auth/callback/github`. Store client ID/secret only on AWS. Verify callback path against Better Auth configuration.

For repository actions create a separate GitHub App at https://github.com/settings/apps. Install only on authorized demo repositories. Minimum permissions: metadata read, contents read/write, pull requests read/write, checks read if needed. Use short-lived installation tokens through Octokit. Keep private key outside repository with restricted permissions. For MVP, a single explicitly authorized demo repository is enough. Do not reuse unrestricted personal gh credentials inside agent sandboxes.

### SonarQube Cloud

Open https://sonarcloud.io/, select organization and import authorized demo repository. Configure supported scanner or GitHub Actions, obtain organization/project keys and confirm plan supports required branch/PR analysis. Existing AWS token was validated previously; verify again without printing it:

```bash
source ~/.config/sonar/env
curl -sS -H "Authorization: Bearer $SONAR_TOKEN" https://sonarcloud.io/api/authentication/validate
```

Keep token file permissions 600 and directory 700. Avoid globally exporting secrets into every agent shell. Guardian must wait for analysis completion, retrieve gate for correct commit/analysis ID, and persist results. Keep BatOps' own SonarQube checks passing too. Distinguish the BatOps project from the demo repository's analysis.

### Tirion and Omega

On AWS:

```bash
tirion --version
tirion --help
omega --version
omega --help
```

Complete documented authentication/model configuration. Verify a small real execution before integration. Do not assume unsupported CLI flags. Use a supplementary LLM API only if needed; Groq is an optional choice. ChatGPT Plus does not include OpenAI API credits.

## 11. Environment files

Create `.env.example` files with placeholders, never real credentials. Actual API/worker/database secrets stay on AWS. Load env explicitly for each process and validate with Zod. Document exact migration environment loading.

`apps/web/.env.example`:

```dotenv
VITE_API_URL=http://localhost:5000
```

`apps/api/.env.example`:

```dotenv
NODE_ENV=development
HOST=127.0.0.1
PORT=5000
DATABASE_URL=
DIRECT_DATABASE_URL=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:5000
FRONTEND_URL=http://localhost:5173
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
INTEGRATION_ENCRYPTION_KEY=
LOG_LEVEL=info
```

`apps/worker/.env.example`:

```dotenv
DATABASE_URL=
GITHUB_APP_ID=
GITHUB_APP_INSTALLATION_ID=
GITHUB_APP_PRIVATE_KEY_PATH=
SONAR_TOKEN=
SONAR_HOST_URL=https://sonarcloud.io
SONAR_ORGANIZATION=
SONAR_PROJECT_KEY=
TIRION_BINARY=tirion
OMEGA_BINARY=omega
WORKSPACE_ROOT=
RUNS_DIR=./runs
MAX_CONCURRENT_WORKFLOWS=1
MAX_REPAIR_ATTEMPTS=3
AGENT_TIMEOUT_MS=300000
PATROL_TIMEZONE=Asia/Kolkata
LOG_LEVEL=info
```

Add actual Omega/Tirion provider variables only after checking documentation. Generate Better Auth secret on AWS with `openssl rand -hex 32`; store securely. Generate a separate encryption key if storing integration credentials. Do not expose any secret with VITE_ prefix.

`.gitignore` minimum:

```gitignore
node_modules/
.env
.env.*
!.env.example
*.pem
*.key
dist/
build/
coverage/
logs/
*.log
runs/
.scannerwork/
.DS_Store
```

## 12. Security boundaries

Treat repository content, logs and model output as untrusted, including prompt injection. Use an isolated non-root resource-limited sandbox for untrusted code, with restricted filesystem and network access. Git worktrees alone are not a sandbox. Do not mount Docker socket, host home, SSH keys or database/provider credentials. Keep privileged GitHub operations in a trusted broker outside the sandbox. Use argument arrays rather than interpolated shell strings; allowlist commands for MVP. Validate monitoring URLs against SSRF, including redirects and DNS resolution. Limit output size, runtime and retries. Redact secrets. Require human review before merge/deployment. If safe execution is unavailable, restrict demo to controlled trusted fixtures and disclose the limitation; never execute arbitrary user repositories on the host.

## 13. Testing and acceptance

Use Vitest for API and worker tests. Test session authorization, cross-user access denial, validation, incident deduplication, state transitions, timeouts, retry limits, restart recovery, external side-effect idempotency, quality gate failure and report generation. Mock external integrations in unit tests; real integration tests require explicit credentials. Add a controlled demo application with a non-security-critical bug, failing regression test and health failure. Test actual detection, investigation, repair, passing tests, candidate quality analysis, PR and report. Stop worker mid-run, restart, verify same run ID resumes without duplicate PR. Verify local UI reconnects and shows real state. Never report a mock as real.

## 14. Implementation phases and gates

1. **Foundation (start here):** inspect repo, plan, workspace, React/Express skeleton, shared types, Prisma/Neon configuration, Better Auth signup/login, protected dashboard shell. Verify auth end-to-end. Stop and report.
2. **UI:** original brand, landing page, dashboard layout, repository/patrol forms, activity and reports, RTK Query, responsive states. Prioritize core screens over cosmetic extras.
3. **API/data:** models, migrations, resource ownership, patrol request persistence, incident and execution APIs, SSE, report export.
4. **Omega worker:** inspect official examples, install exact packages, implement two agents and durable minimal workflow, timestamped runs, scheduling and recovery. Prove restart behavior before adding complex integrations.
5. **Real tools:** Tirion, GitHub, tests and SonarQube adapters, isolated execution, candidate commit validation, PR idempotency.
6. **End-to-end:** controlled demo, actual failure-to-PR workflow, recovery test, overnight run, morning report, security checks.
7. **Deployment/demo:** PM2 processes for API and worker, persistent logs/checkpoints, AWS resource monitoring, documentation and demo recording. Verify current hackathon submission requirements and actual required unattended duration.

After each phase run relevant lint, typecheck, tests and build; report failures. Add root scripts for `dev:web`, `dev:api`, `dev:worker`, `build`, `lint`, `typecheck`, `test`, and database generate/migrate commands; document actual package names and working directories. Use PM2 only after verifying build and env loading; do not start duplicate workers. Provide startup, shutdown and recovery commands in docs/deployment.md.

## 15. MVP definition of done

A user signs up/logs in, connects an authorized demo repo, starts or schedules a patrol, sees a real incident detected, receives a real Tirion-generated fix validated by tests and candidate SonarQube analysis, receives a GitHub PR and morning report, and can observe progress through the dashboard. The worker survives a process restart without repeating completed side effects. If any integration cannot be completed, clearly label it and describe what is missing. Do not sacrifice the working two-agent flow for secondary screens.

## 16. First response expected from Codex

Before implementation, provide repository inspection, dependency/version checks, proposed architecture, Phase 1 plan, files to create, required credentials, security considerations and unresolved blockers. Then implement Phase 1 only. Finish with test results, exact setup/migration commands, files changed and remaining blockers. Wait for approval before Phase 2.

---

**BatOps — The Dark Knight of Software Reliability.**
