import { sign } from "node:crypto";
import { TextDecoder } from "node:util";
import { fetchBase } from "./workspace.js";

export type Fetch = typeof globalThis.fetch;
export interface Repository {
  id: number;
  fullName: string;
}
export interface GitHubConfig {
  appId: number;
  installationId: number;
  privateKey: string;
  repository: Repository;
}
export interface SonarConfig {
  token: string;
  project: string;
  organization: string;
}
export interface Head {
  branch: string;
  sha: string;
}
export interface PullRequest {
  number: number;
  state: "open" | "closed";
  headSha: string;
}
export interface Issue {
  key: string;
  rule: string;
  severity: string;
  component: string;
  message: string;
  line?: number;
}
export type Gate = "OK" | "ERROR" | "WARN";
type Json = Record<string, unknown>;
const GH = "https://api.github.com";
const SC = "https://sonarcloud.io";
const SHA = /^[a-f0-9]{40}$/;
const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

function check(value: unknown): asserts value {
  if (!value) throw new Error("Broker validation failed");
}
function obj(value: unknown): Json {
  check(value !== null && typeof value === "object" && !Array.isArray(value));
  return value as Json;
}
function str(value: unknown): string {
  check(typeof value === "string" && value.length > 0);
  return value;
}
function id(value: unknown): number {
  check(typeof value === "number" && Number.isSafeInteger(value) && value > 0);
  return value;
}
function sha(value: unknown): string {
  const result = str(value);
  check(SHA.test(result));
  return result;
}
function branch(value: string): string {
  check(value.length <= 255 && /^[A-Za-z0-9_][A-Za-z0-9_./-]*$/.test(value));
  check(!value.includes("..") && !value.endsWith("."));
  check(
    value
      .split("/")
      .every((s) => s && !s.startsWith(".") && !s.endsWith(".lock")),
  );
  return value;
}
function query(params: Record<string, string>): string {
  return `?${new URLSearchParams(params)}`;
}
export async function request(
  fetcher: Fetch,
  host: typeof GH | typeof SC,
  path: string,
  token: string,
  body?: Json,
  cap = 1_048_576,
): Promise<unknown> {
  try {
    const url = new URL(host + path);
    check(url.origin === host && path.startsWith("/") && !url.hash);
    const response = await fetcher(url, {
      method: body ? "POST" : "GET",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept:
          host === GH ? "application/vnd.github+json" : "application/json",
        ...(host === GH ? { "X-GitHub-Api-Version": "2022-11-28" } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    check(
      response.status === (body ? 201 : 200) &&
        !response.redirected &&
        response.body,
    );
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        check(size <= cap);
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    return JSON.parse(utf8.decode(Buffer.concat(chunks, size))) as unknown;
  } catch {
    throw new Error("Broker upstream request failed");
  }
}
export function createAppJwt(
  config: Pick<GitHubConfig, "appId" | "privateKey">,
): string {
  const now = Math.floor(Date.now() / 1000);
  const encode = (v: Json) =>
    Buffer.from(JSON.stringify(v)).toString("base64url");
  const payload = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: String(id(config.appId)),
    iat: now - 60,
    exp: now + 480,
  })}`;
  try {
    return `${payload}.${sign("RSA-SHA256", Buffer.from(payload), config.privateKey).toString("base64url")}`;
  } catch {
    throw new Error("GitHub App signing failed");
  }
}
export async function createGitHubBroker(
  config: GitHubConfig,
  fetcher: Fetch = fetch,
) {
  const repoId = id(config.repository.id);
  const name = str(config.repository.fullName);
  check(/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(name));
  check(![".", ".."].includes(name.split("/")[1] ?? ""));
  const verify = (value: unknown) => {
    const repo = obj(value);
    check(
      repo.id === repoId &&
        str(repo.full_name).toLowerCase() === name.toLowerCase(),
    );
    return repo;
  };
  const auth = obj(
    await request(
      fetcher,
      GH,
      `/app/installations/${id(config.installationId)}/access_tokens`,
      createAppJwt(config),
      {
        repository_ids: [repoId],
        permissions: { contents: "read", pull_requests: "read" },
      },
    ),
  );
  const permissions = obj(auth.permissions);
  check(
    permissions.contents === "read" && permissions.pull_requests === "read",
  );
  check(
    Object.entries(permissions).every(
      ([k, v]) =>
        ["contents", "pull_requests", "metadata"].includes(k) && v === "read",
    ),
  );
  check(Array.isArray(auth.repositories) && auth.repositories.length === 1);
  verify(auth.repositories[0]);
  const expires = Date.parse(str(auth.expires_at));
  check(expires > Date.now() && expires <= Date.now() + 3_660_000);
  const token = str(auth.token);
  const get = (path: string) => {
    check(Date.now() + 10_000 < expires);
    return request(fetcher, GH, `/repos/${name}${path}`, token);
  };
  const base = branch(str(verify(await get("")).default_branch));
  return {
    async fetchBase(dir: string, revision: string, signal: AbortSignal) {
      const repository = verify(await get(""));
      check(
        typeof repository.size === "number" &&
          repository.size >= 0 &&
          repository.size <= 8192,
      );
      await fetchBase(dir, name, sha(revision), token, signal);
    },
    async branchHead(ref: string) {
      const result = obj(
        await get(`/branches/${encodeURIComponent(branch(ref))}`),
      );
      check(result.name === ref);
      return sha(obj(result.commit).sha);
    },
    async defaultHead(): Promise<Head> {
      const ref = obj(await get(`/branches/${encodeURIComponent(base)}`));
      check(ref.name === base);
      return { branch: base, sha: sha(obj(ref.commit).sha) };
    },
    async sourceFile(path: string, revision: string): Promise<string> {
      check(path === "src/health.ts");
      const parts = path.split("/");
      check(parts.every((s) => s && s !== "." && s !== ".."));
      const file = obj(
        await get(
          `/contents/${parts.map(encodeURIComponent).join("/")}?ref=${sha(revision)}`,
        ),
      );
      check(
        file.type === "file" &&
          file.path === path &&
          file.encoding === "base64",
      );
      check(
        !file.submodule_git_url &&
          !file.target &&
          typeof file.content === "string",
      );
      const encoded = file.content.replace(/\r?\n/g, "");
      const bytes = Buffer.from(encoded, "base64");
      check(bytes.length <= 65_536 && bytes.length === file.size);
      check(bytes.toString("base64") === encoded && !bytes.includes(0));
      try {
        return utf8.decode(bytes);
      } catch {
        throw new Error("Invalid UTF-8 source");
      }
    },
    async existingPullRequest(runId: string): Promise<PullRequest | null> {
      check(UUID.test(runId));
      const head = `batops/run-${runId}`;
      const rows = await get(
        `/pulls${query({
          state: "all",
          head: `${name.split("/")[0]}:${head}`,
          base,
          per_page: "2",
        })}`,
      );
      check(Array.isArray(rows) && rows.length <= 1);
      if (!rows.length) return null;
      const pr = obj(rows[0]),
        h = obj(pr.head),
        b = obj(pr.base);
      verify(h.repo);
      verify(b.repo);
      check(
        h.ref === head &&
          b.ref === base &&
          (pr.state === "open" || pr.state === "closed"),
      );
      return { number: id(pr.number), state: pr.state, headSha: sha(h.sha) };
    },
  };
}
export function createSonarBroker(config: SonarConfig, fetcher: Fetch = fetch) {
  const project = str(config.project),
    organization = str(config.organization),
    token = str(config.token);
  check(/^[\w.:-]+$/.test(project) && /^[\w.-]+$/.test(organization));
  const get = async (path: string, params: Record<string, string>) =>
    obj(await request(fetcher, SC, `/api/${path}${query(params)}`, token));
  async function* pages(
    path: string,
    params: Record<string, string>,
    field: string,
  ) {
    let total = -1;
    for (let p = 1; p <= 100; p++) {
      const data = await get(path, { ...params, p: String(p), ps: "100" });
      const paging = obj(data.paging),
        rows = data[field];
      check(
        paging.pageIndex === p &&
          paging.pageSize === 100 &&
          Array.isArray(rows),
      );
      check(
        typeof paging.total === "number" && Number.isSafeInteger(paging.total),
      );
      if (p === 1) total = paging.total;
      check(total >= 0 && total <= 10_000 && paging.total === total);
      check(rows.length === Math.min(100, total - (p - 1) * 100));
      for (const row of rows) yield obj(row);
      if (p * 100 >= total) return;
    }
    throw new Error("Sonar pagination limit exceeded");
  }
  return {
    async gateForRevision(
      ref: string,
      revision: string,
    ): Promise<{ analysisId: string; gate: Gate }> {
      const params = { project, branch: branch(ref) };
      sha(revision);
      for await (const analysis of pages(
        "project_analyses/search",
        params,
        "analyses",
      )) {
        if (analysis.revision !== revision) continue;
        const analysisId = str(analysis.key);
        const data = await get("qualitygates/project_status", { analysisId });
        const gate = obj(data.projectStatus).status;
        check(gate === "OK" || gate === "WARN" || gate === "ERROR");
        return { analysisId, gate };
      }
      throw new Error("Exact Sonar analysis not found");
    },
    async issues(ref: string): Promise<Issue[]> {
      const params = {
        organization,
        componentKeys: project,
        branch: branch(ref),
        resolved: "false",
      };
      const result: Issue[] = [],
        seen = new Set<string>();
      for await (const row of pages("issues/search", params, "issues")) {
        const key = str(row.key),
          component = str(row.component);
        check(row.project === project && !seen.has(key));
        check(component === project || component.startsWith(`${project}:`));
        seen.add(key);
        result.push({
          key,
          component,
          rule: str(row.rule),
          severity: str(row.severity),
          message: str(row.message),
          ...(row.line === undefined ? {} : { line: id(row.line) }),
        });
      }
      return result;
    },
  };
}
