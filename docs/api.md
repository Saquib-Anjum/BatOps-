# Foundation API

- GET /api/health reports process liveness.
- GET /api/ready runs SELECT 1. Database connection failure returns 503. This probe does not certify migrations.
- GET /api/providers returns the GitHub login availability flag.
- /api/auth/* uses Better Auth's native contract for email signup, sign-in, sign-out, session and optional GitHub OAuth.
- GET /api/dashboard/overview returns only the session user's id, name and email under user. Missing and revoked sessions receive 401. A client-supplied user ID cannot select another account.

Browser requests use credentials and the configured frontend origin. Application errors carry error.code and error.message. Auth endpoints use Better Auth responses.

## Phase 3 operations

All routes below are under /api and require a Better Auth cookie. Lists return
{items: [...]}; use limit (1-100, default 25) and offset (default 0).
Foreign resources return 404. Invalid input returns 400, duplicates, referenced
deletions and invalid transitions return 409. Overview also includes counts,
activePatrol and latestReport when the database is attached.

- GET/POST /repositories; GET/PATCH/DELETE /repositories/:id. POST accepts
  owner and name, optional defaultBranch, healthCheckUrl, sonarProjectKey,
  testCommand (pnpm test) and buildCommand (pnpm build). Identity is immutable.
  Configuration is not GitHub authorization. Monitoring stays disabled.
  No URL is fetched: a future worker must revalidate allowlists, DNS and redirects.
- GET/POST /patrols; GET /patrols/:id. POST accepts repositoryId, optional
  durationMinutes (1-1440), monitoringInterval (10-3600 seconds), maxRepairAttempts
  (1-3) and a future ISO scheduledAt with UTC offset. Scheduled requests enter
  QUEUED; otherwise POST /patrols/:id/start queues a DRAFT. POST /patrols/:id/cancel
  cancels a draft or queued request. Workers consume due requests only for the explicitly configured repository. Review mode also checks the configured owner and project.
- GET /incidents, /executions, /pull-requests and /reports and their /:id details.
  Incident details include the repository name, executions, repair attempts and pull requests. Filter incidents by patrolId to see a single patrol. A stopped health review records the last stage and guidance. GitHub Actions notifications do not start repairs.
- GET /repositories/:id/ci looks up the latest public GitHub Actions run for the saved default branch, up to 100 jobs and the first 100 annotations for the first failed job. It uses no GitHub credentials. Private data and rate-limited requests may be unavailable.
  GET /executions/:id/steps, /quality/reports, /quality/repositories/:id and
  /reports/:id/export (Markdown). Filter patrols, incidents and executions by
  status or repositoryId; incidents and activity also support severity.
- GET /activity and /activity/stream use ascending sequence and support after,
  patrolId, repositoryId and agentName. SSE reconnects use Last-Event-ID in
  preference to after; sessions are checked every three seconds.
- GET/PATCH /settings accepts timezone, defaultPatrolDuration and boolean
  notificationPreferences. GET /integrations lists provider and status only.
  DELETE /integrations/:provider removes the local reference, not provider access.
- POST patrol pause/resume, POST /incidents/:id/retry, GET
  /integrations/github/repositories and POST /integrations/sonarqube return
  501 pending worker/provider support. Do not submit credentials.

Apply migrations in order with pnpm db:migrate on an authorized database.
The test suite instead runs all committed SQL migrations in disposable embedded PostgreSQL.

## V2 policy, decisions and evidence

All paths below use the /api prefix and require a Better Auth session. An inaccessible owner resource returns 404. Invalid inputs return 400 and conflicting revisions or state return 409.

- GET /repositories/:id includes the current policy. PUT /repositories/:id/policy replaces it using optimistic concurrency. Supply all fields in the example below. Categories are unique values from CI, HEALTH and SONAR. An empty list disables review claims. The attempt limit is 1–3 and caps new patrol requests. Only one proposal is currently supported. A non-null maxCostCents (0–1000000) blocks unmetered review claims until a budget-aware scheduler exists. A queued request can therefore remain queued. SONAR is reserved for future discovery. Changes apply to subsequent claims. Existing in-flight tools are not interrupted.
- Repository edits and policy changes advance policyVersion and revoke pending and approved draft intents. Drafts default to disabled. This setting grants no GitHub permissions.

```json
{"policyVersion":0,"allowDrafts":false,"allowedCategories":["CI","HEALTH"],"attemptLimit":3,"maxCostCents":null}
```

POST /attempts/:id/publication accepts action, candidateSha, baseSha and policyVersion. Use lowercase 40-digit Git revisions from the recorded attempt. REQUEST creates one pending intent per candidate and incident (201). APPROVE or REJECT decides a pending request. REVOKE withdraws an approval. Decisions return 200. Rejected and revoked intents are terminal. The server binds the attempt, patrol, incident, repository and actor from persisted evidence and the session. Requests and approvals require an enabled CI policy, a reproduced baseline failure, unchanged test count, passing candidate checks and an OK or UNVERIFIED gate. An unverified candidate can only receive a draft intent. No decision publishes, verifies, merges or deploys code. Future publication must revalidate installation permissions, policy, live branch heads, risk and checks.

- GET /incidents/:id returns before and after checks on new CI attempts plus any publication decision and remote operation records. Historical attempts have no backfilled results. GET /executions/:id includes checkpoint history. Omega remains authoritative.
- GET /reports/:id/briefing returns the saved report and current persisted patrol evidence in sequence order. Add ?format=json or ?format=markdown for attachment downloads. The response covers all events for one patrol in memory. It excludes raw patches, lease fields and event metadata. Code changes are fetched separately through the owned incident route. The original /reports/:id/export still returns the saved Markdown alone.

For development, verify DIRECT_DATABASE_URL points at a disposable development database before running `pnpm db:migrate` then `pnpm db:generate`. Migration 202612230001_evidence adds tables and columns and preserves old rows. Apply before launching updated services. For rollback stop the new worker and use the prior application build with the additive tables retained.

## V2 bounded CI schedules

After the additive 202612230002_schedule migration, use authenticated requests under /api. Schedules are separate from existing single-run patrols. Only the configured owner and repository in CI mode with BATOPS_ENABLE_SCHEDULES=true can dispatch them. The switch defaults to false. No background run starts from viewing the dashboard.

POST /schedules accepts the following fields.

| Field | Meaning |
| --- | --- |
| repositoryId | Owned BatOps repository UUID |
| timezone | IANA zone such as Asia/Kolkata |
| intervalMinutes | Interval from 1 to 1440 minutes, starting immediately by default |
| minuteOfDay | Alternative to intervalMinutes, 0–1439 in local time |
| startsAt | Optional future ISO timestamp with offset |
| endsAt | Required ISO timestamp with offset within 31 days |
| maxChecks | 1–1440 observations, including unavailable and duplicate outcomes |
| maxRepairs | 1–3 queued candidates, capped by repository attemptLimit |

Supply exactly one timing mode. A six-hour discovery window can use a future start, an end six hours later, a five-minute interval and 72 checks. This is an upper bound. Actual duration depends on the end time, budgets, provider availability and worker uptime. Nightly checks skip missing daylight-saving minutes and use only the first occurrence of repeated minutes. Missed intervals coalesce into one observation when the worker returns.

GET /schedules accepts repositoryId, limit and offset. GET /schedules/:id returns the schedule with paginated observations. GET /schedules/:id/export downloads all recorded observations as JSONL. Each observation includes scheduled and observed times, outcome, and available run and patrol references. This file alone cannot establish continuous agent execution. POST /schedules/:id/cancel stops future dispatch and cancels queued children. Already running patrols retain their existing deadline. A policy mismatch stops subsequent discovery when checked. Cancel an obsolete schedule before creating a replacement.

Only one active schedule is allowed per repository. Each slot is consumed transactionally. A distinct failing push run on the pinned revision can create one scheduled patrol. Repeated observations of the same GitHub run URL and revision consume checks only. A new branch head requires operator review and an updated pin. Manual patrols are independent. Discovery retries an unavailable source after one and two minutes, then stops after three consecutive failures. The worker does not estimate dollar spend. A non-null repository cost cap prevents schedule creation and unmetered review. Scheduled repairs require separate explicit operator authorization before enabling the worker.
