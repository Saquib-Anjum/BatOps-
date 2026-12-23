import { createHash, randomUUID } from "node:crypto";
import {
  appendFile,
  lstat,
  mkdir,
  open,
  readFile,
  rename,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  type AgentWorkflow,
  type AgentWorkflowCheckpoint,
  AgentWorkflowRunner,
  OmegaRuntime,
  ProviderRegistry,
} from "@future-agi/omega-core";
import { ciReviewer } from "./ci-review.js";
import { type Result, type Review, reviewer } from "./review.js";

const investigation = {
  agent: "BatSignal",
  finding: "missing-healthcheck",
  evidence: "fixture-service",
};
const repair = {
  agent: "DarkKnight",
  action: "propose-healthcheck",
  applied: false,
};
export const graph: AgentWorkflow = {
  id: "batops-phase4-fixture-v1",
  name: "Controlled fixture",
  nodes: [
    { id: "investigate", kind: "agent", config: { agentId: "BatSignal" } },
    { id: "repair", kind: "agent", config: { agentId: "DarkKnight" } },
  ],
  edges: [{ id: "handoff", source: "investigate", target: "repair" }],
  entryNodeIds: ["investigate"],
  outputNodeId: "repair",
};

export async function atomic(dir: string, name: string, value: unknown) {
  const tmp = join(dir, randomUUID());
  const file = await open(tmp, "wx", 0o600);
  try {
    await file.writeFile(JSON.stringify(value));
    await file.sync();
  } finally {
    await file.close();
  }
  await rename(tmp, join(dir, name));
  const folder = await open(dir, "r");
  try {
    await folder.sync();
  } finally {
    await folder.close();
  }
}

type Saved = {
  runId: string;
  version: string;
  omegaId: string;
  checkpoint: AgentWorkflowCheckpoint;
};
const digest = (saved: Saved) =>
  createHash("sha256").update(JSON.stringify(saved)).digest("hex");
async function load(
  dir: string,
  id: string,
  version: string,
): Promise<Saved | undefined> {
  let raw: string;
  try {
    raw = await readFile(join(dir, "checkpoint.json"), "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return;
    throw error;
  }
  const { saved, checksum } = JSON.parse(raw);
  if (
    saved.runId !== id ||
    saved.version !== version ||
    digest(saved) !== checksum ||
    !["after_superstep", "finished"].includes(saved.checkpoint.phase)
  )
    throw Error("Invalid or failed checkpoint");
  return saved;
}

export async function runWorkflow(
  root: string,
  runId: string,
  project: (state: Saved & { result?: Result }) => Promise<void>,
  signal: AbortSignal = new AbortController().signal,
  review?: Review,
) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(runId))
    throw Error("Invalid fixture run ID");
  const dir = resolve(root, runId);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  if (!(await lstat(dir)).isDirectory()) throw Error("Invalid run directory");
  const live = review?.ci
    ? ciReviewer(review, dir, runId, signal)
    : review
      ? reviewer(review, dir, runId, signal)
      : undefined;
  const workflow = live
    ? {
        ...graph,
        id: review?.ci
          ? "batops-ci-v1"
          : review?.demo
            ? "batops-demo-v1"
            : "batops-health-v1",
        name: review?.ci ? "GitHub Actions review" : "Health range review",
      }
    : graph;
  const previous = await load(dir, runId, workflow.id);
  async function publish(saved: Saved) {
    if (live && saved.checkpoint.phase === "finished") {
      const result = await live.finish();
      await atomic(dir, "verification.json", result);
      await project({ ...saved, result });
    } else await project(saved);
  }
  const start = Date.now();
  async function log(event: string, agent = "BatCore") {
    const path = join(dir, "events.jsonl");
    if (((await lstat(path).catch(() => undefined))?.size ?? 0) > 262144)
      await rename(path, join(dir, "events.previous.jsonl"));
    await appendFile(
      path,
      `${JSON.stringify({
        timestamp: new Date(),
        runId,
        fixture: !live || !!review?.demo,
        agent,
        event,
        elapsedMs: Date.now() - start,
      })}\n`,
      { mode: 0o600 },
    );
  }
  async function check(name: string, value: unknown) {
    if ((await readFile(join(dir, name), "utf8")) !== JSON.stringify(value))
      throw Error("Fixture artifact mismatch");
  }
  if (previous) {
    if (!live) {
      await check("investigation.json", investigation);
      if (
        previous.checkpoint.phase === "finished" ||
        previous.checkpoint.completedNodeIds.includes("repair")
      )
        await check("repair.json", repair);
    }
    await log("recovered");
    await publish(previous);
    if (previous.checkpoint.phase === "finished") return;
  }
  const model = review?.ci ? "ci-review" : live ? "health-review" : "fixture";
  const providers = new ProviderRegistry().register({
    id: model,
    supports: ["text"],
    async generate({ agent, messages }) {
      signal?.throwIfAborted();
      await log("started", agent.id);
      if (live) {
        if (agent.id === "BatSignal") {
          const plan = await live.investigate();
          await atomic(dir, "investigation.json", plan);
          return { content: plan.finding };
        }
        if (
          agent.id !== "DarkKnight" ||
          !JSON.stringify(messages).includes(
            review?.ci ? "failed-ci" : "incorrect-health-range",
          )
        )
          throw Error("Missing investigation");
        const change = await live.repair();
        await atomic(dir, "repair.json", change);
        return { content: change.revision };
      }
      if (agent.id === "BatSignal") {
        await atomic(dir, "investigation.json", investigation);
        return { content: JSON.stringify(investigation) };
      }
      if (
        agent.id !== "DarkKnight" ||
        !JSON.stringify(messages).includes(investigation.finding)
      )
        throw Error("Missing investigation handoff");
      await check("investigation.json", investigation);
      await atomic(dir, "repair.json", repair);
      return { content: JSON.stringify(repair) };
    },
  });
  const runner = new AgentWorkflowRunner({
    runtime: new OmegaRuntime({ providers }),
    agents: ["BatSignal", "DarkKnight"].map((id) => ({
      id,
      name: id,
      instructions: review?.ci
        ? "Review the approved failed push run"
        : live
          ? "Review the authorized health module"
          : "Controlled fixture only",
      model,
    })),
    maxConcurrency: 1,
    durability: "sync",
    async onCheckpoint(checkpoint, { workflowRunId }) {
      const saved = {
        runId,
        version: workflow.id,
        omegaId: workflowRunId,
        checkpoint,
      };
      await atomic(dir, "checkpoint.json", { saved, checksum: digest(saved) });
      await log(checkpoint.phase);
      if (checkpoint.phase === "failed" || checkpoint.phase === "waiting")
        throw Error("Workflow stopped");
      if (!live && checkpoint.phase === "finished") {
        await check("investigation.json", investigation);
        await check("repair.json", repair);
      }
      await publish(saved);
    },
  });
  const input = {
    input: review?.ci
      ? "ci-review"
      : live
        ? "health-review"
        : "fixture-service",
    signal,
  };
  const result = previous
    ? await runner.resume(workflow, input, {
        checkpoint: previous.checkpoint,
        runId: previous.omegaId,
      })
    : await runner.run(workflow, input);
  if (result.status !== "succeeded") throw Error("Workflow failed");
}
