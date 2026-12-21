import { type FormEvent, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Header } from "../components/dashboard/Header";
import { Sidebar } from "../components/dashboard/Sidebar";
import { pages } from "../constants/navigation";
import { patrolSchema } from "../features/patrols/patrol.schema";
import { settingsUrl } from "../features/settings/settings.api";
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
  const page = useLocation().pathname.split("/")[2] ?? "";
  const current = pages.find(([slug]) => slug === page);
  const [open, toggle] = useState(false),
    [repo, select] = useState(""),
    [notice, set] = useState("");
  const repos = useListQuery("repositories?limit=100");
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
      set("Request failed. Check the fields, session and current status.");
      return false;
    }
    set("Saved successfully.");
    return true;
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
      if (
        await change("repositories", {
          owner: get("owner"),
          name: get("name"),
          defaultBranch: get("branch"),
          healthCheckUrl: get("health") || null,
          sonarProjectKey: get("sonar") || null,
          testCommand: "pnpm test",
          buildCommand: "pnpm build",
        })
      )
        form.reset();
    } else {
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
      await change("patrols", result.data);
    }
  }
  if (!current) return <Navigate to="/dashboard" replace />;
  const selector = (
    <select
      aria-label="Repository"
      value={repo}
      onChange={(e) => select(e.target.value)}
    >
      <option value="">
        {page === "patrol" ? "Choose a repository" : "All repositories"}
      </option>
      {repos.data?.items.map((r) => (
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
            <Route index element={<DashboardPage data={data} />} />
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
                  change={change}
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
            <Route path="incidents" element={<IncidentsPage repo={repo} />} />
            <Route path="executions" element={<ExecutionsPage repo={repo} />} />
            <Route
              path="pull-requests"
              element={<PullRequestsPage repo={repo} />}
            />
            <Route path="reports" element={<ReportsPage repo={repo} />} />
            <Route path="quality" element={<QualityPage repo={repo} />} />
            <Route path="patrol/:id" element={<PatrolDetailsPage />} />
            <Route path="incidents/:id" element={<IncidentDetailsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>{" "}
        </div>
      </main>
    </div>
  );
}
