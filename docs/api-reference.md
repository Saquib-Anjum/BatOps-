# Worker API reference

Use the existing [API contract](api.md) with a Better Auth session. Create a patrol with POST /api/patrols and a repositoryId. Start a draft with POST /api/patrols/{id}/start or provide scheduledAt at creation. An eligible fixture progresses through QUEUED, INVESTIGATING, GENERATING_FIX, TESTING and COMPLETED. TESTING verifies local fixture evidence only. Failure can produce NEEDS_REVIEW.

Read GET /api/executions/{id}/steps for agent records, GET /api/activity/stream for activity and GET /api/reports for fixture reports. Last-Event-ID replays activity after a sequence number. Existing cancellation applies before worker claim. No new public command, shell or recovery endpoint was added.

Review mode uses the same routes and an additional operator allowlist. A local candidate ends in NEEDS_REVIEW. A Sonar quality report appears only when the candidate revision has a matching analysis. The public API exposes no publication control.
