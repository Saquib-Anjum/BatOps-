import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { credentials, required, sonar } from "./access.js";
import { createGitHubBroker } from "./broker.js";
import { assessCandidate } from "./candidate.js";
import { digest, receipt } from "./durable.js";
import { propose, validateModule } from "./execution.js";
import { checkCommit, commitCandidate } from "./workspace.js";

export function reviewConfig(ci = false) {
  const fullName = required("BATOPS_REVIEW_FULL_NAME").toLowerCase();
  const id = Number(required("BATOPS_REVIEW_GITHUB_ID"));
  if (!Number.isSafeInteger(id) || id < 1) throw Error("Invalid repository");
  return {
    userId: required("BATOPS_REVIEW_OWNER_ID"),
    repository: { id, fullName },
    project:
      ci && process.env.BATOPS_MODE !== "sonar"
        ? ""
        : required("SONAR_PROJECT_KEY"),
    ...(ci
      ? {
          ci: {
            ...(process.env.BATOPS_MODE === "sonar"
              ? { issueKey: required("BATOPS_SONAR_ISSUE_KEY") }
              : {}),
            base: required("BATOPS_CI_BASE_SHA"),
            dependencies: required("BATOPS_CI_NODE_MODULES"),
            branch: required("BATOPS_CI_BRANCH"),
          },
        }
      : {}),
  };
}
// Only the disposable integration runner supplies a local repository.
export type Review = ReturnType<typeof reviewConfig> & {
  task?: import("./sonar-task.js").SonarTask;
  checkedRun?: { url: string; failed: boolean };
  demo?: {
    prepare: (bare: string) => Promise<{ source: string; sha: string }>;
    observe: (
      stage: "baseline" | "candidate",
      accepts204: boolean,
    ) => Promise<void>;
  };
};
export type Result = {
  ci?: {
    url: string;
    base: string;
    files: string[];
    build: boolean;
    lint: boolean;
    patch: string;
    total: number;
    passed: number;
    previous: number;
    baseline: { test: boolean; build: boolean; lint: boolean };
  };
  revision: string;
  branch: string;
  test: boolean;
  decision: string;
  gate: string;
  analysisId: string | null;
};
export function reviewer(
  config: Review,
  dir: string,
  id: string,
  signal: AbortSignal,
) {
  const bare = join(dir, "repository.git");
  const repo = config.repository;
  const github = async () =>
    createGitHubBroker({ ...(await credentials()), repository: repo });
  async function baseline() {
    const stored = JSON.parse(
      await readFile(join(dir, "investigation.json"), "utf8"),
    );
    if (
      stored.repositoryId !== repo.id ||
      stored.fullName !== repo.fullName ||
      stored.project !== config.project ||
      stored.userId !== config.userId ||
      !/^[0-9a-f]{40}$/.test(stored.base)
    )
      throw Error("Review binding changed");
    return { base: String(stored.base), source: validateModule(stored.source) };
  }
  return {
    async remoteBase() {
      const broker = await github();
      const base = await broker.defaultHead();
      if (await broker.existingPullRequest(id))
        throw Error("Pull request already exists");
      const source = validateModule(
        await broker.sourceFile("src/health.ts", base.sha),
      );
      await broker.fetchBase(bare, base.sha, signal);
      return { source, sha: base.sha };
    },
    async investigate() {
      const base = config.demo
        ? await config.demo.prepare(bare)
        : await this.remoteBase();
      const source = validateModule(base.source);
      const checks = await checkCommit(bare, base.sha, signal);
      await config.demo?.observe("baseline", checks.accepts204);
      if (checks.test) throw Error("No failing regression");
      return {
        agent: "BatSignal",
        finding: "incorrect-health-range",
        base: base.sha,
        source,
        repositoryId: repo.id,
        fullName: repo.fullName,
        userId: config.userId,
        project: config.project,
      };
    },
    async repair() {
      const { base, source } = await baseline();
      // Never reissue an ambiguous model call after a crash.
      const empty = join(dir, "model");
      const change = await receipt(
        dir,
        "proposal",
        digest([id, base, source]),
        async () => {
          await mkdir(empty, { mode: 0o700 });
          await writeFile(
            join(dir, "proposal.started"),
            new Date().toISOString(),
            {
              flag: "wx",
              mode: 0o600,
            },
          );
          return propose(empty, source, signal);
        },
      );
      return {
        agent: "DarkKnight",
        ...(await commitCandidate(bare, id, base, source, change, signal)),
      };
    },
    async finish(): Promise<Result> {
      const { base } = await baseline();
      const { branch, revision } = JSON.parse(
        await readFile(join(dir, "repair.json"), "utf8"),
      );
      if (branch !== `batops/run-${id}` || !/^[a-f0-9]{40}$/.test(revision))
        throw Error("Invalid candidate");
      const key = digest([id, base, revision, config.project, repo.id]);
      const checks = await receipt(dir, "validation", key, () =>
        checkCommit(bare, revision, signal),
      );
      if (config.demo) {
        await config.demo.observe("candidate", checks.accepts204);
      } else {
        const broker = await github();
        if (
          (await broker.defaultHead()).sha !== base ||
          (await broker.existingPullRequest(id))
        )
          throw Error("Remote changed");
      }
      const evidence =
        checks.test && !config.demo
          ? await receipt(dir, "quality", key, () =>
              sonar()
                .gateForRevision(branch, revision)
                .catch(() => null),
            )
          : null;
      const projectKey = config.project,
        repositoryId = String(repo.id);
      const decision = assessCandidate(
        { head: revision, projectKey, repositoryId },
        {
          ...checks,
          revision,
          repositoryId,
          sonar: evidence && {
            projectKey,
            revision,
            status: evidence.gate,
            analysisId: evidence.analysisId,
          },
        },
      );
      return {
        revision,
        branch,
        test: checks.test,
        decision,
        gate: evidence?.gate ?? "UNVERIFIED",
        analysisId: evidence?.analysisId ?? null,
      };
    },
  };
}
