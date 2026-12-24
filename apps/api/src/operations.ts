import { type Response, Router } from "express";
import { z } from "zod";
import {
  Severity,
  State,
} from "../../../packages/database/src/generated/enums.js";
import type { database } from "../../../packages/database/src/index.js";
import { briefing, markdown } from "./briefing.js";
import { publicCI } from "./public-ci.js";
import { publicationRoutes, revokeDrafts } from "./publication.js";
import { scheduleRoutes } from "./schedules.js";

type DB = ReturnType<typeof database>;
const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9._-]{0,99}$/i)
  .toLowerCase();
const repo = z.strictObject({
  owner: slug,
  name: slug,
  defaultBranch: z
    .string()
    .regex(/^[\w][\w./-]{0,120}$/)
    .refine((v) => !v.includes(".."))
    .optional(),
  healthCheckUrl: z
    .url({ protocol: /^https$/ })
    .refine((v) => {
      const u = new URL(v);
      return !u.username && !u.password && !u.search && !u.hash && !u.port;
    })
    .nullable()
    .optional(),
  testCommand: z.literal("pnpm test").optional(),
  buildCommand: z.literal("pnpm build").optional(),
  sonarProjectKey: z
    .string()
    .regex(/^[\w.:-]{1,200}$/)
    .nullable()
    .optional(),
});
const duration = z.int().min(1).max(1440);
const patrol = z.strictObject({
  repositoryId: z.uuid(),
  scheduledAt: z.iso
    .datetime({ offset: true })
    .transform((v) => new Date(v))
    .refine((d) => d.getTime() > Date.now())
    .optional(),
  durationMinutes: duration.optional(),
  monitoringInterval: z.int().min(10).max(3600).default(60),
  maxRepairAttempts: z.int().min(1).max(3).default(3),
});
const preferences = z.strictObject({
  timezone: z
    .string()
    .max(64)
    .refine((v) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    })
    .optional(),
  defaultPatrolDuration: duration.optional(),
  notificationPreferences: z
    .record(z.string().regex(/^[a-zA-Z]{1,32}$/), z.boolean())
    .optional(),
});
const cursor = z.coerce.number().int().min(0).max(2147483647);
const query = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: cursor.default(0),
  repositoryId: z.uuid().optional(),
  patrolId: z.uuid().optional(),
  status: z.enum(State).optional(),
  severity: z.enum(Severity).optional(),
  after: cursor.default(0),
  agentName: z.string().max(80).optional(),
});
const missing = (res: Response) =>
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: "Resource not found." } });
const conflict = (res: Response) =>
  res.status(409).json({
    error: {
      code: "CONFLICT",
      message: "Invalid transition or conflicting resource.",
    },
  });
const unsupported = (res: Response) =>
  res.status(501).json({
    error: {
      code: "UNSUPPORTED",
      message: "Requires a connected provider or worker.",
    },
  });
const event = (patrolId: string, eventType: string) => ({
  patrolId,
  eventType,
  agentName: "API",
  message: `Patrol ${eventType.toLowerCase()}`,
});
export function operations(db: DB) {
  const r = Router();
  r.use((req, res, next) => {
    const { limit, offset, ...filters } = query.parse(req.query);
    res.locals.page = { take: limit, skip: offset };
    res.locals.filters = filters;
    next();
  });
  const user = (res: Response): string => res.locals.userId;
  const page = (res: Response): { take: number; skip: number } =>
    res.locals.page;
  const filters = (res: Response): z.output<typeof query> => res.locals.filters;
  const scope = (res: Response) => ({
    userId: user(res),
    repositoryId: filters(res).repositoryId,
    id: filters(res).patrolId,
  });
  publicationRoutes(r, db);
  scheduleRoutes(r, db);
  r.get("/repositories/:id/ci", async (req, res) => {
    const repository = await db.repository.findFirst({
      where: { id: req.params.id, userId: user(res) },
      select: { fullName: true, defaultBranch: true },
    });
    if (!repository) return missing(res);
    try {
      return res.json(
        await publicCI(repository.fullName, repository.defaultBranch),
      );
    } catch {
      return res.status(502).json({
        error: {
          code: "UNAVAILABLE",
          message: "Public GitHub Actions data unavailable.",
        },
      });
    }
  });
  r.get("/repositories", async (_, res) =>
    res.json({
      items: await db.repository.findMany({
        where: { userId: user(res) },
        orderBy: { createdAt: "desc" },
        ...page(res),
      }),
    }),
  );
  r.post("/repositories", async (req, res) => {
    const data = repo.parse(req.body);
    res.status(201).json(
      await db.repository.create({
        data: {
          ...data,
          userId: user(res),
          fullName: `${data.owner}/${data.name}`,
        },
      }),
    );
  });
  r.get("/repositories/:id", async (req, res) => {
    const item = await db.repository.findFirst({
      where: { id: z.uuid().parse(req.params.id), userId: user(res) },
    });
    return item ? res.json(item) : missing(res);
  });
  r.patch("/repositories/:id", async (req, res) => {
    const data = repo
      .omit({ owner: true, name: true })
      .partial()
      .parse(req.body);
    const id = z.uuid().parse(req.params.id),
      userId = user(res);
    const item = await db.$transaction(async (tx) => {
      const [row] = await tx.repository.updateManyAndReturn({
        where: { id, userId },
        data: { ...data, policyVersion: { increment: 1 } },
      });
      if (row) await revokeDrafts(tx, id, userId);
      return row;
    });
    return item ? res.json(item) : missing(res);
  });
  r.delete("/repositories/:id", async (req, res) => {
    const result = await db.repository.deleteMany({
      where: { id: z.uuid().parse(req.params.id), userId: user(res) },
    });
    return result.count ? res.sendStatus(204) : missing(res);
  });
  r.get("/patrols", async (_, res) =>
    res.json({
      items: await db.patrol.findMany({
        where: { ...scope(res), status: filters(res).status },
        orderBy: { createdAt: "desc" },
        ...page(res),
      }),
    }),
  );
  r.post("/patrols", async (req, res) => {
    const data = patrol.parse(req.body),
      userId = user(res);
    const item = await db.$transaction(async (tx) => {
      const repository = await tx.repository.findFirst({
        where: { id: data.repositoryId, userId },
      });
      if (!repository) return null;
      const settings = await tx.userSettings.findUnique({ where: { userId } });
      const created = await tx.patrol.create({
        data: {
          ...data,
          maxRepairAttempts: Math.min(
            data.maxRepairAttempts,
            repository.attemptLimit,
          ),
          userId,
          durationMinutes:
            data.durationMinutes ?? settings?.defaultPatrolDuration ?? 360,
          status: data.scheduledAt ? "QUEUED" : "DRAFT",
        },
      });
      await tx.activityEvent.create({
        data: event(created.id, created.status),
      });
      return created;
    });
    return item ? res.status(201).json(item) : missing(res);
  });
  r.get("/patrols/:id", async (req, res) => {
    const item = await db.patrol.findFirst({
      where: { id: z.uuid().parse(req.params.id), userId: user(res) },
    });
    return item ? res.json(item) : missing(res);
  });
  r.post("/patrols/:id/:action", async (req, res) => {
    const where = { id: z.uuid().parse(req.params.id), userId: user(res) };
    const action = z
      .enum(["start", "cancel", "pause", "resume"])
      .parse(req.params.action);
    if (!(await db.patrol.findFirst({ where }))) return missing(res);
    if (action === "pause" || action === "resume") return unsupported(res);
    const start = action === "start";
    const item = await db.$transaction(async (tx) => {
      const [row] = await tx.patrol.updateManyAndReturn({
        where: {
          ...where,
          status: start ? "DRAFT" : { in: ["DRAFT", "QUEUED"] },
        },
        data: start
          ? { status: "QUEUED", scheduledAt: new Date() }
          : { status: "CANCELLED", completedAt: new Date() },
      });
      if (row)
        await tx.activityEvent.create({ data: event(row.id, row.status) });
      return row;
    });
    return item ? res.json(item) : conflict(res);
  });
  r.get("/incidents", async (_, res) =>
    res.json({
      items: await db.incident.findMany({
        omit: { repairPlan: true },
        where: {
          patrol: scope(res),
          severity: filters(res).severity,
          status: filters(res).status,
        },
        orderBy: { detectedAt: "desc" },
        ...page(res),
      }),
    }),
  );
  r.get("/incidents/:id", async (req, res) => {
    const item = await db.$transaction((tx) =>
      tx.incident.findFirst({
        where: { id: req.params.id, patrol: { userId: user(res) } },
        include: {
          repository: { select: { fullName: true } },
          executions: { orderBy: { createdAt: "desc" } },
          attempts: {
            where: {
              workflow: {
                patrol: { userId: user(res) },
                incidentId: req.params.id,
              },
            },
            include: {
              checks: { orderBy: { phase: "asc" } },
              publication: { include: { operations: true } },
            },
            orderBy: { attemptNumber: "desc" },
          },
          prs: { orderBy: { createdAt: "desc" } },
        },
      }),
    );
    return item ? res.json(item) : missing(res);
  });
  r.post("/incidents/:id/retry", async (req, res) =>
    (await db.incident.findFirst({
      where: { id: req.params.id, patrol: { userId: user(res) } },
    }))
      ? unsupported(res)
      : missing(res),
  );
  r.get("/executions", async (_, res) =>
    res.json({
      items: await db.workflowExecution.findMany({
        where: { patrol: scope(res), status: filters(res).status },
        orderBy: { createdAt: "desc" },
        ...page(res),
      }),
    }),
  );
  r.get("/executions/:id", async (req, res) => {
    const item = await db.workflowExecution.findFirst({
      include: { checkpoints: { orderBy: { createdAt: "asc" } } },
      where: { id: req.params.id, patrol: { userId: user(res) } },
    });
    return item ? res.json(item) : missing(res);
  });
  r.get("/executions/:id/steps", async (req, res) => {
    const where = { id: req.params.id, patrol: { userId: user(res) } };
    if (!(await db.workflowExecution.findFirst({ where }))) return missing(res);
    res.json({
      items: await db.agentExecution.findMany({
        where: { workflow: where },
        orderBy: { startedAt: "asc" },
        ...page(res),
      }),
    });
  });
  const events = (res: Response, after: number) =>
    db.activityEvent.findMany({
      where: {
        patrol: scope(res),
        severity: filters(res).severity,
        agentName: filters(res).agentName,
        sequence: { gt: after },
      },
      orderBy: { sequence: "asc" },
      ...page(res),
      skip: after ? 0 : page(res).skip,
      omit: { metadata: true },
    });
  r.get("/activity", async (_, res) =>
    res.json({ items: await events(res, filters(res).after) }),
  );
  r.get("/activity/stream", async (req, res) => {
    let after = cursor.parse(req.get("Last-Event-ID") ?? filters(res).after);
    res
      .set({ "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" })
      .flushHeaders();
    let timer: ReturnType<typeof setTimeout>;
    res.on("close", () => clearTimeout(timer));
    async function poll() {
      try {
        if (res.destroyed || !(await res.locals.valid())) return res.end();
        const rows = await events(res, after);
        for (const row of rows) {
          after = row.sequence;
          if (!res.write(`id: ${after}\ndata: ${JSON.stringify(row)}\n\n`))
            return res.end();
        }
        if (!rows.length) res.write(": heartbeat\n\n");
        if (!res.destroyed) timer = setTimeout(poll, 3000);
      } catch {
        res.end();
      }
    }
    await poll();
  });
  const pr = {
    attempt: {
      select: {
        changedFiles: true,
        testStatus: true,
        qualityGateStatus: true,
        commitSha: true,
      },
    },
  };
  r.get("/pull-requests", async (_, res) =>
    res.json({
      items: await db.pullRequest.findMany({
        where: {
          repository: { userId: user(res) },
          repositoryId: filters(res).repositoryId,
        },
        include: pr,
        orderBy: { createdAt: "desc" },
        ...page(res),
      }),
    }),
  );
  r.get("/pull-requests/:id", async (req, res) => {
    const item = await db.pullRequest.findFirst({
      where: { id: req.params.id, repository: { userId: user(res) } },
      include: pr,
    });
    return item ? res.json(item) : missing(res);
  });
  r.get(["/quality/reports", "/quality/repositories/:id"], async (req, res) => {
    const id =
      z.uuid().optional().parse(req.params.id) ?? filters(res).repositoryId;
    if (
      id &&
      !(await db.repository.findFirst({ where: { id, userId: user(res) } }))
    )
      return missing(res);
    res.json({
      items: await db.qualityReport.findMany({
        where: {
          repositoryId: id,
          repository: { userId: user(res) },
          workflow: { patrol: { userId: user(res) } },
        },
        orderBy: { createdAt: "desc" },
        ...page(res),
      }),
    });
  });
  r.get("/reports", async (_, res) =>
    res.json({
      items: await db.morningReport.findMany({
        where: { patrol: scope(res) },
        orderBy: { createdAt: "desc" },
        ...page(res),
      }),
    }),
  );
  r.get("/reports/:id/briefing", async (req, res) => {
    const format = z
      .enum(["json", "markdown"])
      .optional()
      .parse(req.query.format);
    const data = await briefing(db, z.uuid().parse(req.params.id), user(res));
    if (!data) return missing(res);
    if (format === "markdown")
      return res
        .attachment("gotham-chronicle.md")
        .type("text/markdown")
        .send(markdown(data));
    if (format === "json") res.attachment("gotham-chronicle.json");
    return res.json(data);
  });
  r.get(["/reports/:id", "/reports/:id/export"], async (req, res) => {
    const item = await db.morningReport.findFirst({
      where: { id: z.uuid().parse(req.params.id), userId: user(res) },
    });
    if (!item) return missing(res);
    return req.path.endsWith("/export")
      ? res
          .attachment("morning-report.md")
          .type("text/markdown")
          .send(item.content)
      : res.json(item);
  });
  r.get("/settings", async (_, res) =>
    res.json(
      (await db.userSettings.findUnique({ where: { userId: user(res) } })) ?? {
        timezone: "Asia/Kolkata",
        notificationPreferences: {},
        defaultPatrolDuration: 360,
      },
    ),
  );
  r.patch("/settings", async (req, res) => {
    const data = preferences.parse(req.body),
      userId = user(res);
    res.json(
      await db.userSettings.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      }),
    );
  });
  r.get("/integrations", async (_, res) =>
    res.json({
      items: await db.integration.findMany({
        where: { userId: user(res) },
        select: { provider: true, status: true },
      }),
    }),
  );
  r.get("/integrations/github/repositories", (_, res) => unsupported(res));
  r.post("/integrations/sonarqube", (_, res) => unsupported(res));
  r.delete("/integrations/:provider", async (req, res) => {
    const result = await db.integration.deleteMany({
      where: { userId: user(res), provider: req.params.provider },
    });
    return result.count ? res.sendStatus(204) : missing(res);
  });
  return r;
}
