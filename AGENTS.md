# BatOps
Read task.md and respect phase approvals. Use one job at a time and a separate branch. Never push, deploy, access SSH keys or touch ~/switch.
Use strict TypeScript and pnpm 10. Run pnpm db:generate before pnpm lint, pnpm typecheck, pnpm test and pnpm build. See README.md for environment setup.
Keep credentials on AWS. Derive identity from Better Auth sessions and enforce ownership server-side. Distinguish test fixtures from live checks. Use Tirion as the primary builder for Night Shift and disclose supporting tools.
