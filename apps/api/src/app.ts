import type { ApiError, Overview } from "@batops/shared";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import type { database } from "../../../packages/database/src/index.js";
import type { createAuth } from "./auth.js";
import type { Env } from "./env.js";
import { operations } from "./operations.js";
import { idleWorker } from "./worker-status.js";

function failure(code: string, message: string): ApiError {
  return { error: { code, message } };
}
export function createApp(
  env: Env,
  auth: ReturnType<typeof createAuth>,
  ready: () => Promise<unknown>,
  db?: ReturnType<typeof database>,
) {
  const app = express();
  // Only the local Nginx proxy supplies a client address in production.
  if (env.NODE_ENV === "production") app.set("trust proxy", "loopback");
  app.disable("x-powered-by");
  const trustedOrigins = [env.FRONTEND_URL, env.BETTER_AUTH_URL];
  app.use(cors({ origin: trustedOrigins, credentials: true }));
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 120,
      message: failure("LIMIT", "Try again later."),
    }),
  );
  app.get("/api/ready", async (_req, res) => {
    try {
      await ready();
      res.json({ status: "ready" });
    } catch {
      res.status(503).json(failure("UNAVAILABLE", "Database unavailable."));
    }
  });
  app.get("/api/providers", (_req, res) => {
    res.json({
      github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    });
  });
  app.all(
    "/api/auth/*splat",
    rateLimit({
      windowMs: 60000,
      limit: 30,
      message: failure("LIMIT", "Try again later."),
    }),
    (req, res, next) => {
      const origin = req.get("origin");
      if (origin && !trustedOrigins.includes(origin)) {
        res.status(403).json(failure("FORBIDDEN", "Untrusted browser origin."));
        return;
      }
      next();
    },
    toNodeHandler(auth),
  );
  app.use(express.json({ limit: "32kb" }));
  async function readSession(req: express.Request, res: express.Response) {
    const { headers, response } = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    for (const cookie of headers.getSetCookie())
      res.append("Set-Cookie", cookie);
    return response;
  }
  app.get("/api/dashboard/overview", async (req, res) => {
    const session = await readSession(req, res);
    if (!session) {
      res.status(401).json(failure("UNAUTHORIZED", "Sign in to continue."));
      return;
    }
    const { id, name, email } = session.user;
    const overview: Overview = { user: { id, name, email } };
    if (!db) return res.json(overview);
    const [repositories, incidents, pullRequests, activePatrol, latestReport] =
      await db.$transaction([
        db.repository.count({ where: { userId: id } }),
        db.incident.count({
          where: { patrol: { userId: id }, resolvedAt: null },
        }),
        db.pullRequest.count({ where: { repository: { userId: id } } }),
        db.patrol.findFirst({
          where: { userId: id, startedAt: { not: null }, completedAt: null },
          orderBy: { startedAt: "desc" },
        }),
        db.morningReport.findFirst({
          where: { userId: id },
          orderBy: { createdAt: "desc" },
        }),
      ]);
    const idle = activePatrol ? null : await idleWorker(id);
    const worker =
      idle &&
      (await db.repository.findFirst({
        where: { userId: id, id: idle.id, fullName: idle.fullName },
        select: { id: true },
      }))
        ? idle
        : null;
    res.json({
      ...overview,
      worker,
      counts: { repositories, incidents, pullRequests },
      activePatrol,
      latestReport,
    });
  });
  if (db)
    app.use(
      "/api",
      async (req, res, next) => {
        const origin = req.get("origin");
        if (
          !["GET", "HEAD"].includes(req.method) &&
          origin &&
          !trustedOrigins.includes(origin)
        )
          return res
            .status(403)
            .json(failure("FORBIDDEN", "Untrusted browser origin."));
        const current = await readSession(req, res);
        if (!current)
          return res
            .status(401)
            .json(failure("UNAUTHORIZED", "Sign in to continue."));
        res.locals.userId = current.user.id;
        res.locals.valid = async () =>
          // An open event stream can check revocation but cannot send new cookies.
          (
            await auth.api.getSession({
              headers: fromNodeHeaders(req.headers),
              query: { disableRefresh: true },
            })
          )?.user.id === current.user.id;
        next();
      },
      operations(db),
    );
  app.use((_req, res) => {
    res.status(404).json(failure("NOT_FOUND", "Unknown route."));
  });
  const handle: express.ErrorRequestHandler = (_err, _req, res, _next) => {
    if (_err instanceof ZodError || _err.type === "entity.parse.failed")
      return res.status(400).json(failure("INVALID", "Invalid request."));
    if (_err.type === "entity.too.large")
      return res.status(413).json(failure("LIMIT", "Request too large."));
    if (["P2002", "P2003"].includes(_err.code))
      return res
        .status(409)
        .json(failure("CONFLICT", "Duplicate or referenced resource."));
    res.status(500).json(failure("INTERNAL", "Request failed."));
  };
  app.use(handle);
  return app;
}
