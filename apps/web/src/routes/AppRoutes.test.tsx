import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { AppRoutes, accountTarget } from "./AppRoutes";

const session = vi.hoisted(() =>
  vi.fn(
    (): {
      data?: boolean;
      isFetching?: boolean;
      error?: { status: number };
    } => ({ data: false }),
  ),
);
const overview = vi.hoisted(() => vi.fn());
vi.mock("../store/hooks", () => ({
  useSignedInQuery: session,
  useOverviewQuery: () =>
    overview() ?? {
      data: { user: { name: "Fixture", email: "fixture@example.org" } },
    },
  useListQuery: () => ({ currentData: { items: [] } }),
  useDetailQuery: () => ({ currentData: { id: "fixture", status: "DRAFT" } }),
  useSettingsQuery: () => ({}),
  useSaveMutation: () => [vi.fn(), { isLoading: false }],
}));
it.each([
  ["/docs", "Quick start"],
  ["/demo", "Recorded demo"],
  ["/demo", "Download Markdown report"],
  ["/", "Try the demo"],
  ["/dashboard", "Add repository"],
  ["/dashboard/patrol/fixture", "Queue patrol"],
  ["/docs/patrols", "Schedule a patrol"],
  ["/docs/missing", "Page not found"],
  ["/", "Reliability"],
  ["/login", "Sign in"],
  ["/signup", "Create account"],
  ["/dashboard", "Active patrol"],
  ["/dashboard/repositories", "Save repository"],
  ["/dashboard/patrol", "Save patrol"],
  ["/dashboard/patrol/fixture", "Patrol details"],
  ["/dashboard/incidents/fixture", "Incident details"],
  ["/dashboard/agents", "Planned workflow"],
  ["/dashboard/activity", "Filter events"],
  ["/dashboard/settings", "Active sessions"],
  ["/missing", "Page not found"],
  ...["incidents", "executions", "pull-requests", "quality", "reports"].map(
    (path) => [`/dashboard/${path}`, "No records to show."],
  ),
])("renders %s with fixture data", (path, label) => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(html).toContain(label);
});

it.each([
  ["/", { data: true }, "Dashboard"],
  ["/login", { isFetching: true }, "Checking session"],
  ["/signup", { error: { status: 503 } }, "Retry"],
  ["/login", { data: true }, ""],
  ["/signup", { data: true }, ""],
] as const)(
  "avoids prompting for credentials on %s with session state %j",
  (path, state, expected) => {
    session.mockReturnValueOnce(state);
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(html).not.toContain('type="password"');
    if (expected) expect(html).toContain(expected);
    else expect(html).toBe("");
  },
);

it("keeps account paths on the configured host without redirect loops", () => {
  const backend = "https://api.example";
  const path = "/dashboard/patrol/fixture?tab=events#last";
  const current = `https://ui.example${path}`;
  expect(accountTarget(current, backend, true)).toBe(backend + path);
  expect(accountTarget(backend + path, backend, true)).toBeNull();
  expect(accountTarget(current, backend, false)).toBeNull();
});

it("waits for the dashboard session refresh before handling a cached 401", () => {
  overview.mockReturnValueOnce({ isFetching: true, error: { status: 401 } });
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(html).toContain("Checking session");
});
