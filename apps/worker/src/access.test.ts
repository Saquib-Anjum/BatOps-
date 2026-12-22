import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { loadWorkerToken, required } from "./access.js";

it("uses the worker token over stale shell credentials and preserves other settings", async () => {
  const dir = await mkdtemp(join(tmpdir(), "batops-settings-"));
  try {
    vi.stubEnv("SONAR_TOKEN", "old");
    vi.stubEnv("BATOPS_MODE", "fixture");
    await loadWorkerToken(dir);
    expect(required("SONAR_TOKEN")).toBe("old");
    await writeFile(
      join(dir, ".env"),
      "SONAR_TOKEN='updated'\nBATOPS_MODE=review\n",
    );
    await loadWorkerToken(dir);
    expect(required("SONAR_TOKEN")).toBe("updated");
    expect(required("BATOPS_MODE")).toBe("fixture");
  } finally {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  }
});
