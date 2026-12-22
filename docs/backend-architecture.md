# Phase 4 backend

Express accepts owner-scoped patrol commands. A separate Linux process polls the configured fixture repository for due work. The database transaction checks status and lease eligibility again at update time. The worker uses one local lock, one workflow at a time, a unique lease token and a 10-second heartbeat. Use one host with one checkout. Independent hosts do not share this lock.

Omega owns the two-node workflow. Atomic files preserve its latest checkpoint. Each dashboard transaction checks the lease and previous stage, advances the patrol and execution, appends activity and records completed steps or the final report. A replay of the same checkpoint ID skips the projection. The execution ID equals the patrol UUID for this one-run fixture. Omega's own run ID can change after resume and is recorded in event metadata.

No schema change was needed. Read the [recovery guide](crash-recovery.md) before running the fixture.

## Phase 5 review mode

The same queue and native checkpoint handling support a second provider for one allowlisted health module. Review and fixture leases have distinct prefixes. Review mode records the candidate under Incident and RepairAttempt, records a QualityReport only for an exact analysis and publishes the review result through the existing report API. No schema migration was required. See [review setup](agent-integration.md).
