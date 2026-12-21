import { Fields } from "../components/common/Fields";
import { Records } from "../components/common/Records";
import { StatCard } from "../components/dashboard/StatCard";
import { IncidentChart } from "../features/incidents/components/IncidentChart";
import type { Overview } from "../store/baseApi";
import { AgentsPage } from "./AgentsPage";
export function DashboardPage({ data }: { data: Overview }) {
  return (
    <>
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
            No active patrol. Requests can be queued, but the worker is not
            running.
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
