import { type BetterAuthOptions, betterAuth } from "better-auth";
import type { Env } from "./env.js";
export function createAuth(
  env: Env,
  database: NonNullable<BetterAuthOptions["database"]>,
) {
  return betterAuth({
    appName: "BatOps",
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database,
    trustedOrigins: [env.FRONTEND_URL, env.BETTER_AUTH_URL],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    socialProviders:
      env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
        ? {
            github: {
              clientId: env.GITHUB_CLIENT_ID,
              clientSecret: env.GITHUB_CLIENT_SECRET,
            },
          }
        : {},
    advanced: {
      defaultCookieAttributes:
        env.NODE_ENV === "production" &&
        env.FRONTEND_URL !== env.BETTER_AUTH_URL
          ? { sameSite: "none", secure: true, httpOnly: true }
          : {},
      useSecureCookies:
        env.NODE_ENV === "production" ||
        env.BETTER_AUTH_URL.startsWith("https:"),
    },
  });
}
