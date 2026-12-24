import { expect, it } from "vitest";
import { editsFor, readRun } from "./ci-review.js";

it("applies unique application edits without allowing the model to edit tests or commands", () => {
  const files = new Map([
    ["src/task.ts", "return 0;"],
    ["tests/task.test.ts", "return 0;"],
    ["package.json", '{"scripts":{"lint":"eslint src tests"}}'],
  ]);
  const edit = (path: string, before = "0") =>
    editsFor(files, JSON.stringify([{ path, before, after: "1" }]));
  expect(edit("src/task.ts").get("src/task.ts")).toBe("return 1;");
  for (const path of [
    "tests/task.test.ts",
    "package.json",
    "src/../tests/task.test.ts",
    "src/new.ts",
  ])
    expect(() => edit(path)).toThrow();
  expect(() => edit("src/task.ts", "not found")).toThrow();
});
it("parses fenced edits but rejects trailing text after a long gap", () => {
  const path = "src/task.ts";
  const files = new Map([
    [path, "return 0;"],
    ["package.json", "{}"],
  ]);
  const json = JSON.stringify([{ path, before: "0", after: "1" }]);
  const padded = json + " ".repeat(100_000);
  const fenced = ["```json", padded, "```"].join("\n");
  expect(editsFor(files, fenced).get(path)).toBe("return 1;");
  expect(() => editsFor(files, `${padded}extra`)).toThrow(SyntaxError);
});

it("rejects a different branch head before starting a repair", async () => {
  const ci = {
    dependencies: "/approved/node_modules",
    base: "a".repeat(40),
    branch: "main",
  };
  const config = {
    userId: "one",
    project: "",
    repository: { id: 1, fullName: "org/demo" },
    ci,
  };
  const get = async (url: RequestInfo | URL) =>
    Response.json(
      String(url).includes("/branches/")
        ? { commit: { sha: "b".repeat(40) } }
        : {
            full_name: "org/demo",
            id: 1,
            private: false,
            default_branch: "main",
            size: 30,
          },
    );
  await expect(
    readRun(config, new AbortController().signal, get),
  ).rejects.toThrow("Unapproved");
});
it("requires an explicit exact Tirion proposal for the lint alias and rejects suppressions", () => {
  const before = '"lint":"eslint src tests"';
  const path = "package.json";
  const files = new Map([
    [path, `{"scripts":{${before}}}`],
    ["src/task.ts", "return 0;"],
    ["src/task.test.ts", "return 0;"],
  ]);
  const apply = (path: string, before: string, after: string) =>
    editsFor(files, JSON.stringify([{ path, before, after }]));
  expect(apply("src/task.ts", "0", "1").has(path)).toBe(false);
  expect(
    apply(path, before, `${before},"lint:ci":"eslint src tests"`).has(path),
  ).toBe(true);
  expect(() => apply(path, before, `${before},"lint:ci":"true"`)).toThrow();
  expect(() => apply("src/task.ts", "0", "1 // @ts-ignore")).toThrow();
  expect(() => apply("src/task.test.ts", "0", "1")).toThrow();
});
