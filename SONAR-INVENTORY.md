# BatOps main — SonarQube Cloud repair inventory

Baseline `50d3bc8c368045b31cce7953391aaaa38038d979`, analysis `b8720248-c875-4392-bf6f-53df767305a0`: gate ERROR, 14 Major issues (1 Open, 13 Accepted), 0 hotspots. Locations refer to main. The table records pre-merge statuses.

## Final main verification

PR #20 merged as `93ad138881c77c49bb8065e143fba0ae65be3f1a`. At 2026-12-24 05:45:21 UTC, compute task `AaKmlRjhDimosCo7gCe1` succeeded. Analysis `2f0608e1-236a-4b8d-8bb4-4d1672b7b669` matched that exact main revision and passed the gate. All 14 keys below returned status and resolution `FIXED`, including all 13 previously Accepted issues. No other keys appeared. Main had 0 bugs, 0 vulnerabilities, 0 code smells and 0 security hotspots. New reliability, security and maintainability ratings were each 1, duplication 1.1%, hotspots reviewed 100%.

## Candidate verification — [draft PR #20](https://github.com/Saquib-Anjum/BatOps-/pull/20)

SonarCloud automatic analysis completed at 2026-12-24 05:38:28 UTC for `fix/sonar-main` at `d9eed395a0e26a2a283960707c6baea64ec86e06`. Compute task `AaKmjs9agyUDA18iWHXc` succeeded; analysis `3d9cf3c6-b76a-4c87-8fbd-de9cb30ad4f1` passed the PR quality gate. New reliability, security and maintainability ratings were all 1, duplication 0.0%, hotspots reviewed 100%. No new bugs, vulnerabilities, code smells or security hotspots were reported.

Before the merge, all 14 keys below matched main (1 Open, 13 Accepted). None appeared in PR results; there were no additional keys. The Free plan with automatic analysis reports new PR issues only, not a full inventory of the repair branch. No dispositions or gate settings changed.

## Main issue inventory

| Key | Status | Rule | File:line | Repair |
| --- | --- | --- | --- | --- |
| AaKOC_5bCHlC6LN3wZAT | Open | githubactions:S7637 | .github/workflows/batops.yml:19 | Pin pnpm setup to its v4 commit. |
| AaKOC_5bCHlC6LN3wZAU | Accepted | githubactions:S7637 | .github/workflows/batops.yml:61 | Pin AWS credentials action to its v4 commit. |
| AaKi2F9Cc6il88OfUmzx | Accepted | typescript:S8786 | apps/worker/src/ci-review.ts:75 | Strip JSON fence by suffix check and trim. |
| AaKdl2PJ9ugyNcdaphUq | Accepted | typescript:S8786 | apps/worker/src/execution.ts:75 | Parse signature and delimiters separately from bounded expression. |
| AaKdl2PJ9ugyNcdaphUr | Accepted | typescript:S8786 | apps/worker/src/execution.ts:90 | Strip TypeScript fence by suffix check and trim. |
| AaKdl2N39ugyNcdaphUp | Accepted | typescript:S7727 | apps/web/src/features/activity/render-demo.tsx:6 | Forward only accumulator and event. |
| AaKOC_5JCHlC6LN3wZAQ | Accepted | shell:S7688 | deploy/package.sh:15 | Use Bash nonempty index check. |
| AaKOC_5JCHlC6LN3wZAR | Accepted | shell:S7688 | deploy/package.sh:16 | Check successful symlink search and empty result separately. |
| AaKOC_5JCHlC6LN3wZAS | Accepted | shell:S7688 | deploy/package.sh:18 | Check successful environment-file search and empty result separately. |
| AaKOC_4oCHlC6LN3wZAN | Accepted | shell:S7688 | deploy/release.sh:23 | Use Bash nonempty index check. |
| AaKOC_4oCHlC6LN3wZAO | Accepted | shell:S7688 | deploy/release.sh:24 | Use Bash nonempty server check. |
| AaKUzXS45_2nYtjwor42 | Accepted | shell:S7688 | deploy/release.sh:25 | Use Bash nonempty database entry check. |
| AaKUzXS45_2nYtjwor43 | Accepted | shell:S7688 | deploy/release.sh:26 | Use Bash nonempty generated client check. |
| AaKOC_4oCHlC6LN3wZAP | Accepted | shell:S7688 | deploy/release.sh:28 | Check successful symlink search and empty result separately. |

Review deployment checks and all six action pins before merging. The other four pins remove mutable first-party action references without changing major versions. No change to deployment triggers, gate settings or issue dispositions.
