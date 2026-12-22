import { generateKeyPairSync, randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { createGitHubBroker, createSonarBroker } from "./broker.js";
import { execute, validateModule } from "./execution.js";
import { reconcileDraft, submitApprovedDraft } from "./pull-request.js";

const sha = "a".repeat(40);
const config = { token: "fixture", project: "demo", organization: "demo" };
const paging = { pageIndex: 1, pageSize: 100, total: 1 };
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
it("binds the Sonar gate to the analysis for the exact candidate", async () => {
  const urls: string[] = [];
  const broker = createSonarBroker(config, async (url, opts) => {
    expect(opts?.redirect).toBe("error");
    urls.push(String(url));
    return String(url).includes("project_analyses")
      ? json({ paging, analyses: [{ key: "exact", revision: sha }] })
      : json({ projectStatus: { status: "OK" } });
  });
  await expect(
    broker.gateForRevision("main", "b".repeat(40)),
  ).rejects.toThrow();
  expect(urls).toHaveLength(1);
  expect(await broker.gateForRevision("main", sha)).toEqual({
    analysisId: "exact",
    gate: "OK",
  });
  expect(urls[2]).toContain("analysisId=exact");
});
it("paginates unresolved issues and rejects provider failures", async () => {
  const broker = createSonarBroker(config, async (url) => {
    const p = Number(new URL(String(url)).searchParams.get("p"));
    return json({
      paging: { ...paging, pageIndex: p, total: 101 },
      issues: Array.from({ length: p === 1 ? 100 : 1 }, (_, i) => ({
        key: `${p}-${i}`,
        project: "demo",
        component: "demo:src/health.ts",
        message: "example",
        rule: "example",
        severity: "MAJOR",
      })),
    });
  });
  expect(await broker.issues("main")).toHaveLength(101);
  await expect(
    createSonarBroker(config, async () =>
      json({ message: "private" }, 429),
    ).issues("main"),
  ).rejects.toThrow("Broker upstream request failed");
});
it("uses a scoped installation token and rejects another repository", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const cfg = {
    appId: 1,
    installationId: 2,
    privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    repository: { id: 3, fullName: "demo/app" },
  };
  const repo = { id: 3, full_name: "demo/app", default_branch: "main" };
  const runId = randomUUID(),
    head = `batops/run-${runId}`;
  let created = 0;
  const request = vi.fn(
    async (url: Parameters<typeof fetch>[0], options?: RequestInit) => {
      if (String(url).endsWith("access_tokens")) {
        expect(JSON.parse(String(options?.body))).toEqual({
          repository_ids: [3],
          permissions: { contents: "read", pull_requests: "read" },
        });
        return json(
          {
            token: "fixture",
            expires_at: new Date(Date.now() + 60000),
            permissions: { contents: "read", pull_requests: "read" },
            repositories: [repo],
          },
          201,
        );
      }
      if (String(url).endsWith("/pulls")) {
        expect(options?.method).toEqual("POST");
        expect(JSON.parse(String(options?.body))).toMatchObject({
          draft: true,
          head,
          base: "main",
        });
        created++;
        return json({ draft: true, number: 1 }, 201);
      }
      if (decodeURIComponent(String(url)).endsWith(`/branches/${head}`))
        return json({ name: head, commit: { sha: "b".repeat(40) } });
      if (String(url).includes("/branches/"))
        return json({ name: "main", commit: { sha } });
      if (String(url).includes("/pulls?"))
        return json(
          created
            ? [
                {
                  state: "open",
                  number: 1,
                  head: { ref: head, sha: "b".repeat(40), repo },
                  base: { ref: "main", repo },
                },
              ]
            : [],
        );
      return json(repo);
    },
  );
  const broker = await createGitHubBroker(cfg, request);
  expect((await broker.defaultHead()).sha).toBe(sha);
  expect(await broker.existingPullRequest(randomUUID())).toBeNull();
  const revision = "b".repeat(40),
    repositoryId = "3",
    projectKey = "demo";
  const issue = vi.fn(async () => "test-draft-token");
  for (let i = 0; i < 2; i++)
    await submitApprovedDraft(
      cfg,
      runId,
      { repositoryId, head: revision, projectKey },
      {
        repositoryId,
        revision,
        test: true,
        typecheck: true,
        build: true,
        sonar: { revision, projectKey, status: "OK", analysisId: "fixture" },
      },
      {
        repositoryId,
        runId,
        revision,
        baseRevision: sha,
        decision: "approved",
      },
      issue,
      request,
    );
  expect(created).toBe(1);
  expect(issue).toHaveBeenCalledTimes(1);
  await expect(broker.sourceFile("../secret", sha)).rejects.toThrow();
  await expect(
    createGitHubBroker(
      { ...cfg, repository: { id: 4, fullName: "demo/app" } },
      request,
    ),
  ).rejects.toThrow();
});
it("reuses a matching PR and blocks stale approvals", async () => {
  const runId = randomUUID();
  const expected = { head: sha, repositoryId: "42", projectKey: "demo" };
  const evidence = {
    repositoryId: "42",
    revision: sha,
    test: true,
    typecheck: true,
    build: true,
    sonar: {
      projectKey: "demo",
      revision: sha,
      analysisId: "ok",
      status: "OK",
    },
  };
  const approval = {
    decision: "approved" as const,
    runId,
    repositoryId: "42",
    baseRevision: "b".repeat(40),
    revision: sha,
  };
  const pr = { number: 1, state: "open" as const, headSha: sha };
  const broker = {
    defaultHead: async () => ({ branch: "main", sha: approval.baseRevision }),
    branchHead: async () => sha,
    existingPullRequest: vi
      .fn(async (): Promise<typeof pr | null> => pr)
      .mockResolvedValueOnce(null),
    createDraft: vi.fn(async () => pr),
  };
  for (let i = 0; i < 2; i++)
    expect(
      await reconcileDraft(runId, expected, evidence, approval, broker),
    ).toEqual(pr);
  expect(broker.createDraft).toHaveBeenCalledTimes(1);
  await expect(
    reconcileDraft(
      runId,
      expected,
      evidence,
      { ...approval, revision: "bad" },
      broker,
    ),
  ).rejects.toThrow();
});
it("rejects executable extras and stops overlong or noisy children", async () => {
  expect(() =>
    validateModule(
      "export function isHealthy(status:number):boolean{return status===200;} process.exit()",
    ),
  ).toThrow();
  const signal = new AbortController().signal;
  await expect(
    execute(".", process.execPath, ["-e", "setInterval(()=>{},5000)"], signal, {
      timeout: 100,
    }),
  ).rejects.toThrow();
  await expect(
    execute(
      ".",
      process.execPath,
      ["-e", "process.stdout.write('x'.repeat(140000))"],
      signal,
    ),
  ).rejects.toThrow();
});
