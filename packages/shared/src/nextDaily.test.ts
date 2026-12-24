import { expect, it } from "vitest";
import { nextDaily } from "./nextDaily.js";

it.each([
  ["UTC", "2025-01-15T09:00:00Z", 540, "2025-01-16T09:00:00Z"],
  ["America/New_York", "2025-03-09T05:00:00Z", 150, "2025-03-10T06:30:00Z"],
  ["America/New_York", "2025-11-02T04:00:00Z", 90, "2025-11-02T05:30:00Z"],
  ["America/New_York", "2025-11-02T06:15:00Z", 90, "2025-11-03T06:30:00Z"],
  ["Australia/Lord_Howe", "2025-10-04T14:00:00Z", 135, "2025-10-05T15:15:00Z"],
  ["Asia/Kolkata", "2026-01-01T12:00:00Z", 0, "2026-01-01T18:30:00Z"],
] as const)(
  "calculates the next wall time in %s after %s",
  (zone, after, minute, expected) => {
    expect(nextDaily(new Date(after), zone, minute)).toEqual(
      new Date(expected),
    );
  },
);
it("rejects invalid schedule input", () => {
  for (const minute of [-1, 1440, 1.5, NaN])
    expect(() => nextDaily(new Date(), "UTC", minute)).toThrow();
  expect(() => nextDaily(new Date(), "Invalid/Zone", 0)).toThrow();
});
