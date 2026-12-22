import { expect, it } from "vitest";
import { parseRepository } from "./parseRepository";

it.each([
  "acme/app",
  "https://github.com/acme/app/",
  "https://github.com/acme/app.git",
])("parses %s", (value) => {
  expect(parseRepository(value)).toEqual({ owner: "acme", name: "app" });
});
it.each([
  "https://github.com/acme/app/issues",
  "https://user:pass@github.com/acme/app",
  "https://other.com/acme/app",
  "../app",
  "owner/repo?token=example",
  "owner/",
])("rejects unsupported inputs %s", (value) => {
  expect(parseRepository(value)).toBeNull();
});
