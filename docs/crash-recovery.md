# Controlled Omega worker

Use Linux with flock, Node 22.24 and pnpm 10.32.1. Use a private, persistent apps/worker/runs directory on a single host. All due jobs for the configured repository will receive simulated findings and fixture reports. Use a dedicated disposable database and repository. No repository checkout, health request, model subscription, code change or GitHub operation occurs.

1. Run `pnpm install --frozen-lockfile` and `pnpm db:generate`. Configure the API for an empty development database as described in the README. Confirm the direct migration URL targets that same disposable database before running `pnpm db:migrate`.
2. Run `pnpm dev:api` and `pnpm dev:web` in separate terminals. Sign in and register a dedicated fixture repository. Copy its BatOps UUID from the authenticated repository response.
3. Set BATOPS_FIXTURE_DATABASE_URL and BATOPS_FIXTURE_REPOSITORY_ID in apps/worker/.env on AWS. Use the development runtime database URL and the UUID. Keep these values private.
4. Run `pnpm dev:worker` from the root or `pnpm build` followed by `pnpm --filter @batops/worker start`. Use only one entry point. The Linux file lock rejects a second process in the same checkout.
5. Start a patrol or schedule one for a future timestamp. Each due patrol runs once. Inspect activity, execution steps and reports. Fixture mode does not process recurring CI schedules.
6. Stop with Ctrl+C. Restart with the same command, database and disk. A stopped job becomes reclaimable after its 30-second lease expires. Check the recovery event and the original patrol ID. After three recovery attempts or a rejected checkpoint, inspect NEEDS_REVIEW manually. Never delete active checkpoints.

## Evidence

Run `pnpm test` after generation, allowing loopback for PGlite. The database test starts a child workflow and sends SIGKILL after the first native checkpoint. It simulates an expired lease, runs recovery and checks agent counts, event counts, ownership and a single report. It exercises real Omega orchestration with a deterministic local provider. The test does not certify live integrations or survival of disk loss.

## V2 Omega recovery

Keep the same private run directory, checkout, repository binding and database across restarts. The installed Omega 1.4.2 runner persists synchronous superstep checkpoints. Omega creates a fresh internal segment ID on resume. BatOps retains the original external workflow ID and patrol ID and supplies the previous segment ID when resuming. Failed and waiting callbacks cannot replace the last successful checkpoint.

The worker saves checksummed per-stage receipts through a temporary file, fsync, rename and directory fsync. These records let a resumed Omega node reuse its investigation, validated proposal, repair, candidate checks, quality lookup or final verification. They are evidence for individual operations. Only Omega chooses the next node. An interrupted fetch before investigation may be retained as a partial bare repository. A pre-existing candidate ref must match both the proposed tree and parent. Changed bindings and corrupted evidence stop recovery. A model request with no durable response cannot safely be replayed and needs review. Local receipts are sensitive and are trusted only on operator-controlled storage.

Projection failures release the lease after 3, 6 and 12 seconds for the same job. A killed worker leaves the normal 30-second lease. A live worker checks its lease every 7.5 seconds. Do not start a second worker. Restart using the same entry point after confirming the first has stopped. Review the execution, checkpoint rows and events and verify a single report. A saved gate is historical evidence. Remote state must be checked again before publication. Disk loss, live provider recovery and remote write reconciliation remain outside this local proof.
