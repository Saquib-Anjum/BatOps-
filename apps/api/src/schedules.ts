import type { Response, Router } from "express";
import { z } from "zod";
import type { database } from "../../../packages/database/src/index.js";
import { nextDaily } from "../../../packages/shared/src/nextDaily.js";

const schema = z
  .strictObject({
    repositoryId: z.uuid(),
    timezone: z
      .string()
      .min(1)
      .max(64)
      .refine((zone) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: zone });
          return true;
        } catch {
          return false;
        }
      }),
    minuteOfDay: z.int().min(0).max(1439).optional(),
    intervalMinutes: z.int().min(1).max(1440).optional(),
    startsAt: z.iso.datetime({ offset: true }).optional(),
    endsAt: z.iso.datetime({ offset: true }),
    maxChecks: z.int().min(1).max(1440),
    maxRepairs: z.int().min(1).max(3),
  })
  .refine(
    (v) => (v.minuteOfDay === undefined) !== (v.intervalMinutes === undefined),
  );

const missing = (res: Response) =>
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Schedule or repository unavailable.",
    },
  });
export function scheduleRoutes(r: Router, db: ReturnType<typeof database>) {
  r.post("/schedules", async (req, res) => {
    const body = schema.parse(req.body),
      userId: string = res.locals.userId;
    const now = new Date(),
      start = body.startsAt ? new Date(body.startsAt) : now,
      endsAt = new Date(body.endsAt);
    const nextAt =
      body.minuteOfDay === undefined
        ? start
        : nextDaily(new Date(+start - 1), body.timezone, body.minuteOfDay);
    if (start < now || nextAt >= endsAt || +endsAt - +now > 31 * 86400000)
      return res.status(400).json({
        error: {
          code: "INVALID",
          message:
            "Choose a future window within 31 days containing at least one check.",
        },
      });
    const result = await db.$transaction(async (tx) => {
      const repo = await tx.repository.findFirst({
        where: { id: body.repositoryId, userId },
      });
      if (!repo) return null;
      if (
        !repo.allowedCategories.includes("CI") ||
        repo.maxCostCents !== null ||
        body.maxRepairs > repo.attemptLimit
      )
        return false;
      await tx.patrolSchedule.updateMany({
        where: {
          repositoryId: repo.id,
          userId,
          stoppedAt: null,
          endsAt: { lte: now },
        },
        data: { stoppedAt: now },
      });
      return tx.patrolSchedule.create({
        data: {
          repositoryId: repo.id,
          userId,
          policyVersion: repo.policyVersion,
          timezone: body.timezone,
          minuteOfDay: body.minuteOfDay ?? null,
          intervalMinutes: body.intervalMinutes ?? null,
          nextAt,
          endsAt,
          remainingChecks: body.maxChecks,
          remainingRepairs: body.maxRepairs,
        },
      });
    });
    if (result === null) return missing(res);
    if (!result)
      return res.status(409).json({
        error: {
          code: "CONFLICT",
          message: "Current policy does not permit this CI schedule.",
        },
      });
    return res.status(201).json(result);
  });
  r.get("/schedules", async (_, res) =>
    res.json({
      items: await db.patrolSchedule.findMany({
        where: {
          userId: res.locals.userId,
          repositoryId: res.locals.filters.repositoryId,
        },
        orderBy: [{ nextAt: "desc" }, { id: "asc" }],
        ...res.locals.page,
      }),
    }),
  );
  r.get("/schedules/:id/export", async (req, res) => {
    const schedule = await db.patrolSchedule.findFirst({
      where: { id: z.uuid().parse(req.params.id), userId: res.locals.userId },
      select: { observations: { orderBy: { slot: "asc" } } },
    });
    if (!schedule) return missing(res);
    return res
      .attachment("ci-observations.jsonl")
      .type("application/x-ndjson")
      .send(
        schedule.observations.map((row) => `${JSON.stringify(row)}\n`).join(""),
      );
  });
  r.get("/schedules/:id", async (req, res) => {
    const schedule = await db.patrolSchedule.findFirst({
      where: { id: z.uuid().parse(req.params.id), userId: res.locals.userId },
      include: {
        observations: { orderBy: { slot: "asc" }, ...res.locals.page },
      },
    });
    return schedule ? res.json(schedule) : missing(res);
  });
  r.post("/schedules/:id/cancel", async (req, res) => {
    const id = z.uuid().parse(req.params.id),
      userId: string = res.locals.userId;
    const stopped = await db.$transaction(async (tx) => {
      const now = new Date();
      const changed = await tx.patrolSchedule.updateMany({
        where: { id, userId, stoppedAt: null },
        data: { stoppedAt: now },
      });
      if (
        !changed.count &&
        !(await tx.patrolSchedule.findFirst({ where: { id, userId } }))
      )
        return null;
      const cancelled = await tx.patrol.updateManyAndReturn({
        where: { userId, scheduleId: id, status: "QUEUED" },
        data: { status: "CANCELLED", completedAt: now },
      });
      for (const row of cancelled)
        await tx.activityEvent.create({
          data: {
            patrolId: row.id,
            agentName: "API",
            eventType: "CANCELLED",
            message: "Schedule cancelled",
          },
        });
      return tx.patrolSchedule.findUnique({ where: { id } });
    });
    return stopped ? res.json(stopped) : missing(res);
  });
}
