import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { ChronicleView, Evidence } from "./Chronicle";

it("orders fixture events and keeps missing evidence explicit", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <ChronicleView
        report={{
          id: "fixture",
          summary: "Fixture only",
          content: "<script>alert(1)</script>",
          incidentCount: 0,
          prCount: 0,
        }}
        patrol={{
          id: "p",
          startedAt: "2026-12-23T00:00:00Z",
          completedAt: "2026-12-23T01:02:03Z",
        }}
        incidents={[]}
        events={[
          { id: "2", createdAt: "2026-12-23T00:04:00Z", message: "Recovered" },
          {
            id: "1",
            createdAt: "2026-12-23T00:02:00Z",
            message: "Interrupted",
          },
        ]}
      />
    </MemoryRouter>,
  );
  expect(html).toContain("01:02:03");
  expect(html).toContain("Fixture only");
  expect(html).toContain("No incident evidence");
  expect(html).toContain("&lt;script&gt;");
  expect(html).toMatch(/Interrupted.*Recovered/s);
  expect(html).not.toContain("PASSED");
});
it("keeps a passing local test separate from the gate and rejects external PR URLs", () => {
  const html = renderToStaticMarkup(
    <Evidence
      incident={{
        id: "fixture",
        attempts: [
          {
            id: "a",
            attemptNumber: 1,
            checks: [
              {
                phase: "BASELINE",
                total: 2,
                passed: 1,
                testsOk: false,
                buildOk: true,
                lintOk: true,
              },
              {
                phase: "CANDIDATE",
                total: 2,
                passed: 2,
                testsOk: true,
                buildOk: true,
                lintOk: true,
              },
            ],
            testStatus: "PASSED",
            qualityGateStatus: "UNVERIFIED",
          },
        ],
        prs: [
          {
            id: "pr",
            url: "https://github.com.evil.org/demo/test/pull/1",
            title: "Untrusted",
          },
          {
            id: "good",
            url: "https://github.com/demo/test/pull/2",
            title: "Fixture PR",
          },
        ],
      }}
    />,
  );
  expect(html).toMatch(/Before.*Tests 1.2.*Failed.*After.*Tests 2.2.*Passed/s);
  expect(html).toContain("PASSED");
  expect(html).toContain("UNVERIFIED");
  expect(html).not.toContain("evil.org");
  expect(html).toContain('href="https://github.com/demo/test/pull/2"');
});
