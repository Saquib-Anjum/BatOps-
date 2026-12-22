import { readFile, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { createAppJwt, createSonarBroker, request } from "./broker.js";

export function required(name: string) {
  const value = process.env[name];
  if (!value?.trim()) throw Error(`Missing operator setting: ${name}`);
  return value;
}
// A login shell can export an obsolete token that shadows Node's --env-file.
export async function loadWorkerToken(dir: string) {
  let contents: string;
  try {
    contents = await readFile(join(dir, ".env"), "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return;
    throw error;
  }
  const token = parseEnv(contents).SONAR_TOKEN;
  if (token !== undefined) process.env.SONAR_TOKEN = token;
}
export async function credentials() {
  const path = await realpath(required("GITHUB_APP_PRIVATE_KEY_PATH"));
  if (
    !path.startsWith(`${join(homedir(), ".config")}/`) ||
    path.includes("/.ssh/")
  )
    throw Error("Unsafe application key path");
  const info = await stat(path);
  if (
    !info.isFile() ||
    info.mode & 0o077 ||
    info.uid !== process.getuid?.() ||
    info.size > 16384
  )
    throw Error("Unsafe application key permissions");
  return {
    appId: Number(required("GITHUB_APP_ID")),
    installationId: Number(required("GITHUB_APP_INSTALLATION_ID")),
    privateKey: await readFile(path, "utf8"),
  };
}
export function sonar() {
  return createSonarBroker({
    project: required("SONAR_PROJECT_KEY"),
    organization: required("SONAR_ORGANIZATION"),
    token: required("SONAR_TOKEN"),
  });
}
export async function githubHealth() {
  const app = await credentials();
  if (!Number.isSafeInteger(app.installationId) || app.installationId <= 0)
    throw Error("Invalid installation");
  const info = await request(
    fetch,
    "https://api.github.com",
    `/app/installations/${app.installationId}`,
    createAppJwt(app),
  );
  if (
    !info ||
    typeof info !== "object" ||
    !("id" in info) ||
    info.id !== app.installationId ||
    !("suspended_at" in info) ||
    info.suspended_at !== null
  )
    throw Error("Installation unavailable");
  console.log("GitHub App installation active");
}
export async function sonarHealth() {
  const auth = await request(
    fetch,
    "https://sonarcloud.io",
    "/api/authentication/validate",
    required("SONAR_TOKEN"),
  );
  if (
    !auth ||
    typeof auth !== "object" ||
    !("valid" in auth) ||
    auth.valid !== true
  )
    throw Error("Sonar authentication unavailable");
  console.log("Sonar authentication valid");
}
