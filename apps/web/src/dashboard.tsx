import {
  Activity,
  CodeXml,
  FolderGit2,
  GitPullRequest,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Radar,
  Settings,
  ShieldCheck,
  Sunrise,
  TriangleAlert,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, Navigate, NavLink, useLocation } from "react-router-dom";
import {
  type Item,
  service,
  store,
  useListQuery,
  useOverviewQuery,
  useSaveMutation,
  useSettingsQuery,
} from "./data";
import { Brand, Workflow } from "./home";
import { api, auth } from "./lib/auth-client";

const pages = [
  ["", "Overview", LayoutDashboard],
  ["repositories", "Repositories", FolderGit2],
  ["patrol", "Night Patrol", Moon],
  ["activity", "Live Activity", Activity],
  ["incidents", "Incidents", TriangleAlert],
  ["pull-requests", "Pull Requests", GitPullRequest],
  ["quality", "Quality Reports", ShieldCheck],
  ["executions", "Execution History", History],
  ["reports", "Morning Reports", Sunrise],
  ["settings", "Settings", Settings],
] as const;
function text(value: unknown): string {
  if (typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value))
    return new Date(value).toLocaleString();
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}
function Fields({ item }: { item: Item }) {
  return (
    <dl>
      {Object.entries(item)
        .filter(([k, v]) => v != null && !/Id$|^id$|token|secret/i.test(k))
        .map(([key, val]) => (
          <div key={key}>
            <dt>{key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`)}</dt>
            <dd>
              {typeof val === "string" &&
              /^https:\/\/github\.com\//.test(val) ? (
                <a href={val}>{val}</a>
              ) : (
                text(val)
              )}
            </dd>
          </div>
        ))}
    </dl>
  );
}
function Stream({ repo }: { repo: string }) {
  const [rows, setRows] = useState<Item[]>([]),
    [state, setState] = useState("Connecting"),
    [filter, setFilter] = useState("");
  useEffect(() => {
    const source = new EventSource(
      api +
        "/api/activity/stream?" +
        new URLSearchParams(repo ? { repositoryId: repo } : {}),
      { withCredentials: true },
    );
    source.onopen = () => setState("Connected");
    source.onerror = () =>
      setState(source.readyState === 2 ? "Disconnected" : "Reconnecting");
    source.onmessage = (e) => {
      const row: Item = JSON.parse(e.data);
      setRows((old) =>
        [row, ...old.filter((r) => r.sequence !== row.sequence)].slice(0, 250),
      );
    };
    return () => source.close();
  }, [repo]);
  const filtered = rows.filter((row) =>
    [row.agentName, row.message, row.severity]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <article>
      <small>{state} · Latest 250 events</small>
      <input
        aria-label="Filter events"
        placeholder="Filter by agent, severity or message"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {filtered.length === 0 && <p>No matching activity.</p>}
      {filtered.map((row) => (
        <Fields key={String(row.sequence)} item={row} />
      ))}
    </article>
  );
}
function Records({
  url,
  title,
  action,
}: {
  url: string;
  title: string;
  action?: (url: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const {
    currentData: data,
    isError,
    refetch,
  } = useListQuery(`${url + (url.includes("?") ? "&" : "?")}offset=${offset}`);
  if (isError)
    return (
      <button type="button" onClick={refetch}>
        Could not load {title} · Retry
      </button>
    );
  if (!data) return <p className="loading">Loading {title}…</p>;
  return (
    <article>
      <h3>{title}</h3>
      {!data.items.length && <p>No records to show.</p>}
      {data.items.map((item) => (
        <section className="record" key={item.id ?? String(item.provider)}>
          <Fields item={item} />
          {url.startsWith("reports") && (
            <a href={`${api}/api/reports/${item.id}/export`}>Export Markdown</a>
          )}
          {url.startsWith("executions?") && (
            <details>
              <summary>Step timeline</summary>
              <Records url={`executions/${item.id}/steps`} title="Steps" />
            </details>
          )}
          {action && (
            <div className="actions">
              {item.status === "DRAFT" && (
                <button
                  type="button"
                  onClick={() => action(`patrols/${item.id}/start`)}
                >
                  Queue patrol
                </button>
              )}
              {["DRAFT", "QUEUED"].includes(item.status ?? "") && (
                <button
                  className="alt"
                  type="button"
                  onClick={() => action(`patrols/${item.id}/cancel`)}
                >
                  Cancel patrol
                </button>
              )}
            </div>
          )}
        </section>
      ))}
      <div className="actions">
        {offset > 0 && (
          <button type="button" onClick={() => setOffset(offset - 25)}>
            Previous
          </button>
        )}
        {data.items.length === 25 && (
          <button type="button" onClick={() => setOffset(offset + 25)}>
            Next
          </button>
        )}
      </div>
    </article>
  );
}
function Sessions() {
  const [sessions, setSessions] = useState<string[]>();
  useEffect(() => {
    let active = true;
    auth
      .listSessions()
      .then(({ data }) => {
        if (active)
          setSessions(
            data?.map((session) =>
              new Date(session.expiresAt).toLocaleString(),
            ) ?? [],
          );
      })
      .catch(() => {
        if (active) setSessions([]);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <article>
      <h3>Active sessions</h3>
      {!sessions ? (
        "Checking sessions…"
      ) : sessions.length ? (
        <p>
          {sessions.length} signed in · Expiry times: {sessions.join(" · ")}
        </p>
      ) : (
        "Session list unavailable."
      )}
    </article>
  );
}

function IncidentChart() {
  const { data } = useListQuery("incidents?limit=25");
  if (!data?.items.length) return null;
  const groups = new Map<string, number>();
  for (const item of data.items) {
    const label = String(item.severity ?? "Unclassified");
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  return (
    <article>
      <h3>Severity · last {data.items.length} incidents</h3>
      {Array.from(groups, ([label, count]) => (
        <label key={label}>
          {label} · {count}
          <progress value={count} max={data.items.length} />
        </label>
      ))}
    </article>
  );
}

export function Dashboard() {
  const page = useLocation().pathname.split("/")[2] ?? "";
  const current = pages.find(([slug]) => slug === page);
  const [open, toggle] = useState(false),
    [repo, select] = useState(""),
    [notice, set] = useState("");
  const { data, isError, error, refetch } = useOverviewQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 30000,
  });
  const repos = useListQuery("repositories?limit=100", {
    skip: !data || isError,
  });
  const settings = useSettingsQuery(undefined, { skip: !data || isError });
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
      await change("settings", {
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
    } else
      await change("patrols", {
        repositoryId: repo,
        durationMinutes: Number(get("duration")),
        monitoringInterval: Number(get("interval")),
        maxRepairAttempts: Number(get("attempts")),
        scheduledAt: get("schedule")
          ? new Date(get("schedule")).toISOString()
          : undefined,
      });
  }
  if (error && "status" in error && error.status === 401)
    return <Navigate to="/login" replace />;
  if (isError)
    return (
      <main className="block wrap">
        <p>Unable to reach the API.</p>
        <button type="button" onClick={refetch}>
          Retry
        </button>
      </main>
    );
  if (!data) return <p className="wrap block loading">Checking session…</p>;
  if (!current) return <Navigate to="/dashboard" replace />;
  const query = `?${repo ? `repositoryId=${encodeURIComponent(repo)}` : ""}`;
  const list =
    page === "quality"
      ? "quality/reports"
      : page === "patrol"
        ? "patrols"
        : page;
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
    <div className="console">
      <aside className={open ? "open" : ""}>
        <Brand />
        {pages.map(([slug, label, Icon]) => (
          <NavLink
            end
            key={label}
            to={`/dashboard${slug ? `/${slug}` : ""}`}
            onClick={() => {
              toggle(false);
              set("");
            }}
          >
            <Icon />
            {label}
          </NavLink>
        ))}
        <details>
          <summary>{data.user.name}</summary>
          <p>{data.user.email}</p>
          <button
            type="button"
            onClick={async () => {
              const result = await auth.signOut();
              if (result.error) return set("Sign out failed.");
              store.dispatch(service.util.resetApiState());
              location.replace("/login");
            }}
          >
            <LogOut />
            Sign out
          </button>
        </details>
      </aside>
      <main>
        <div className="row top">
          <button
            className="mobile alt"
            type="button"
            aria-label="Toggle menu"
            onClick={() => toggle(!open)}
          >
            <Menu />
          </button>
          BatCave / {current[1]} <small>API connected</small>
          <Link className="btn" to="/dashboard/patrol">
            Night Patrol
          </Link>
        </div>
        <div className="content">
          <div className="row">
            <h2>{current[1]}</h2>
            {page && page !== "settings" && page !== "repositories" && selector}
          </div>
          {repos.isError && (
            <button type="button" onClick={repos.refetch}>
              Retry repository list
            </button>
          )}
          {notice && <p role="status">{notice}</p>}
          {!page && (
            <>
              <div className="grid">
                {[
                  ["Repositories", data.counts?.repositories],
                  ["Open incidents", data.counts?.incidents],
                  ["Pull requests", data.counts?.pullRequests],
                ].map(([title, count]) => (
                  <article key={title}>
                    <small>{title}</small>
                    <h2>{count ?? "—"}</h2>
                  </article>
                ))}
              </div>
              <IncidentChart />
              <article>
                <h3>Active patrol</h3>
                {data.activePatrol ? (
                  <Fields item={data.activePatrol} />
                ) : (
                  <p>
                    No active patrol. Requests can be queued, but the worker is
                    not running.
                  </p>
                )}
              </article>
              <div className="grid">
                <article>
                  <Radar />
                  <h3>BatSignal</h3>Investigation · Offline
                </article>
                <article>
                  <CodeXml />
                  <h3>DarkKnight</h3>Repair · Offline
                </article>
              </div>
              <h3>Planned workflow</h3>
              <Workflow />
              <Records url="incidents?limit=3" title="Recent incidents" />
              <Records
                url="quality/reports?limit=1"
                title="Latest quality check"
              />
              <Records url="reports?limit=1" title="Latest morning report" />
            </>
          )}
          {page === "repositories" && (
            <form onSubmit={submit}>
              <h3>Register repository</h3>
              <p>
                Configuration only. GitHub authorization and monitoring are not
                active.
              </p>
              <label>
                Owner
                <input required name="owner" />
              </label>
              <label>
                Repository name
                <input required name="name" />
              </label>
              <label>
                Default branch
                <input required name="branch" defaultValue="main" />
              </label>
              <label>
                HTTPS health endpoint
                <input type="url" name="health" pattern="https://.*" />
              </label>
              <label>
                Sonar project key
                <input name="sonar" />
              </label>
              <small>Checks: pnpm test · pnpm build</small>
              <button disabled={isLoading} type="submit">
                Save repository
              </button>
            </form>
          )}
          {page === "patrol" && (
            <form onSubmit={submit}>
              <p>
                Select a repository above. Save a draft to queue manually or
                schedule a future request. Worker execution is unavailable.
              </p>
              <label>
                Duration (minutes)
                <input
                  key={settings.data?.defaultPatrolDuration}
                  name="duration"
                  type="number"
                  required
                  min="1"
                  max="1440"
                  defaultValue={settings.data?.defaultPatrolDuration ?? 360}
                />
              </label>
              <label>
                Check interval (seconds)
                <input
                  name="interval"
                  required
                  type="number"
                  min="10"
                  max="3600"
                  defaultValue="60"
                />
              </label>
              <label>
                Repair attempts
                <input
                  required
                  name="attempts"
                  type="number"
                  min="1"
                  max="3"
                  defaultValue="3"
                />
              </label>
              <label>
                Schedule (local time, optional)
                <input name="schedule" type="datetime-local" />
              </label>
              <button type="submit" disabled={!repo || isLoading}>
                Save patrol
              </button>
              <Link to="/dashboard/repositories">Register a repository</Link>
            </form>
          )}
          {page === "activity" && <Stream repo={repo} key={repo} />}
          {page === "settings" && (
            <>
              <article>
                {data.user.name} · {data.user.email}
                <p>Current browser session · Sign out from your user menu.</p>
              </article>
              <Sessions />
              {settings.isError && (
                <button type="button" onClick={settings.refetch}>
                  Retry preferences
                </button>
              )}
              {settings.data && (
                <form onSubmit={submit}>
                  <label>
                    Timezone
                    <input
                      required
                      name="timezone"
                      defaultValue={settings.data.timezone}
                    />
                  </label>
                  <label>
                    Default duration (minutes)
                    <input
                      name="duration"
                      type="number"
                      required
                      min="1"
                      max="1440"
                      defaultValue={settings.data.defaultPatrolDuration}
                    />
                  </label>
                  <label>
                    <input
                      name="reports"
                      type="checkbox"
                      defaultChecked={
                        settings.data.notificationPreferences.reports
                      }
                    />{" "}
                    Report notifications (preference only)
                  </label>
                  <button disabled={isLoading} type="submit">
                    Save preferences
                  </button>
                </form>
              )}
              <Records url="integrations" title="Integrations" />
            </>
          )}
          {page && !["activity", "settings"].includes(page) && (
            <Records
              key={list + query}
              url={list + (page === "repositories" || !repo ? "" : query)}
              title={current[1]}
              action={page === "patrol" ? change : undefined}
            />
          )}
        </div>
      </main>
    </div>
  );
}
