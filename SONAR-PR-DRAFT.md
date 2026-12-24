# Bound worker parsing, pin CI actions and harden release checks

Base: GitHub `main` (`50d3bc8c368045b31cce7953391aaaa38038d979`) ← `fix/sonar-main` (`d9eed395a0e26a2a283960707c6baea64ec86e06`, including `3a0f134`). Draft only; do not merge pending review and analysis.

The candidate addresses the 14 Major findings listed in `SONAR-INVENTORY.md` on the repair branch. It separates health-module signature and expression validation, removes ambiguous whitespace scans from model response parsing, forwards only the two required reducer arguments, and checks both find failures and unexpected results before packaging or activation. All six Actions references use full SHA pins. No gate or disposition changes.

Local verification: Prisma generation, Biome, TypeScript, 104 Vitest tests in 17 files, and build with the workflow's VITE_API_URL fallback passed. Both modified scripts passed bash -n. No deployment or live provider testing. An earlier crash fixture timeout did not recur in the fresh full run (104 passed, 0 failed). `git diff --check main` passed. The build reported a nonfatal `use client` directive warning.

Live main analysis `b8720248-c875-4392-bf6f-53df767305a0`: 1 Open, 13 Accepted, 0 hotspots. Gate ERROR: new security rating 3 versus required 1. All six action SHAs matched upstream v4 tags. The worker also rejects line breaks that terminate `return` before its expression.

Tirion rechecked all 14 keys, severities, rules and locations against the AWS-configured SonarCloud API, and verified the pins using Git. SonarCloud listed no candidate branch or PR analysis. Candidate issue count, closures and gate remain unknown; a PR new-code pass alone cannot establish closure of the 13 Accepted findings.

**Review requested:** review deployment checks and worker input boundaries. After authorized publication, request the project's SonarQube Cloud analysis for the exact candidate SHA. The checked-in BatOps workflow does not invoke a scanner. Attach analysis ID, gate, Open and Accepted issue comparison by key, new findings and hotspot review before merge. Recheck main separately after merge.
