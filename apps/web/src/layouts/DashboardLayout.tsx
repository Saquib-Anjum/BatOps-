import { type FormEvent, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Header } from "../components/dashboard/Header";
import { Sidebar } from "../components/dashboard/Sidebar";
import { pages } from "../constants/navigation";
import { patrolSchema } from "../features/patrols/patrol.schema";
import { Chronicle } from "../features/reports/components/Chronicle";
import { parseRepository } from "../features/repositories/parseRepository";
import { settingsUrl } from "../features/settings/settings.api";
import { apiError } from "../lib/api-error";
import { AgentsPage } from "../pages/AgentsPage";
import { DashboardPage } from "../pages/DashboardPage";
import { ExecutionsPage } from "../pages/ExecutionsPage";
import { IncidentDetailsPage } from "../pages/IncidentDetailsPage";
import { IncidentsPage } from "../pages/IncidentsPage";
import { LiveActivityPage } from "../pages/LiveActivityPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { PatrolDetailsPage } from "../pages/PatrolDetailsPage";
import { PatrolsPage } from "../pages/PatrolsPage";
import { PullRequestsPage } from "../pages/PullRequestsPage";
import { QualityPage } from "../pages/QualityPage";
import { ReportsPage } from "../pages/ReportsPage";
import { RepositoriesPage } from "../pages/RepositoriesPage";
import { SettingsPage } from "../pages/SettingsPage";
import type { Overview } from "../store/baseApi";
import {
  useListQuery,
  useSaveMutation,
  useSettingsQuery,
} from "../store/hooks";
export function DashboardLayout({ data }: { data: Overview }) {
  const location = useLocation();
  const [, , page = "", detail] = location.pathname.split("/");
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const current = pages.find(([slug]) => slug === page);
  const [open, toggle] = useState(false),
    [notice, set] = useState("");
  const repos = useListQuery("repositories?limit=100");
  const choices = repos.currentData?.items ?? [];
  const repo =
    choices.find((r) => r.id === query.get("repositoryId"))?.id ?? "";
  const settings = useSettingsQuery(undefined);
  const [save, { isLoading }] = useSaveMutation();
  async function change(url: string, body?: unknown) {
    if (isLoading) return;
    set("");
    const result = await save({
      url,
      method: url === "settings" ? "PATCH" : "POST",
      body,
    });
    if (result.error) {
      const status = "status" in result.error ? result.error.status : undefined;
      set(
        status === 409
          ? url === "repositories"
            ? "Already registered. Choose Create patrol beside the saved repository."
            : "This patrol has changed. Refresh to see its current status."
          : status === 400
            ? "Check the form values and try again."
            : apiError(result.error),
      );
      return;
    }
    if (url === settingsUrl) {
      set("Preferences saved.");
      return;
    }
    const item = result.data;
    if (
      item &&
      typeof item === "object" &&
      "id" in item &&
      typeof item.id === "string"
    )
      return encodeURIComponent(item.id);
    set("Saved successfully.");
  }
  async function patrolAction(url: string) {
    const id = await change(url);
    if (id) navigate(`/dashboard/patrol/${id}`);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const get = (name: string) => String(fields.get(name) ?? "").trim();
    if (page === "settings")
      await change(settingsUrl, {
        timezone: get("timezone"),
        defaultPatrolDuration: Number(get("duration")),
        notificationPreferences: {
          ...settings.data?.notificationPreferences,
          reports: fields.has("reports"),
        },
      });
    else if (page === "repositories") {
      const parsed = parseRepository(get("repository"));
      if (!parsed) {
        set(
          "Enter a GitHub URL or an owner/repository pair, such as acme/storefront.",
        );
        return;
      }
      const id = await change("repositories", {
        ...parsed,
        defaultBranch: get("branch"),
        healthCheckUrl: get("health") || null,
        sonarProjectKey: get("sonar") || null,
        testCommand: "pnpm test",
        buildCommand: "pnpm build",
      });
      if (id) navigate(`/dashboard/patrol?repositoryId=${id}`);
    } else {
      const schedule = get("schedule");
      if (get("mode") === "scheduled" && !(Date.parse(schedule) > Date.now())) {
        set("Choose a future date and time in your local time zone.");
        return;
      }
      const result = patrolSchema.safeParse({
        repositoryId: repo,
        durationMinutes: Number(get("duration")),
        monitoringInterval: Number(get("interval")),
        maxRepairAttempts: Number(get("attempts")),
        scheduledAt: get("schedule")
          ? new Date(get("schedule")).toISOString()
          : undefined,
      });
      if (!result.success) {
        set("Check the patrol configuration.");
        return;
      }
      const id = await change("patrols", result.data);
      if (!id) return;
      if (get("mode") === "now") {
        const started = await change(`patrols/${id}/start`);
        if (!started)
          set(
            "Your draft was saved. Check its status below before trying to queue it again.",
          );
      }
      navigate(`/dashboard/patrol/${id}`);
    }
  }
  if (!current) return <Navigate to="/dashboard" replace />;
  const selector = (
    <select
      aria-label="Repository"
      value={repo}
      onChange={(e) =>
        setQuery(e.target.value ? { repositoryId: e.target.value } : {})
      }
    >
      <option value="">
        {page === "patrol" ? "Choose a repository" : "All repositories"}
      </option>
      {choices.map((r) => (
        <option key={r.id} value={r.id}>
          {r.fullName}
        </option>
      ))}
    </select>
  );
  return (
    <div className="console grid min-h-screen grid-cols-1 bg-bat-bg lg:grid-cols-[15rem_minmax(0,1fr)]">
      <Sidebar open={open} close={() => toggle(false)} set={set} data={data} />
      <main>
        <Header title={current[1]} onToggle={() => toggle(!open)} />{" "}
        <div className="content mx-auto grid w-[min(1100px,92%)] gap-5 py-8">
          <div className="row">
            <h2>{current[1]}</h2>
            {page &&
              !detail &&
              page !== "agents" &&
              page !== "settings" &&
              page !== "repositories" &&
              selector}
          </div>
          {repos.isError && (
            <button type="button" onClick={repos.refetch}>
              Retry repository list
            </button>
          )}
          {notice && <p role="status">{notice}</p>}
          <Routes>
            <Route
              index
              element={<DashboardPage data={data} repositories={choices} />}
            />
            <Route
              path="repositories"
              element={
                <RepositoriesPage submit={submit} isLoading={isLoading} />
              }
            />
            <Route
              path="patrol"
              element={
                <PatrolsPage
                  submit={submit}
                  isLoading={isLoading}
                  repo={repo}
                  duration={settings.data?.defaultPatrolDuration}
                  change={patrolAction}
                />
              }
            />
            <Route
              path="settings"
              element={
                <SettingsPage
                  data={data}
                  settings={settings}
                  submit={submit}
                  isLoading={isLoading}
                />
              }
            />
            <Route path="agents" element={<AgentsPage />} />
            <Route path="activity" element={<LiveActivityPage repo={repo} />} />
            <Route
              path="incidents"
              element={<IncidentsPage repo={repo} repositories={choices} />}
            />
            <Route path="executions" element={<ExecutionsPage repo={repo} />} />
            <Route
              path="pull-requests"
              element={<PullRequestsPage repo={repo} />}
            />
            <Route path="reports/:id" element={<Chronicle key={detail} />} />
            <Route path="reports" element={<ReportsPage repo={repo} />} />
            <Route path="quality" element={<QualityPage repo={repo} />} />
            <Route
              path="patrol/:id"
              element={
                <PatrolDetailsPage
                  key={detail}
                  change={patrolAction}
                  busy={isLoading}
                  repositories={choices}
                />
              }
            />
            <Route path="incidents/:id" element={<IncidentDetailsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>{" "}
        </div>
      </main>
    </div>
  );
}
