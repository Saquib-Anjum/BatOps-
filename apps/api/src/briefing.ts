import type { database } from "../../../packages/database/src/index.js";

// Only public dashboard fields belong here. Exclude lease IDs, raw patches,
// activity metadata, agent payloads and provider configuration.
export async function briefing(
  db: ReturnType<typeof database>,
  id: string,
  userId: string,
) {
  const item = await db.morningReport.findFirst({
    where: { id, userId, patrol: { userId } },
    select: {
      id: true,
      summary: true,
      content: true,
      createdAt: true,
      incidentCount: true,
      prCount: true,
      patrolId: true,
      patrol: {
        select: {
          id: true,
          startedAt: true,
          completedAt: true,
          status: true,
          repository: { select: { fullName: true } },
          events: {
            orderBy: { sequence: "asc" },
            select: {
              id: true,
              sequence: true,
              createdAt: true,
              agentName: true,
              eventType: true,
              message: true,
              severity: true,
            },
          },
          executions: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              incidentId: true,
              status: true,
              retryCount: true,
              currentStep: true,
              checkpoints: { orderBy: { createdAt: "asc" } },
            },
          },
          incidents: {
            orderBy: { detectedAt: "desc" },
            select: {
              id: true,
              patrolId: true,
              title: true,
              description: true,
              rootCause: true,
              status: true,
              severity: true,
              affectedFiles: true,
              detectedAt: true,
              resolvedAt: true,
              source: true,
              sourceKey: true,
              ruleId: true,
              sourceFile: true,
              sourceLine: true,
              attempts: {
                where: { workflow: { patrol: { userId } } },
                orderBy: { attemptNumber: "desc" },
                include: {
                  checks: { orderBy: { phase: "asc" } },
                  publication: {
                    select: {
                      state: true,
                      candidateSha: true,
                      decidedAt: true,
                      revokedAt: true,
                    },
                  },
                },
              },
              prs: {
                orderBy: { createdAt: "desc" },
                select: { id: true, title: true, status: true, url: true },
              },
            },
          },
        },
      },
    },
  });
  if (!item) return null;
  const {
    patrol: { repository, events, incidents, executions, ...patrol },
    ...report
  } = item;
  return {
    report,
    patrol,
    repository: repository.fullName,
    events,
    incidents: incidents.map((i) => ({
      ...i,
      attempts: i.attempts.filter((a) =>
        executions.some(
          (e) => e.id === a.workflowExecutionId && e.incidentId === i.id,
        ),
      ),
    })),
    executions,
  };
}
type Briefing = NonNullable<Awaited<ReturnType<typeof briefing>>>;
// Indent untrusted prose as literal Markdown blocks, including every newline.
function literal(value: string) {
  return (
    "\n" +
    value
      .split(/\r\n?|\n/)
      .map((line) => `    ${line}`)
      .join("\n") +
    "\n"
  );
}
export function markdown(data: Briefing) {
  const { report, events, incidents, repository, patrol, executions } = data;
  const lines = [
    literal(report.content),
    "",
    "## Nightfall",
    repository,
    patrol.status,
    patrol.startedAt?.toISOString() ?? "Start unavailable",
    patrol.completedAt?.toISOString() ?? "End unavailable",
  ];
  for (const i of incidents) {
    lines.push(
      "",
      "## Incident",
      literal(i.title),
      i.severity,
      i.status,
      literal(i.description),
      literal(i.rootCause ?? "Root cause unavailable"),
    );
    for (const a of i.attempts) {
      lines.push(
        "",
        `### Attempt ${a.attemptNumber}`,
        literal(a.patchSummary ?? "Summary unavailable"),
        a.commitSha ?? "Revision unavailable",
        literal(a.changedFiles.join(", ")),
        `Sonar gate ${a.qualityGateStatus ?? "unverified"}`,
      );
      for (const c of a.checks)
        lines.push(
          `- ${c.phase} ${c.revision} · tests ${c.passed}/${c.total} (${c.testsOk ? "pass" : "fail"}) · build ${c.buildOk ? "pass" : "fail"} · lint ${c.lintOk ? "pass" : "fail"}`,
        );
    }
    for (const pr of i.prs) lines.push(literal(`PR ${pr.status} ${pr.url}`));
  }
  lines.push("", "## Checkpoints");
  for (const run of executions)
    for (const c of run.checkpoints)
      lines.push(
        `- ${c.createdAt.toISOString()} ${c.agentName} ${c.status} · ${c.step}`,
      );
  lines.push("", "## Timeline");
  for (const e of events)
    lines.push(
      literal(
        `${e.createdAt.toISOString()} ${e.agentName} · ${e.eventType} · ${e.message}`,
      ),
    );
  return lines.join("\n");
}
