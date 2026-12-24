# BatOps V2 audit and acceptance plan

Baseline commit `50d3bc8` on 23 December 2026. Follow the approval gates in task.md §14. Preserve the existing deployment and keep publication disabled by default.

## What exists

| Area | Evidence in the checkout | Gap |
| --- | --- | --- |
| Identity and data | apps/api/src/app.ts mounts Better Auth before JSON parsing. operations.ts scopes resources and SSE to the session. packages/database/prisma/schema.prisma includes attempts, PRs, quality and reports. | A saved repository grants no installation authority. Add owner policies, durable publication intent and per-stage evidence. |
| Dashboard | apps/web/src/routes and features provide protected views, incident diffs and live activity. The API exports Markdown. | No unified Chronicle, printable briefing or end-to-end remote status. |
| BatCore | apps/worker/src/queue.ts claims jobs and limits recovery retries. omega.ts saves synchronous two-node checkpoints and resumes the Omega run. | Validation and publication need recoverable stages. Recovery retries do not bound model spending. |
| BatSignal, DarkKnight and Robin | ci-review.ts checks a pinned public push, reproduces failure, requests Tirion edits and checks a local Git commit against unchanged tests. Health review is separate. | One proposal, limited source scope, no general build or coverage policy. Route any automatic script edits through Tirion too. |
| Guardian and GitHub | broker.ts pages Sonar issues and looks up gates by analysis revision. pull-request.ts has a separate approved draft helper for published branches. | No queue path from issues to repairs, candidate scan, issue comparison, branch writer or remote checks loop. A draft may be needed before analysis. |
| Alfred and scheduling | One-shot jobs produce reports. runs/night-shift-6hour.jsonl records 73 rounds over 21,603 seconds. overnight.ts compares fixed Git objects. | This historical regression watch does not demonstrate ongoing discovery. No new live run was performed for this audit. |

## Milestones and exit tests

1. **Foundation.** Keep the existing stack. Exercise signup, session renewal, ownership, logout, replay of a revoked cookie and fresh login against disposable PGlite. Verify protected UI routes and run all workspace checks. No schema change or provider credentials required.
2. **UI.** Extend the existing BatCave routes with Chronicle sections, incident evidence, checks, recovery and PR links. Render missing evidence as unavailable. Verify keyboard navigation, mobile layouts, reduced motion and empty states with labelled fixtures. Connect new fields as the API lands.
3. **API and data.** Add additive migrations for repository policy, finding identity, attempts, stage results, approvals and remote operations. Key operations by repository, incident and candidate. Test cross-owner denial on reads, writes, exports and stream reconnects. Generate Markdown, JSON and printable reports from the same persisted facts.
4. **Omega.** Keep Omega authoritative and project checkpoints into Prisma. Add typed handoffs, scheduled discovery with timezone and budget limits, backoff and explicit uncertain outcomes. Kill and resume at each stage with deterministic adapters. Require the original run ID, one incident per fingerprint and no duplicate side effects.
5. **Provider integration.** First extend CI and Sonar discovery with severity, impact, confidence, rule, location and sanitized diagnostics. Restrict Tirion to approved low-risk tasks in isolated workspaces. Require independent baseline and candidate tests, compilation, lint, build and applicable coverage. Reject changed tests, regressions and unsupported execution. Then add a separate GitHub App writer with fresh installation, scope and base checks. Reconcile deterministic branches and drafts before retry. Include evidence, risk, review and rollback in the PR. Poll checks and fresh Sonar analysis bound to the candidate SHA, compare findings and confirm issue resolution. Test revoked access, changed heads, provider loss, missing analysis and failed gates. Keep human merge review mandatory under task.md.
6. **End-to-end proof.** With separate authorization use a disposable repository and development database. Reproduce both CI and Sonar failures, collect real Tirion, PR, checks and analysis IDs, interrupt each stage and verify one PR. Run a separately authorized six-hour discovery patrol. Reconcile the report with timestamped events and retain failures.
7. **Operations and demo.** Update README, API, architecture, integrations, recovery, security, environment examples and deployment guides. Rehearse migrations, restart, rollback and evidence export in development. Preserve EC2, PM2, Nginx and Amplify. Deployment requires separate authorization.

## Verification and trust boundaries

Run one job at a time from the root with Node 22.24 and pnpm 10.32.1.

```sh
pnpm install --frozen-lockfile
pnpm db:generate && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

For future migrations confirm the direct URL points to disposable development storage before running `pnpm db:migrate`. Keep credentials on AWS. Pass only bounded, redacted data to Tirion. Keep provider tokens outside untrusted execution. Require non-root sandboxing, resource limits, restricted networking, safe paths and allowlisted origins. Log decisions without secrets. Never treat adapter tests as live acceptance.

Use Tirion as primary builder for Night Shift and record supporting tools. The [event rules](https://www.wemakedevs.org/hackathons/nightshift) require genuine unattended and recovery evidence. This audit and authentication regression use Codex, Git, pnpm and the workspace test tools.

## Phase 2 verification

Open **Morning Reports → Open Gotham Chronicle** or follow a completed patrol's report link. The protected route is `/dashboard/reports/:id`. The preview and Markdown and JSON downloads use the saved report. Print / Save PDF renders the current briefing with supporting records. Expand a diff before printing to include its code. Activity shows the first 100 events and the incident list shows the latest 100 incidents. The current API supplies CI before-and-after totals in the worker summary. Complete event pagination and structured per-check evidence remain for the data phase.

Tirion drafted the Chronicle view and styles. Codex integrated the dashboard, API queries, evidence, exports and tests. Biome, TypeScript, Vitest and the production build passed. A temporary Playwright and Chromium check intercepted requests with fixture data, opened a report, checked overflow at 1440, 375 and 320 pixels, expanded the patch by keyboard, checked reduced motion, read the JSON download and generated a print PDF. No live provider was tested.

## Phase 3 verification

The [API guide](api.md#v2-policy-decisions-and-evidence) describes migration 202612230001_evidence, versioned repository settings, draft decisions, checkpoint history and the owner-scoped briefing. This supersedes the Phase 2 preview limit and summary-only comparisons. New CI attempts persist baseline and candidate counts and outcomes. Existing reports retain their original summaries. Raw diffs load separately. Full single-patrol briefings currently load into memory.

PGlite applied all three migrations. The integration test exercises real Better Auth sessions, cross-account SSE reconnects and exports, a synthetic candidate with duplicate and stale decisions, gate failure, policy revocation, over 100 events, and checkpoint history after a fixture restart. The worker still makes no remote writes. RemoteOperation is reserved for the future writer. No live cost accounting, Sonar remediation or publication was exercised.

Codex implemented this phase locally using Prisma, pnpm, Biome, TypeScript, Vitest, PGlite and Playwright with Chromium. Automatic approval review blocked the Tirion request containing private schema and authorization details. No Phase 3 code was generated by Tirion. The existing autonomous repair path still uses Tirion.

## Phase 4 verification

The [recovery notes](crash-recovery.md#v2-omega-recovery) describe the native Omega checkpoint and the saved handoffs. The [scheduling API](api.md#v2-bounded-ci-schedules) documents opt-in discovery and JSONL export. Apply migration 202612230002_schedule after 202612230001_evidence on an authorized development database. The switch BATOPS_ENABLE_SCHEDULES defaults to false.

Tirion drafted the standalone timezone calculation and DST cases. Codex adapted the draft, implemented scheduling, persistence and recovery, and verified them with Prisma, Biome, TypeScript, Vitest, disposable PGlite, local Git and the installed Omega SDK. All 122 tests in 19 files passed, along with generation, lint, type checking and the production build. The schedule tests use simulated time and provider observations. The process termination test uses a real local SIGKILL with fixture agents. Lost PR responses and unavailable Sonar evidence use test doubles. No real PR, paid unattended run or production migration was performed. The next milestone is provider integration.

## Phase 5 in progress

The first [provider milestone](ci-review.md#phase-5-sonar-review-preview) adds a policy-bound Sonar mode for a pinned public project and one unused type import. It uses the CI sandbox and Omega checkpoints. Tirion must propose every edit, including any supported CI lint alias. The broker can compare two stable analysis snapshots. The comparison is advisory and does not establish resolution.

Tirion drafted the one-to-one issue matcher. Codex integrated the broker, workflow, policy checks, edit restrictions and tests. Prisma generation, Biome, TypeScript and all 128 Vitest tests passed with local loopback enabled. The new Omega replay test uses fixture providers, Git and check results. No live provider acceptance, remote write, migration or deployment was performed. Broader discovery, coverage, publication and remote verification remain open in Phase 5.

### Phase 5 draft reconciliation

The [separate draft service](agent-integration.md#approved-ci-drafts) consumes one persisted CI approval for a branch already present on GitHub. Tirion generated the retry and reconciliation helper. Codex implemented the integration and tests using Prisma, PGlite, Vitest, TypeScript and Biome. All 129 tests passed, including simulated lost responses, changed branch heads, rejected token permissions and revoked approvals. Vitest excludes duplicate checkouts under .store and .sonar-repair. No live GitHub publication occurred. Branch publishing and remote check monitoring remain pending.

### Phase 5 remote check monitoring

The [approved draft monitor](agent-integration.md#monitor-approved-draft-checks) records bounded GitHub Checks observations. Tirion drafted the summary function. Codex integrated the read-only broker, approval checks, activity events, CLI and tests. Prisma generation, Biome, TypeScript and the production build passed. With loopback enabled, 130 of 131 Vitest tests passed together. The PGlite ownership and recovery fixture passed separately after a connection drop. GitHub responses were fixtures. Branch publication, required check enforcement and live provider acceptance remain open.

### December 24 post-event verification

Tirion generated the required-check policy and matching algorithm. Codex adapted validation to the existing broker helpers, wired the CLI, added tests and updated the operator guides. The [reader](agent-integration.md#monitor-approved-draft-checks) now requires an explicit list of GitHub App IDs and check names. Fixture checks from another app or with another name cannot satisfy that list.

Node 22.24.0 and pnpm 10.32.1 passed Prisma generation, Biome, TypeScript, 132 tests in 21 files and the API, web and worker builds. GitHub check responses were simulated. The database fixture used PGlite. The controlled recovery demo could not acquire the worker lock. Retry `pnpm demo:recovery` only when the existing worker releases it. No new recovery, live Sonar analysis, PR, six-hour discovery run or deployment is claimed.

Phase 5 still needs branch publication and live candidate verification. Phase 6 needs a separately authorized disposable target and a free worker slot. Phase 7 deployment remains restricted. Preserve the original event evidence separately from these changes.
