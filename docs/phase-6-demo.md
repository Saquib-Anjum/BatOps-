# Phase 6 controlled recovery demo

This Linux-only exercise uses a disposable PGlite database and a Git repository built from demo-app/src/health.ts. The function incorrectly rejects HTTP 204. Better Auth, Express, Prisma, Omega, Tirion, Git, TypeScript, Bubblewrap and loopback HTTP run locally on the AWS host. The source is synthetic. GitHub and SonarCloud do not participate in the demo.

## Run the demo

Use the [worker prerequisites](agent-integration.md), a non-root account and the existing authenticated Tirion CLI. From the repository root, with no other worker holding the lock, run

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm demo:recovery
```

This command sends the bounded demo function to Tirion once. It applies all migrations in the checkout only to a disposable database, signs up a temporary user, registers a demo repository, and schedules one patrol. The API and workers use separate database connections. No deployed API or production database is needed.

The worker tests the original file in Bubblewrap and serves a loopback /health response based on how the function classified 204. The initial response must be 503. Tirion proposes a change, which is committed in the disposable bare repository. After the native final checkpoint and before the dashboard report transaction, the child receives SIGKILL. The parent waits for actual lease expiry and launches a fresh worker. Recovery verifies the saved Git revision again and requires HTTP 200.

The harness reconnects with Last-Event-ID and verifies all six activity events. It passes a duplicated replay to the React activity list and checks the rendered HTML for a single final message. This covers HTTP replay and server-rendered dashboard output. A browser's automatic reconnect behavior remains untested.

The command prints a demo directory and run UUID. Under apps/worker/runs/<demo-directory>/<run-uuid>/ inspect evidence.json, activity.html, morning-report.md, verification.json, candidate.patch, checkpoint.json and events.jsonl. Keep the directory private. Only the evidence summary and reviewed redacted material should be shared. NEEDS_REVIEW and UNVERIFIED are expected with no remote analysis. No draft is published.

## Unattended watch

Substitute the printed directory basename and UUID. Use one command at a time.

```sh
pnpm demo:watch <demo-directory> <run-uuid> --once
pnpm demo:watch <demo-directory> <run-uuid> --six-hours
```

Each paired check uses two deterministic Omega agent nodes. BatSignal verifies the failing original revision and DarkKnight verifies the existing Tirion repair. The nodes compile and check the two pinned revisions in separate isolated processes and probe the local endpoint. They make no further model requests. The watch takes the same Linux lock as the worker. Leave the managed session running. Ctrl+C interrupts the watch. A new invocation starts a separate evidence window.

The six-hour mode runs every five minutes and schedules a last check at the six-hour boundary. Its watch-* directory holds a timestamped events.jsonl, latest native checkpoint and, on success, a morning report. A valid local completion requires watch.completed with at least 21600 elapsed seconds, mode --six-hours, and no failed rounds. Review gaps and timestamps before using it as evidence for the [Night Shift submission](https://www.wemakedevs.org/hackathons/nightshift). The short smoke run does not count toward the six hours.

## Remaining live checks

Restore the configured GitHub App key and validate SonarCloud authorization on AWS. Follow [provider setup](agent-integration.md). A real repository analysis for the exact candidate, approval and PR are outstanding. The demo never treats a mock PR as a published change. No deployment or push is authorized by the demo.
