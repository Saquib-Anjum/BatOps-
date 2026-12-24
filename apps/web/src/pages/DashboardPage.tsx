import { Link } from "react-router-dom";
import { Fields } from "../components/common/Fields";
import { Records } from "../components/common/Records";
import { ActivityFeed } from "../components/dashboard/ActivityFeed";
import { StatCard } from "../components/dashboard/StatCard";
import { IncidentChart } from "../features/incidents/components/IncidentChart";
import { PublicChecks } from "../features/incidents/components/PublicChecks";
import type { Item, Overview } from "../store/baseApi";
import { AgentsPage } from "./AgentsPage";
export function DashboardPage({
  data,
  repositories,
}: {
  data: Overview;
  repositories: Item[];
}) {
  const preferredId = data.activePatrol?.repositoryId ?? data.worker?.id;
  const repository =
    repositories.find((r) => r.id === preferredId) ?? repositories[0];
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
          queued request can run. CI patrols can prepare a local patch for an
          approved failing push. Viewing GitHub checks alone does not start a
          repair.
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
            <Link
              className="btn"
              to={
                repository
                  ? `/dashboard/patrol?repositoryId=${encodeURIComponent(repository.id)}`
                  : "/dashboard/patrol"
              }
            >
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
      {repository && <PublicChecks repository={repository} />}
      {repositories.length > 1 && (
        <Link to="/dashboard/incidents">
          Choose another repository in Incidents
        </Link>
      )}
      <IncidentChart />
      <article>
        <h3>Active patrol</h3>
        {data.activePatrol ? (
          <>
            <Fields item={data.activePatrol} />
            <ActivityFeed
              key={data.activePatrol.id}
              repo=""
              patrolId={data.activePatrol.id}
            />
          </>
        ) : (
          <p>
            No patrol is running for your account. Check Night Patrol for drafts
            and queued requests.
          </p>
        )}
      </article>
      <Records url="incidents?limit=3" title="Recent incidents" />
      <Link to="/dashboard/incidents">View all incidents</Link>
      <AgentsPage />
      <Records url="quality/reports?limit=1" title="Latest quality check" />
      <Records url="reports?limit=1" title="Latest Gotham Chronicle" />
    </>
  );
}
