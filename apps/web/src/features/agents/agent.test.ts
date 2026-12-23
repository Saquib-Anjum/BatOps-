import { expect, it } from "vitest";
import { workerStatus } from "./agent.api";

it("requires an active review heartbeat before reporting a working agent", () => {
  const now = Date.now();
  const active = {
    id: "1",
    heartbeatAt: new Date(now).toISOString(),
    leaseUntil: new Date(now + 30000).toISOString(),
    leaseOwner: "review-1",
    status: "GENERATING_FIX",
  };
  expect(workerStatus(active, "DarkKnight", now)).toBe("Online · working");
  expect(workerStatus(active, "BatSignal", now)).toBe("Online · waiting");
  expect(workerStatus(active, "DarkKnight", now + 31000)).toBe(
    "Heartbeat expired",
  );
  expect(
    workerStatus({ ...active, leaseOwner: "fixture-2" }, "DarkKnight", now),
  ).toBe("Fixture");
  expect(
    workerStatus({ ...active, leaseOwner: "ci-3" }, "DarkKnight", now),
  ).toBe("Online · working");
  expect(workerStatus(null, "BatSignal", now)).toBe("No heartbeat");
});
