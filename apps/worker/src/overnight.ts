import assert from "node:assert/strict";
import {
  appendFile,
  mkdtemp,
  readFile,
  realpath,
  writeFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  AgentWorkflowRunner,
  OmegaRuntime,
  ProviderRegistry,
} from "@future-agi/omega-core";
import { probeHealth } from "./demo-health.js";
import { atomic, graph } from "./omega.js";
import { checkCommit, git } from "./workspace.js";

const [demo, id, mode] = process.argv.slice(2);
assert(/^demo-[a-zA-Z0-9]{6}$/.test(demo) && /^[a-f0-9-]{36}$/.test(id));
assert(mode === "--once" || mode === "--six-hours");
const root = resolve("apps/worker/runs", demo, id);
const bare = join(root, "repository.git");
assert.equal(await realpath(bare), bare);
const read = async (name: string) =>
  JSON.parse(await readFile(join(root, name), "utf8"));
const { base } = await read("investigation.json");
const evidence = await read("evidence.json");
const revision = evidence.revision;
assert(
  evidence.id === id &&
    evidence.mode === "controlled demo" &&
    evidence.attempts === 1,
);
assert([base, revision].every((s) => /^[a-f0-9]{40}$/.test(s)));
const history = await git(
  bare,
  ["rev-list", "--parents", "-1", `refs/heads/batops/run-${id}`],
  AbortSignal.timeout(5000),
);
assert.equal(history.trim(), `${revision} ${base}`);
const output = await mkdtemp(join(root, "watch-"));
console.log(output);
const interval = 5 * 60 * 1000;
const duration = mode === "--once" ? 0 : 6 * 60 * 60 * 1000;
const start = performance.now();
let round = 0,
  sequence = 0;
async function record(event: string, fields: Record<string, unknown> = {}) {
  const timestamp = new Date();
  await appendFile(
    join(output, "events.jsonl"),
    `${JSON.stringify({ timestamp, sequence: ++sequence, round, event, id, mode, elapsedMs: Math.round(performance.now() - start), ...fields })}\n`,
    { mode: 0o600, flush: true },
  );
}
const providers = new ProviderRegistry().register({
  id: "demo-regression",
  supports: ["text"],
  async generate({ agent, messages }) {
    const baseline = agent.id === "BatSignal";
    if (!baseline)
      assert(
        agent.id === "DarkKnight" &&
          JSON.stringify(messages).includes("baseline-503"),
      );
    const sha = baseline ? base : revision;
    const begin = performance.now();
    await record("check.started", { agent: agent.id, sha });
    const results = await checkCommit(bare, sha, AbortSignal.timeout(60000));
    const status = await probeHealth(results.accepts204);
    await record("check.result", {
      agent: agent.id,
      sha,
      status,
      ...results,
      durationMs: Math.round(performance.now() - begin),
    });
    assert.equal(status, baseline ? 503 : 200);
    assert.equal(results.test, !baseline);
    return { content: baseline ? "baseline-503" : "candidate-200" };
  },
});
const runner = new AgentWorkflowRunner({
  agents: ["BatSignal", "DarkKnight"].map((id) => ({
    id,
    name: id,
    model: "demo-regression",
    instructions: "Check pinned demo revisions only",
  })),
  runtime: new OmegaRuntime({ providers }),
  durability: "sync",
  maxConcurrency: 1,
  async onCheckpoint(checkpoint, { workflowRunId }) {
    await atomic(output, "checkpoint.json", {
      id,
      round,
      workflowRunId,
      checkpoint,
    });
    await record("checkpoint", {
      workflowRunId,
      phase: checkpoint.phase,
      checkpointId: checkpoint.id,
    });
  },
});
try {
  await record("watch.started", { pid: process.pid, base, revision, duration });
  for (;;) {
    round++;
    const result = await runner.run(
      {
        ...graph,
        id: "demo-regression-v1",
        name: "Controlled regression watch",
      },
      { input: "status-204", signal: AbortSignal.timeout(120000) },
    );
    assert.equal(result.status, "succeeded");
    await record("round.passed", { workflowRunId: result.id });
    const elapsed = performance.now() - start;
    if (elapsed >= duration) break;
    await delay(Math.max(0, Math.min(round * interval, duration) - elapsed));
  }
  const seconds = Math.floor((performance.now() - start) / 1000);
  await writeFile(
    join(output, "morning-report.md"),
    `# Controlled regression watch\n\n${round} paired checks passed in ${seconds} seconds. The original commit returned 503 and the Tirion candidate ${revision} returned 200. Each check ran against a local Git object. Sonar unverified. No PR or deployment.\n`,
  );
  await record("watch.completed", { seconds, rounds: round });
} catch {
  await record("watch.failed");
  process.exitCode = 1;
}
