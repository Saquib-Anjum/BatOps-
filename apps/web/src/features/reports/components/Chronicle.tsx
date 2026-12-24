import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiBase } from "../../../constants/config";
import type { Item } from "../../../store/baseApi";
import { service } from "../../../store/baseApi";
import { useDetailQuery } from "../../../store/hooks";
import "./chronicle.css";

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value : "Unavailable";
}
function timestamp(value: unknown) {
  return Date.parse(text(value));
}
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
  timeZoneName: "short",
});
function Timestamp({ value }: { value: unknown }) {
  const time = timestamp(value);
  return Number.isFinite(time) ? (
    <time dateTime={new Date(time).toISOString()}>
      {dateFormatter.format(time)}
    </time>
  ) : (
    <>Unavailable</>
  );
}
function duration(start: unknown, end: unknown) {
  const seconds = Math.floor((timestamp(end) - timestamp(start)) / 1000);
  if (!Number.isFinite(seconds) || seconds < 0) return "Unavailable";
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}
function rows(value: unknown): Item[] {
  return Array.isArray(value)
    ? value.filter((row) => typeof row?.id === "string")
    : [];
}
function files(value: unknown) {
  return Array.isArray(value) && value.length
    ? value.map(text).join(", ")
    : "Unavailable";
}

export function Evidence({ incident }: { incident: Item }) {
  const attempts = rows(incident.attempts);
  const prs = rows(incident.prs);
  return (
    <div className="chronicle-evidence">
      <h4>DarkKnight’s interventions</h4>
      {!attempts.length && <p>No repair attempt recorded.</p>}
      {attempts.map((a) => (
        <div key={a.id}>
          <strong>
            Attempt {String(a.attemptNumber)} · {text(a.status)}
          </strong>
          <p>{text(a.patchSummary)}</p>
          {Array.isArray(a.checks) &&
            a.checks.map((check) => (
              <div key={check.phase} className="record">
                <strong>
                  {check.phase === "BASELINE" ? "Before" : "After"}
                </strong>
                <p>
                  Tests {check.passed}/{check.total} ·{" "}
                  {check.testsOk ? "Passed" : "Failed"} · Build{" "}
                  {check.buildOk ? "passed" : "failed"} · Lint{" "}
                  {check.lintOk ? "passed" : "failed"}
                </p>
                <code>{check.revision}</code>
              </div>
            ))}
          {a.publication != null && (
            <p>Draft decision · {text((a.publication as Item).state)}</p>
          )}
          <dl>
            <div>
              <dt>Changed files</dt>
              <dd>{files(a.changedFiles)}</dd>
            </div>
            <div>
              <dt>Candidate commit</dt>
              <dd>
                <code>{text(a.commitSha)}</code>
              </dd>
            </div>
          </dl>
        </div>
      ))}
      {attempts.length > 0 && <CandidatePatch incident={incident} />}
      <h4>Guardian’s verdict</h4>
      {!attempts.length && <p>Verification unavailable.</p>}
      {attempts.map((a) => (
        <dl key={a.id}>
          <div>
            <dt>Attempt {String(a.attemptNumber)} · Tests</dt>
            <dd>{text(a.testStatus)}</dd>
          </div>
          <div>
            <dt>SonarQube gate</dt>
            <dd>{text(a.qualityGateStatus)}</dd>
          </div>
        </dl>
      ))}
      <h4>Pull requests</h4>
      {!prs.length && <p>No pull request recorded.</p>}
      {prs.map((pr) => (
        <p key={pr.id}>
          {typeof pr.url === "string" &&
          /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(
            pr.url,
          ) ? (
            <a href={pr.url}>{text(pr.title)} ↗</a>
          ) : (
            text(pr.title)
          )}{" "}
          · {text(pr.status)}
        </p>
      ))}
    </div>
  );
}
function CandidatePatch({ incident }: { incident: Item }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" className="alt" onClick={() => setOpen(true)}>
        Show code changes
      </button>
    );
  return (
    <>
      <button type="button" className="alt" onClick={() => setOpen(false)}>
        Hide code changes
      </button>
      <PatchBody incident={incident} />
    </>
  );
}
function PatchBody({ incident }: { incident: Item }) {
  const query = useDetailQuery(`incidents/${encodeURIComponent(incident.id)}`);
  if (query.isError)
    return (
      <button type="button" onClick={query.refetch}>
        Retry code changes
      </button>
    );
  if (!query.currentData) return <p>Loading patch…</p>;
  const plan =
    query.currentData.patrolId === incident.patrolId
      ? (query.currentData.repairPlan as {
          patch?: unknown;
          run?: unknown;
        } | null)
      : null;
  return (
    <>
      {typeof plan?.run === "string" &&
        /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+$/.test(
          plan.run,
        ) && <a href={plan.run}>GitHub Actions run ↗</a>}
      {typeof plan?.patch === "string" && plan.patch && <pre>{plan.patch}</pre>}

      {!plan?.patch && <p>Patch unavailable.</p>}
    </>
  );
}
type Briefing = {
  report: Item;
  patrol: Item;
  repository?: string | undefined;
  incidents: Item[];
  events: Item[];
};
export function ChronicleView({
  report,
  patrol,
  repository,
  incidents,
  events,
}: Briefing) {
  const timeline = [...events].sort(
    (a, b) => timestamp(a.createdAt) - timestamp(b.createdAt),
  );
  const sources = [...new Set(events.map((e) => text(e.agentName)))];
  const severity = new Map<string, number>();
  for (const i of incidents)
    severity.set(text(i.severity), (severity.get(text(i.severity)) ?? 0) + 1);
  const download = `${apiBase}reports/${encodeURIComponent(report.id)}/briefing?format=`;
  return (
    <article className="chronicle" aria-label="Gotham Chronicle">
      <div className="chronicle__masthead">
        <small>
          Morning report · <Timestamp value={report.createdAt} />
        </small>
        <h3>Gotham Chronicle</h3>
        <strong>{text(report.summary)}</strong>
        <div className="actions">
          <a href={`${download}markdown`}>Export Markdown</a>
          <a href={`${download}json`}>Report JSON</a>
          <button className="alt" type="button" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
      </div>
      <section>
        <h4>Nightfall</h4>
        <Link to={`/dashboard/patrol/${encodeURIComponent(patrol.id)}`}>
          {repository ?? "View patrol"} →
        </Link>{" "}
        · {text(patrol.status)}
        <dl>
          <div>
            <dt>Started</dt>
            <dd>
              <Timestamp value={patrol.startedAt} />
            </dd>
          </div>
          <div>
            <dt>Completed</dt>
            <dd>
              <Timestamp value={patrol.completedAt} />
            </dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{duration(patrol.startedAt, patrol.completedAt)}</dd>
          </div>
        </dl>
        <p>Activity sources · {sources.join(", ") || "Unavailable"}</p>
      </section>
      <section>
        <h4>Threat intelligence</h4>
        <p>
          {String(report.incidentCount ?? "—")} incidents ·{" "}
          {String(report.prCount ?? "—")} pull requests
        </p>

        <small>
          {[...severity]
            .map(([level, count]) => `${level} ${count}`)
            .join(" · ")}
        </small>
        {!incidents.length && (
          <p>No incident evidence available for this patrol.</p>
        )}
        {incidents.map((i) => (
          <div className="record" key={i.id}>
            <small>
              {text(i.severity)} · {text(i.status)}
            </small>
            <h5>
              <Link to={`/dashboard/incidents/${encodeURIComponent(i.id)}`}>
                {text(i.title)} →
              </Link>
            </h5>
            <p>{text(i.description)}</p>
            <p>Root cause · {text(i.rootCause)}</p>
            <Evidence incident={i} />
          </div>
        ))}
      </section>
      <section>
        <h4>The night’s timeline</h4>
        {!events.length && <p>No activity recorded.</p>}
        <ol className="chronicle__timeline">
          {timeline.map((e) => (
            <li key={e.id}>
              <div className="row">
                <strong>{text(e.agentName)}</strong>
                <Timestamp value={e.createdAt} />
              </div>
              <small>{text(e.eventType)}</small>
              <p>{text(e.message)}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="chronicle__briefing">
        <h4>Alfred’s morning briefing</h4>
        <p className="chronicle__content">{text(report.content)}</p>
        {patrol.status === "NEEDS_REVIEW" && (
          <p>
            Review the recorded checks and any proposed changes before
            proceeding.
          </p>
        )}
      </section>
    </article>
  );
}

const reports = service.injectEndpoints({
  endpoints: (b) => ({
    briefing: b.query<Briefing, string>({
      query: (id) => `reports/${encodeURIComponent(id)}/briefing`,
      providesTags: ["Data"],
    }),
  }),
});
export function Chronicle() {
  const { id = "" } = useParams();
  const query = reports.useBriefingQuery(id);
  return (
    <>
      <Link to="/dashboard/reports">← All morning reports</Link>
      {query.isError ? (
        <button type="button" onClick={query.refetch}>
          Report unavailable · Retry
        </button>
      ) : query.currentData ? (
        <ChronicleView {...query.currentData} />
      ) : (
        <p role="status">Loading report…</p>
      )}
    </>
  );
}
