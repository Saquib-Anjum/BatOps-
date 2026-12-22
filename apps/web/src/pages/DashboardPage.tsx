import { Link } from "react-router-dom";
import { Fields } from "../components/common/Fields";
import { Records } from "../components/common/Records";
import { StatCard } from "../components/dashboard/StatCard";
import { IncidentChart } from "../features/incidents/components/IncidentChart";
import type { Overview } from "../store/baseApi";
import { AgentsPage } from "./AgentsPage";
export function DashboardPage({ data }: { data: Overview }) {
  return (
    <>
      <article className="launch-card">
        <small className="eyebrow">Night patrol</small>
        <h3>
          {data.activePatrol
            ? "Follow your patrol"
            : data.counts?.repositories
              ? "Plan your next patrol"
              : "Set up your first patrol"}
        </h3>
        <p>
          Save a repository, choose a start time and follow the activity log. A
          worker must be configured for your account and repository before a
          queued request can run.
        </p>
        <div className="actions">
          {data.activePatrol ? (
            <Link
              className="btn"
              to={`/dashboard/patrol/${data.activePatrol.id}`}
            >
              View progress
            </Link>
          ) : data.counts?.repositories ? (
            <Link className="btn" to="/dashboard/patrol">
              Create patrol
            </Link>
          ) : (
            <Link className="btn" to="/dashboard/repositories">
              Add repository
            </Link>
          )}
          <Link className="btn alt" to="/demo">
            Try the demo
          </Link>
        </div>
      </article>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {(
          [
            ["Repositories", data.counts?.repositories],
            ["Open incidents", data.counts?.incidents],
            ["Pull requests", data.counts?.pullRequests],
          ] as const
        ).map(([title, count]) => (
          <StatCard key={title} title={title} count={count} />
        ))}
      </div>
      <IncidentChart />
      <article>
        <h3>Active patrol</h3>
        {data.activePatrol ? (
          <Fields item={data.activePatrol} />
        ) : (
          <p>
            No patrol is running for your account. Check Night Patrol for drafts
            and queued requests.
          </p>
        )}
      </article>
      <AgentsPage />{" "}
      <Records url="incidents?limit=3" title="Recent incidents" />
      <Records url="quality/reports?limit=1" title="Latest quality check" />
      <Records url="reports?limit=1" title="Latest morning report" />
    </>
  );
}
