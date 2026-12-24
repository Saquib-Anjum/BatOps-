# Omega and engineering tools

Both modes run two agent nodes with AgentWorkflowRunner, OmegaRuntime and ProviderRegistry from @future-agi/omega-core 1.4.2. BatSignal investigates and DarkKnight proposes a change. The [checkpoint example](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow) uses different package naming. BatOps uses the installed Future AGI packages. One-shot schedules use Patrol.scheduledAt. Opt-in interval and nightly CI discovery use the [schedule API](api.md#v2-bounded-ci-schedules) to queue work for Omega.

The default [fixture mode](crash-recovery.md) supplies fixed responses. Review mode uses deterministic regression checks for investigation and authenticated Tirion for repair. There is no Copilot planner or Echo fallback. Tirion wrote the initial workflow draft and provider broker. Codex adapted the SDK binding, added isolation, Git and database integration, and ran verification.

## Smoke tests on Linux

Use Node 22, pnpm 10.32.1, Git, prlimit and Bubblewrap with user namespaces available. Install the locked workspace with development dependencies and generate Prisma. From the repository root run

```sh
pnpm --filter @batops/worker smoke
node --import tsx apps/worker/src/smoke.ts --model
pnpm --filter @batops/worker probes
```

The first command uses fixed synthetic source. The second uses a single real Tirion model request with synthetic input and an authenticated local account. Both require a failing baseline, build a local disposable Git commit, read its source by SHA and check the candidate in a network-isolated namespace. The third command checks the configured GitHub installation and Sonar authentication independently. It can fail even after a successful smoke test.

## Authorized health review

Use a dedicated development database, a single authorized demo repository and a non-root Linux account. This mode is deliberately limited to a regular file at src/health.ts containing one exported function with the signature isHealthy(status: number): boolean. It accepts simple comparison expressions. The contract is true for 200 through 299. The worker checks integers 100 through 600 inclusive. It does not install or run application scripts.

1. Configure the API as described in the README. Register the repository and Sonar project key as its signed-in owner. Use the actual GitHub default branch. Keep the GitHub App installation limited to the approved repository.
2. In apps/worker/.env on AWS set BATOPS_MODE=review, BATOPS_REVIEW_DATABASE_URL, BATOPS_REVIEW_OWNER_ID (Better Auth user ID), BATOPS_REVIEW_REPOSITORY_ID (BatOps UUID), BATOPS_REVIEW_FULL_NAME (owner/name), and BATOPS_REVIEW_GITHUB_ID (numeric GitHub ID).
3. Configure GITHUB_APP_ID, GITHUB_APP_INSTALLATION_ID and GITHUB_APP_PRIVATE_KEY_PATH. The application key must be an owner-only file under the operator's .config directory. Configure SONAR_TOKEN, SONAR_ORGANIZATION and SONAR_PROJECT_KEY. Only api.github.com, github.com and sonarcloud.io are used for repository and quality operations.
4. Run the probes first. After successful checks run `pnpm dev:api`, `pnpm dev:web` and `pnpm dev:worker` in separate terminals. After building, the worker also supports `pnpm --filter @batops/worker start`. Start or schedule a patrol on the selected record. Stop with Ctrl+C. Restart with unchanged settings and persistent disk.
5. Inspect the authenticated dashboard and apps/worker/runs/<patrol-id>/candidate.patch. The local bare repository keeps the candidate on batops/run-<patrol-id>. The report distinguishes module checks and Sonar status. All review jobs stop for human review. An interrupted model request with no durable repair checkpoint requires inspection to prevent repeated calls.

The [GitHub installation token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app) is restricted to repository reads. The worker never pushes or calls the draft writer. A separate adapter for an already published branch requires verified evidence, matching approval, a dedicated writer and reconciliation against existing PRs. For approved CI candidates, see the separate one-shot service below.

Sonar issues can be paged by branch. A gate counts only if the analysis revision matches the candidate SHA and the analysis-specific result is OK. No scanner is triggered. A local-only commit generally has no remote analysis, so expect UNVERIFIED. A main branch result cannot substitute for missing evidence.

## Approved CI drafts

The [decision API](api.md#v2-policy-decisions-and-evidence) records the owner's decision. The patrol worker never invokes the writer. A separate trusted process can reconcile one approval against an already published branch. Do not run it without explicit permission to create a real draft. Use a separate AWS environment with the approved development database, repository and owner pins, GitHub App settings, BATOPS_ENABLE_DRAFT_WRITER=true and BATOPS_PUBLICATION_INTENT_ID set to the approved decision ID. The one-shot entry point from apps/worker is `node --import tsx src/publish-draft.ts`. It reads exported settings only.

The broker requests a repository-scoped read token first. Creation requires a separate installation token with contents read and pull requests write. The broker rechecks policy, local evidence and both branch heads immediately before submission. GitHub and PostgreSQL have no shared transaction. A concurrent change can still race submission. Review the live heads before any merge. Revoking approval prevents subsequent submissions and does not close existing drafts.

An incomplete DRAFT_PR operation means a submission may have occurred. Reconciliation reads GitHub again and never repeats the POST after a durable claim. If GitHub shows no draft after a crash, inspect the remote history and operation manually. Do not delete the claim to force a retry. A closed, non-draft, retitled or changed candidate requires review. A confirmed draft has its own activity event and PR record. The original report text describes the earlier local run. The service cannot publish branches, merge changes or certify remote checks.

### Monitor approved draft checks

From apps/worker on AWS, use the exported owner, repository, application, database and intent settings above with BATOPS_ENABLE_CHECK_READER=true. Leave the writer disabled. Run `node --import tsx src/observe-draft.ts`. The installation needs read access to checks, contents and pull requests. Each observation requires a confirmed draft and current approval. The reader checks both PR revisions before and after listing the latest candidate check runs. Each valid snapshot adds a publication.checks event to patrol activity.

Export `BATOPS_REQUIRED_CHECKS` as a JSON array of 1–100 unique pairs. For example, `export BATOPS_REQUIRED_CHECKS='[{"appId":123,"name":"build"}]'`. Replace the example with trusted GitHub App IDs and exact check names from the repository policy. An installation ID is a different identifier. Missing or duplicate matches prevent a pass. An empty or invalid policy stops the reader before it contacts GitHub.

Pending or unknown results retry after 15, 30 and 60 seconds. Exit 2 indicates failures or inconclusive checks. Exit 1 indicates unavailable evidence, including a moved head or a result exceeding one page of 100 checks. Exit 0 means every configured pair appeared exactly once and all returned checks succeeded. Additional checks may arrive later. This does not discover branch protection requirements or verify workflow provenance, legacy statuses, merge commits or Sonar gates. Human review remains required.
