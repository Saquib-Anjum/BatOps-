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
The test suite instead runs both SQL migrations in disposable embedded PostgreSQL.
