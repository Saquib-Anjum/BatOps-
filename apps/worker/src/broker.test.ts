import { generateKeyPairSync, randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import {
  checkReader,
  createGitHubBroker,
  createSonarBroker,
  parseRequiredChecks,
  summarizeChecks,
} from "./broker.js";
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
it("rejects missing analyses and never substitutes an older matching revision", async () => {
  const empty = createSonarBroker(config, async () =>
    json({ paging: { ...paging, total: 0 }, analyses: [] }),
  );
  await expect(empty.snapshot("main", sha)).rejects.toThrow(
    "Missing Sonar analysis",
  );
  const stale = createSonarBroker(config, async () =>
    json({
      paging: { ...paging, total: 2 },
      analyses: [
        { key: "latest", revision: "b".repeat(40) },
        { key: "older", revision: sha },
      ],
    }),
  );
  await expect(stale.snapshot("main", sha)).rejects.toThrow();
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
  // Simulate the server creating the draft but losing its response.
  broker.existingPullRequest.mockResolvedValueOnce(null);
  broker.createDraft.mockRejectedValueOnce(Error("response lost"));
  await expect(
    reconcileDraft(runId, expected, evidence, approval, broker),
  ).rejects.toThrow("response lost");
  expect(
    await reconcileDraft(runId, expected, evidence, approval, broker),
  ).toEqual(pr);
  expect(broker.createDraft).toHaveBeenCalledTimes(2);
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

it("requests only PR write authority and rejects excess or revoked grants", async () => {
  const { draftBroker } = await import("./broker.js");
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const cfg = {
    appId: 1,
    installationId: 2,
    privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    repository: { id: 3, fullName: "demo/app" },
  };
  const repo = { id: 3, full_name: "demo/app", default_branch: "main" };
  let mode = "excess",
    posted = 0;
  const broker = await draftBroker(cfg, async (url, options) => {
    if (String(url).endsWith("access_tokens")) {
      const { permissions, repository_ids } = JSON.parse(String(options?.body));
      expect(repository_ids).toEqual([3]);
      expect(permissions.contents).toBe("read");
      if (permissions.pull_requests === "write") {
        if (mode === "revoked") return json({}, 403);
        if (mode === "excess") permissions.contents = "write";
      }
      return json(
        {
          token: "fixture",
          expires_at: new Date(Date.now() + 60000),
          permissions,
          repositories: [repo],
        },
        201,
      );
    }
    if (String(url).endsWith("/pulls")) {
      expect(JSON.parse(String(options?.body))).toMatchObject({
        draft: true,
        base: "main",
      });
      posted++;
      return json({}, 201);
    }
    return json(repo);
  });
  const create = () =>
    broker.create(randomUUID(), "main", "title", "body", async () => {
      if (mode === "policy") throw Error("Revoked");
    });
  for (mode of ["excess", "revoked", "policy"])
    await expect(create()).rejects.toThrow();
  expect(posted).toBe(0);
  mode = "approved";
  await create();
  expect(posted).toBe(1);
});

it("reads only complete checks on a stable open draft", async () => {
  const repo = { id: 3, full_name: "demo/app" };
  const pins = {
    base: "main",
    branchName: "repair",
    baseSha: "b".repeat(40),
    candidateSha: sha,
  };
  const permissions = {
    contents: "read",
    pull_requests: "read",
    checks: "read",
  };
  let moved = false,
    total = 1,
    reads = 0;
  let appId = 9;
  let name = "build";
  const read = await checkReader(
    {
      appId: 1,
      installationId: 2,
      repository: { id: 3, fullName: repo.full_name },
      privateKey: generateKeyPairSync("rsa", { modulusLength: 2048 })
        .privateKey.export({ type: "pkcs8", format: "pem" })
        .toString(),
    },
    '[{"appId":9,"name":"build"}]',
    async (url, options) => {
      if (String(url).endsWith("access_tokens")) {
        expect(JSON.parse(String(options?.body)).permissions).toEqual(
          permissions,
        );
        return json(
          {
            permissions,
            token: "fixture",
            expires_at: new Date(Date.now() + 60000),
            repositories: [repo],
          },
          201,
        );
      }
      if (String(url).endsWith("/pulls/5")) {
        reads++;
        return json({
          number: 5,
          state: "open",
          draft: true,
          base: { repo, ref: "main", sha: pins.baseSha },
          head: {
            repo,
            ref: "repair",
            sha: moved && reads === 2 ? pins.baseSha : sha,
          },
        });
      }
      expect(String(url)).toContain(`/commits/${sha}/check-runs?`);
      return json({
        total_count: total,
        check_runs: [
          {
            id: 1,
            app: { id: appId },
            name,
            head_sha: sha,
            status: "completed",
            conclusion: "success",
          },
        ],
      });
    },
  );
  expect(await read(5, pins)).toBe("PASSED");
  appId = 10;
  expect(await read(5, pins)).toBe("UNKNOWN");
  appId = 9;
  name = "lint";
  expect(await read(5, pins)).toBe("UNKNOWN");
  name = "build";
  total = 2;
  await expect(read(5, pins)).rejects.toThrow();
  total = 1;
  reads = 0;
  moved = true;
  await expect(read(5, pins)).rejects.toThrow();
});
it("keeps absent or skipped checks unknown and prioritizes failures", () => {
  const pending = { status: "queued", conclusion: null };
  expect(summarizeChecks([])).toBe("UNKNOWN");
  expect(
    summarizeChecks([{ status: "completed", conclusion: "skipped" }]),
  ).toBe("UNKNOWN");
  expect(summarizeChecks([pending])).toBe("PENDING");
  expect(
    summarizeChecks([pending, { status: "completed", conclusion: "failure" }]),
  ).toBe("FAILED");
});

it("rejects empty, invalid and duplicate required check identities", () => {
  const entry = { appId: 9, name: "build" };
  for (const rows of [
    [],
    [entry, entry],
    [{ ...entry, name: " " }],
    [{ ...entry, appId: 0 }],
    [{ ...entry, extra: true }],
    Array(101).fill(entry),
  ]) {
    expect(() => parseRequiredChecks(JSON.stringify(rows))).toThrow();
  }
});
