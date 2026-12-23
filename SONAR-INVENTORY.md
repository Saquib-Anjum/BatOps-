# BatOps main — SonarQube Cloud repair inventory

Baseline `50d3bc8c368045b31cce7953391aaaa38038d979`, analysis `b8720248-c875-4392-bf6f-53df767305a0`: gate ERROR, 14 Major issues (1 Open, 13 Accepted), 0 hotspots. Locations refer to main. These are proposed repairs, not scanner-confirmed closures.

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
