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
    // Better Auth attaches the raw OAuth state to parse errors.
    logger: {
      log(level, message) {
        if (message === "Failed to parse state") {
          console.error("Better Auth rejected OAuth state");
          return;
        }
        const write = level === "error" ? console.error : console.log;
        write("[Better Auth]", level, message);
      },
    },
    onAPIError: {
      errorURL: new URL(
        "/login",
        env.NODE_ENV === "production" ? env.BETTER_AUTH_URL : env.FRONTEND_URL,
      ).href,
    },
    advanced: {
      // GitHub returns via a top-level GET. Keep state and sessions host-only.
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
      useSecureCookies:
        env.NODE_ENV === "production" ||
        env.BETTER_AUTH_URL.startsWith("https:"),
    },
  });
}
