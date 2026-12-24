import { expect, it } from "vitest";
import { unwrapAnswer, validateModule } from "./execution.js";

const header = "export function isHealthy(status: number): boolean { return ";

it("keeps raw and fenced model answers without scanning whitespace for fences", () => {
  const gap = " ".repeat(100_000);
  for (const tag of ["ts", "typescript", ""]) {
    expect(unwrapAnswer(`\`\`\`${tag}\ncode${gap}\`\`\``, "typescript")).toBe(
      "code",
    );
  }
  expect(unwrapAnswer("```json\n[]\n```", "json")).toBe("[]");
  const raw = `[${gap}]`;
  expect(unwrapAnswer(raw, "json")).toBe(raw);
});

it("rejects automatic semicolon insertion after return but permits wrapped comparisons", () => {
  for (const line of ["\n", "\r", "\r\n", "\u2028", "\u2029"]) {
    expect(() => validateModule(`${header}${line}status === 200; }`)).toThrow(
      "Unsupported health module",
    );
  }
  const wrapped = `${header}\t(status >= 200 &&\n status < 300); }`;
  expect(validateModule(wrapped)).toBe(wrapped);
});

it("bounds the expression independently of the signature and closing brace", () => {
  for (const end of ["; }", "\n}"]) {
    const source = `${header}status >= 200 && status < 300${end}`;
    expect(validateModule(source)).toBe(source);
  }
  for (const body of [
    " ".repeat(300),
    "1".repeat(201),
    "status; return true",
    "status /* extra */",
    `status${" ".repeat(300)}x`,
  ]) {
    expect(() => validateModule(`${header}${body}}`)).toThrow(
      "Unsupported health module",
    );
  }
});
