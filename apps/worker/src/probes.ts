import { githubHealth, loadWorkerToken, sonarHealth } from "./access.js";

await loadWorkerToken(process.cwd());
for (const [label, probe] of [
  ["GitHub", githubHealth],
  ["SonarCloud", sonarHealth],
] as const) {
  try {
    await probe();
  } catch {
    console.error(`${label} access unavailable`);
    process.exitCode = 1;
  }
}
