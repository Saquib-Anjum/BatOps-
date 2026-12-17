import { prismaAdapter } from "@better-auth/prisma-adapter";
import { pino } from "pino";
import { database } from "../../../packages/database/src/index.js";
import { createApp } from "./app.js";
import { createAuth } from "./auth.js";
import { parseEnv } from "./env.js";

const env = parseEnv(process.env);
const log = pino({ level: env.LOG_LEVEL });
const db = database(env.DATABASE_URL);
const auth = createAuth(env, prismaAdapter(db, { provider: "postgresql" }));
const app = createApp(env, auth, () => db.$queryRaw`SELECT 1`, db);
const server = app.listen(env.PORT, env.HOST, () =>
  log.info({ port: env.PORT }, "BatOps API listening"),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => server.close(() => void db.$disconnect()));
