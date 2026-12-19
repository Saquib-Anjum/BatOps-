import { randomBytes } from "node:crypto";
import { memoryAdapter } from "@better-auth/memory-adapter";
import request from "supertest";
import { expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAuth } from "../src/auth.js";
import { parseEnv } from "../src/env.js";

const config = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://localhost/unused",
  FRONTEND_URL: "http://localhost:5173",
  BETTER_AUTH_URL: "http://localhost:5000",
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
};
const env = parseEnv(config);
function fixture() {
  const auth = createAuth(
    env,
    memoryAdapter({ user: [], session: [], account: [], verification: [] }),
  );
  return createApp(env, auth, async () => {
    throw Error("private detail");
  });
}
it("trusts only the local production reverse proxy", () => {
  const production = parseEnv({
    ...config,
    NODE_ENV: "production",
    FRONTEND_URL: "https://192.0.2.1",
    BETTER_AUTH_URL: "https://192.0.2.1",
  });
  const app = createApp(
    production,
    createAuth(production, memoryAdapter({})),
    async () => {},
  );
  const trust = app.get("trust proxy fn");
  expect(trust("127.0.0.1")).toBe(true);
  expect(trust("203.0.113.7")).toBe(false);
  expect(fixture().get("trust proxy")).toBe(false);
});
it("rejects partial OAuth configuration and insecure production", () => {
  expect(() => parseEnv({ ...config, GITHUB_CLIENT_ID: "test" })).toThrow();
  expect(() => parseEnv({ ...config, NODE_ENV: "production" })).toThrow();
});
it("separates liveness and readiness without leaking errors", async () => {
  const api = request(fixture());
  await api.get("/api/health").expect(200);
  const response = await api.get("/api/ready").expect(503);
  expect(response.text).not.toContain("private detail");
  await api.get("/api/providers").expect(200, { github: false });
});
it("enforces browser origin, password length and session ownership", async () => {
  const app = fixture();
  const browser = request.agent(app);
  const dashboard = "/api/dashboard/overview";
  const credentials = {
    email: "night@example.com",
    password: randomBytes(18).toString("hex"),
  };
  const profile = { name: "Night", ...credentials };
  const post = (path: string, origin = env.FRONTEND_URL) =>
    browser.post(`/api/auth/${path}`).set("Origin", origin);
  await browser.get(dashboard).expect(401);
  await post("sign-up/email", "https://untrusted.example")
    .send(profile)
    .expect(403);
  await post("sign-up/email")
    .send({ ...profile, password: "abc" })
    .expect(400);
  const signup = await post("sign-up/email").send(profile).expect(200);
  const cookies = Array.isArray(signup.headers["set-cookie"])
    ? signup.headers["set-cookie"]
    : [signup.headers["set-cookie"]];
  expect(cookies.join("")).toMatch(/HttpOnly/i);
  expect(signup.headers["access-control-allow-credentials"]).toBe("true");
  expect(signup.headers["access-control-allow-origin"]).toBe(env.FRONTEND_URL);
  const cookie = cookies[0].split(";")[0];
  const session = await browser.get("/api/auth/get-session").expect(200);
  const overview = await browser.get(`${dashboard}?userId=other`).expect(200);
  expect(overview.body).toEqual({
    user: {
      id: session.body.user.id,
      name: profile.name,
      email: profile.email,
    },
  });
  await request(app).get(dashboard).expect(401);
  await post("sign-out").send({}).expect(200);
  await request(app).get(dashboard).set("Cookie", cookie).expect(401);
  await post("sign-in/email")
    .send({ ...credentials, password: "wrong-password" })
    .expect(401);
  await post("sign-in/email").send(credentials).expect(200);
  await browser.get(dashboard).expect(200);
}, 15000);
