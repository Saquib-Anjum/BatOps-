# Controlled Omega worker

Use Linux with flock, Node 22.24 and pnpm 10.32.1. Use a private, persistent apps/worker/runs directory on a single host. All due jobs for the configured repository will receive simulated findings and fixture reports. Use a dedicated disposable database and repository. No repository checkout, health request, model subscription, code change or GitHub operation occurs.

1. Run `pnpm install --frozen-lockfile` and `pnpm db:generate`. Configure the API for an empty development database as described in the README. Confirm the direct migration URL targets that same disposable database before running `pnpm db:migrate`.
2. Run `pnpm dev:api` and `pnpm dev:web` in separate terminals. Sign in and register a dedicated fixture repository. Copy its BatOps UUID from the authenticated repository response.
3. Set BATOPS_FIXTURE_DATABASE_URL and BATOPS_FIXTURE_REPOSITORY_ID in apps/worker/.env on AWS. Use the development runtime database URL and the UUID. Keep these values private.
4. Run `pnpm dev:worker` from the root or `pnpm build` followed by `pnpm --filter @batops/worker start`. Use only one entry point. The Linux file lock rejects a second process in the same checkout.
5. Start a patrol or schedule one for a future timestamp. Each due patrol runs once. Inspect activity, execution steps and reports. Recurring cron and continuous monitoring remain pending.
6. Stop with Ctrl+C. Restart with the same command, database and disk. A stopped job becomes reclaimable after its 30-second lease expires. Check the recovery event and the original patrol ID. After three recovery attempts or a rejected checkpoint, inspect NEEDS_REVIEW manually. Never delete active checkpoints.

## Evidence

Run `pnpm test` after generation, allowing loopback for PGlite. The database test starts a child workflow and sends SIGKILL after the first native checkpoint. It simulates an expired lease, runs recovery and checks agent counts, event counts, ownership and a single report. It exercises real Omega orchestration with a deterministic local provider. The test does not certify live integrations or survival of disk loss.
