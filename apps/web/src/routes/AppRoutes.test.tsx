import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { AppRoutes } from "./AppRoutes";

vi.mock("../store/hooks", () => ({
  useOverviewQuery: () => ({
    data: { user: { name: "Fixture", email: "fixture@example.org" } },
  }),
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
