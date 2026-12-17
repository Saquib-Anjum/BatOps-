// CLI-only configuration. No live credentials or network connection required.

import { randomBytes } from "node:crypto";
import { database } from "@batops/database";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { createAuth } from "./src/auth.js";
import { parseEnv } from "./src/env.js";

const env = parseEnv({
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://localhost/unused",
  FRONTEND_URL: "http://localhost:5173",
  BETTER_AUTH_URL: "http://localhost:5000",
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
});
export const auth = createAuth(
  env,
  prismaAdapter(database(env.DATABASE_URL), { provider: "postgresql" }),
);
