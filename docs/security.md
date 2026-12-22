# Worker security boundary

Use a dedicated development database, restricted local account and private persistent run directory. The worker trusts its operator, database and local filesystem. A checksum detects accidental corruption. Anyone who can rewrite the run directory can also rewrite the checksum. Do not share this directory with untrusted processes.

Better Auth supplies API identity. The operator selects a fixture repository UUID separately. Only fixed inputs reach the local provider. No repository instructions, commands, endpoints or model credentials are needed. Keep all secrets on AWS. Never supply production database access to this worker.

Before accepting repository content, require installation authorization, least-privilege broker access, an isolated non-root execution sandbox and revision-specific approval. No external write is enabled in this phase.

## Phase 5 opt-in review

The review queue matches a server-configured owner, repository UUID, full name, numeric GitHub ID and project. The GitHub broker checks repository identity, installation token scope, response size and redirect policy. It accepts a reported repository size of at most 8192 KiB. Git fetches shallow objects into a bare repository with hooks and credential helpers disabled. Monitor free disk space as the reported size is not a hard quota.

Tirion receives only the validated function in a dedicated directory with tools denied. GitHub secrets, Sonar credentials and database settings are omitted from subprocess environments. A trusted Git fetch receives a short-lived token only for the fixed GitHub HTTPS origin. Candidate TypeScript is checked inside Bubblewrap with no network, limited filesystem mounts, process and resource limits and a wall timeout. Unsupported source fails closed. No general-purpose repository execution is enabled.

Preserve completed evidence until reviewed. Cleanup of old bare repositories is manual. Never remove an active workflow's directory.
