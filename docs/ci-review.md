# Public CI patrols

This worker checks one operator-approved public TypeScript project and commit per queued patrol. An email or a dashboard refresh does not queue work. Use **Night patrol → Queue now** for the saved repository. The owner must match the Better Auth user who saved that repository. The worker checks the most recent push workflow for the approved default branch head. A passing workflow produces a report without invoking Tirion. A failed workflow must be reproducible in isolation.

## Worker configuration

Use the existing AWS worker account and its protected apps/worker/.env. Keep the database URL and all Tirion credentials on AWS. No GitHub token is needed for this public mode. Leave health review and fixture workers stopped while using this queue.

| Setting | Value for the tested demo |
| --- | --- |
| BATOPS_MODE | ci |
| BATOPS_REVIEW_DATABASE_URL | The API database, set privately |
| BATOPS_REVIEW_OWNER_ID | Owner of the saved BatOps repository |
| BATOPS_REVIEW_REPOSITORY_ID | BatOps repository UUID |
| BATOPS_REVIEW_GITHUB_ID | 1507442573 |
| BATOPS_REVIEW_FULL_NAME | saquib-anjum/batops-demo-repo |
| BATOPS_CI_BRANCH | main |
| BATOPS_CI_BASE_SHA | 8c6f0ca6eb2e645abcf7a49a90b05c9c5137a002 |
| BATOPS_CI_NODE_MODULES | Absolute path ending in /node_modules in a trusted, dedicated dependency directory |

Use Node 22, git, Linux bubblewrap with unprivileged namespaces, prlimit and Tirion at ~/.local/bin/tirion. Use the approved commit's npm lockfile in a separate clean directory to prepare dependencies with `npm ci --ignore-scripts --no-audit --no-fund`. The sandbox mounts only that dependency tree, the selected source, tests and configuration, the system runtime and scratch space. Never put credentials in the dependency tree. Review a new branch head and its lockfile before updating the pin. The worker rejects changed heads, other owners, forks of the configured repository submitted as a different ID, unavailable checks and incomplete validation.

For local development use `pnpm dev:worker` at the workspace root after configuring the worker. Stop with Ctrl+C and use the same command to resume. The worker and API must run from their package directories on the same host with shared access to the protected worker runs directory for idle status. Active patrols use the database lease. The API only returns idle status to the matching repository owner. Idle status expires after 15 seconds without an update.

## Validation and review

BatSignal runs strict TypeScript compilation, Vitest and ESLint in separate network-isolated processes. DarkKnight passes bounded public TypeScript and diagnostics to tool-disabled Tirion. Only unique edits to existing src TypeScript files are accepted. Tirion can explicitly propose a missing lint:ci alias. The broker only accepts an exact duplicate of the supported ESLint command. It creates a local commit and checks it against the unchanged tests. This mode does not execute arbitrary package scripts or run a coverage threshold. It makes one proposal per patrol. A missing sandbox, failed check, interrupted model call or unavailable provider requires review. No automatic pushes, PRs, merges or deployments occur. Sonar is unverified for local CI commits.

Use **Incidents → View incident → Show code changes** to review the patch and verification summary. Check the base revision before applying a downloaded diff. A passing candidate still requires review. A failed candidate is shown with its check results.

## Opt-in integration check

With BATOPS_CI_NODE_MODULES exported, run the following from the workspace root. It uses a disposable PGlite database and the live pinned public demo, invokes Tirion and may incur provider charges. It does not access the production database. Run only while the worker is stopped.

```sh
mkdir -p apps/worker/runs
flock -n -F apps/worker/runs/worker.lock node --import tsx apps/api/tests/demo/ci.ts
```

The check prints the temporary workspace, test totals and local commit. The integration check intentionally requires the failing demo commit to remain the default branch head. Public GitHub API rate limits apply.

## Phase 5 Sonar review preview

Use the public project settings above with BATOPS_MODE=sonar, schedules off and a disposable development database. On AWS set SONAR_ORGANIZATION, SONAR_PROJECT_KEY, SONAR_TOKEN and BATOPS_SONAR_ISSUE_KEY. Save the matching project key on the owned repository and enable SONAR in its versioned allowedCategories policy. Keep maxCostCents null because metered spending limits are unsupported. Start one worker with `pnpm dev:worker` and queue one immediate patrol. This dedicated worker treats eligible unscheduled jobs for that repository as requests for the pinned issue. Stop it before switching modes.

The latest push and local baseline must pass. The worker checks the latest branch analysis against the approved SHA before and after fetching open issues. The current allowlist covers one MINOR or INFO typescript:S1128 issue on a standalone single-name type import. Unsupported diagnostics are withheld. Only exact removal of that line can proceed to candidate checks. A missing analysis, changed binding or unsupported task stops for review. The local candidate remains unverified. No scan, remote write or merge is initiated.

The read-only broker comparison requires separate baseline and candidate branches. It reports the gate separately from new and absent issue occurrences. Cross-branch matching by rule and file is approximate. Absence alone cannot establish resolution. The worker does not yet poll remote candidate analyses.
