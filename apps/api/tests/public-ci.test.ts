import { expect, it } from "vitest";
import { publicCI } from "../src/public-ci.js";

it("links only the saved repository and preserves a failed run when annotations are unavailable", async () => {
  const responses = [
    {
      workflow_runs: [
        {
          id: 42,
          name: "CI",
          head_sha: "a".repeat(40),
          status: "completed",
          conclusion: "failure",
          updated_at: "2026-01-01",
          html_url: "https://example.org/",
        },
      ],
    },
    {
      jobs: [
        {
          id: 7,
          name: "verify",
          conclusion: "failure",
          steps: [{ name: "test", conclusion: "failure" }],
        },
      ],
    },
  ];
  const run = await publicCI("test/project", "main", async (url, opts) => {
    expect(String(url)).toMatch(
      /^https:\/\/api.github.com\/repos\/test\/project\//,
    );
    expect(opts?.credentials).toBe("omit");
    return responses.length
      ? Response.json(responses.shift())
      : new Response(null, { status: 403 });
  });
  expect(run).toMatchObject({
    status: "failure",
    url: "https://github.com/test/project/actions/runs/42",
    steps: ["verify / test"],
    incomplete: true,
  });
});
