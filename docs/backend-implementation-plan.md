# Backend implementation plan

## Audit at a9ac65f

The two committed migrations (auth and operations) define four Better Auth tables and twelve application tables. Express checks sessions in app.ts, passes identity to operations.ts and filters through owner relations. GitHub OAuth is optional. Registering a Repository supplies metadata only. GitHub repository discovery and Sonar linking return 501. No installation broker, scanner or webhook consumer was found.

Patrol creation checks ownership in a transaction. ActivityEvent already has a sequence and the API has an authenticated stream. WorkflowExecution records external ID, step, retries and checkpoint reference. Incident fingerprints and numbered repair attempts already have scoped uniqueness. No worker consumes queued rows. The candidate evaluator checks supplied evidence only. The root worker script exits, the package references missing tsconfig.json and main.ts, and the root build skips worker packaging.

## Phase 4 proposal

Keep Express responsible for commands and reads. Reuse Patrol for work requests, WorkflowExecution for runs and AgentExecution for individual invocations. Add optional task description, title and owner-scoped idempotency key, a unique request-to-initial-run mapping, lease generation and retry eligibility time. Add checkpoint history unique by run and sequence, with stage, artifact reference and digest. Keep existing event cursors. Review additive SQL on a disposable database before applying it elsewhere.

Use one worker with a transactional singleton lease, due-time checks and fenced heartbeat updates. Commit stage intent before work. Let Omega own workflow checkpoints on persistent disk. Project accepted transitions and sanitized events into PostgreSQL atomically. On lease expiry reconcile native state and artifact hashes before resuming. Reject stale writers. Stop for review on ambiguous effects. Retry transient failures with capped exponential delay. Keep terminal attempts immutable.

BatSignal produces a validated plan. Dark Knight consumes it. Nightwatch schedules the same pipeline. Start with a controlled fixture and prove kill/restart recovery with the same run ID and one effect before enabling external tools.

The sandbox quickstart uses Echo and core 1.4.0. The worker pins core, memory and SDK 1.4.2. Check compatibility before using CLI 1.4.0. Verify durable Copilot planning separately from event streaming. Never substitute Echo. Tirion 0.6.0.998 supports headless prompts and required shell sandboxing. Use bounded stdin, fixed arguments, timeouts and process cleanup. Reconcile persisted diffs before repeating a repair.

## API and later milestones

Keep /api/patrols, /api/executions and /api/activity/stream compatible. Add POST /api/tasks with repository ID, title, description and idempotency key returning 202 with task and run IDs. Replay equivalent requests and reject conflicting reuse with 409. Expose owner-scoped GET /api/runs/:id, checkpoints and stream with Last-Event-ID. Validate commands with Zod, rate limit and return 501 for unsupported controls.

Phase 5 adds a trusted installation broker, signed webhook deduplication, isolated non-root workspaces, Tirion repairs and exact-commit test and Sonar evidence. Deny host secrets, arbitrary commands and unrestricted egress. Require explicit approval bound to a revision and reconcile existing PRs by branch. Add timezone schedules unique by schedule and due instant, coalescing missed ticks. Phase 6 verifies the disposable demo, recovery and unattended evidence. Phase 7 covers PM2 and rollback only after separate authorization.
