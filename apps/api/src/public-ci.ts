import type { PublicCI } from "@batops/shared";
import { z } from "zod";

const id = z.number().int().positive();
const runSchema = z.object({
  id,
  name: z.string().nullable(),
  head_sha: z.string().regex(/^[a-f0-9]{40}$/),
  status: z.string(),
  conclusion: z.string().nullable(),
  updated_at: z.string(),
});
const jobSchema = z.object({
  id,
  name: z.string(),
  conclusion: z.string().nullable(),
  steps: z.array(
    z.object({ name: z.string(), conclusion: z.string().nullable() }),
  ),
});
const annotation = z.object({
  path: z.string(),
  start_line: z.number(),
  title: z.string().nullable(),
  annotation_level: z.string(),
  message: z.string(),
});

export async function publicCI(
  fullName: string,
  branch: string,
  request = fetch,
): Promise<PublicCI> {
  if (!/^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/i.test(fullName))
    throw Error("Invalid repository");
  const signal = AbortSignal.timeout(10000);
  async function read(path: string): Promise<unknown> {
    const result = await request(
      `https://api.github.com/repos/${fullName}/${path}`,
      { redirect: "error", signal, credentials: "omit" },
    );
    if (!result.ok) throw Error("GitHub unavailable");
    return result.json();
  }
  const [run] = z
    .object({ workflow_runs: z.array(runSchema) })
    .parse(
      await read(
        `actions/runs?per_page=1&branch=${encodeURIComponent(branch)}`,
      ),
    ).workflow_runs;
  if (!run) return { branch };
  const summary = {
    branch,
    name: run.name,
    revision: run.head_sha,
    status: run.conclusion ?? run.status,
    updated: run.updated_at,
    url: `https://github.com/${fullName}/actions/runs/${run.id}`,
  };
  if (run.conclusion !== "failure") return summary;
  try {
    const jobs = z
      .object({ jobs: z.array(jobSchema) })
      .parse(await read(`actions/runs/${run.id}/jobs?per_page=100`))
      .jobs.filter((job) => job.conclusion === "failure");
    const first = jobs[0];
    if (!first) return { ...summary, incomplete: true };
    const steps = jobs.flatMap((job) =>
      job.steps
        .filter((step) => step.conclusion === "failure")
        .map((step) => `${job.name} / ${step.name}`),
    );
    try {
      const notes = z
        .array(annotation)
        .parse(await read(`check-runs/${first.id}/annotations?per_page=100`));
      return {
        ...summary,
        steps,
        job: first.name,
        notes: notes.map((n, position) => ({
          id: `${first.id}-${position}`,
          file: n.path,
          line: n.start_line,
          title: n.title,
          level: n.annotation_level,
          message: n.message.slice(0, 400),
        })),
      };
    } catch {
      return { ...summary, steps, incomplete: true };
    }
  } catch {
    return { ...summary, incomplete: true };
  }
}
