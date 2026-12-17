import { z } from "zod";

const origin = z
  .url({ protocol: /^https?$/ })
  .refine((s) => new URL(s).origin === s);
const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    HOST: z.literal("127.0.0.1").default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    BETTER_AUTH_SECRET: z.string().trim().min(32),
    BETTER_AUTH_URL: origin,
    FRONTEND_URL: origin,
    GITHUB_CLIENT_ID: z.string().trim().optional(),
    GITHUB_CLIENT_SECRET: z.string().trim().optional(),
    LOG_LEVEL: z.enum(["info", "debug", "warn", "error"]).default("info"),
  })
  .refine(
    (e) => Boolean(e.GITHUB_CLIENT_ID) === Boolean(e.GITHUB_CLIENT_SECRET),
    { path: ["GITHUB_CLIENT_ID"] },
  )
  .refine(
    (e) =>
      e.NODE_ENV !== "production" ||
      [e.FRONTEND_URL, e.BETTER_AUTH_URL].every((url) =>
        url.startsWith("https://"),
      ),
    { path: ["production HTTPS"] },
  );
export type Env = z.infer<typeof schema>;
export function parseEnv(source: NodeJS.ProcessEnv) {
  const result = schema.safeParse(source);
  if (!result.success)
    throw new Error(
      "Invalid configuration for " +
        result.error.issues.map((i) => i.path.join(".")).join(", "),
    );
  return result.data;
}
