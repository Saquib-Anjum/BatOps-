import { expect, it, vi } from "vitest";
import { apiOrigin } from "./api-origin";
import { apiError } from "./src/lib/api-error";

const backend = "https://3.107.33.25";
it.each(["", "/", "///", "/api", "/api//"])(
  "normalizes backend suffix %s",
  (suffix) => {
    expect(apiOrigin(backend + suffix, true)).toBe(backend);
  },
);
it.each([
  undefined,
  "",
  "/api",
  "https://batops.amplify.app",
  "https://localhost:5000",
  "https://127.1",
  "http://example.org",
  "https://user@example.org",
  `${backend}/api/api`,
  `${backend}?foo`,
  `${backend}#test`,
])("rejects invalid production origin %s", (value) => {
  expect(() => apiOrigin(value, true)).toThrow("VITE_API_URL");
});
it("defaults only in development", () => {
  expect(apiOrigin(undefined, false)).toBe("http://localhost:5000");
});
it("identifies SPA fallback separately from HTTP and transport errors", () => {
  expect(
    apiError({
      status: "PARSING_ERROR",
      originalStatus: 200,
      data: "<!doctype html>",
    }),
  ).toContain("HTML");
  expect(apiError({ status: "FETCH_ERROR" })).toContain("Network");
  expect(apiError({ status: 401 })).toContain("Sign in");
  expect(apiError({ status: 503 })).toContain("server error");
});

it("sends credentialed dashboard and Better Auth requests to the configured API", async () => {
  vi.stubEnv("VITE_API_URL", backend);
  const requests: Request[] = [];
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(new Request(input, init));
      return Response.json({});
    },
  );
  try {
    const { store } = await import("./src/store/store");
    const { service } = await import("./src/store/baseApi");
    const { auth } = await import("./src/lib/auth-client");
    await store
      .dispatch(
        service.endpoints.overview.initiate(undefined, { subscribe: false }),
      )
      .unwrap();
    await auth.getSession();
    expect(requests.map((r) => [r.url, r.credentials])).toEqual([
      [`${backend}/api/dashboard/overview`, "include"],
      [`${backend}/api/auth/get-session`, "include"],
    ]);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
