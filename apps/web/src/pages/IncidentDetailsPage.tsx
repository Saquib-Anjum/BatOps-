import { Link, useParams } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { Fields } from "../components/common/Fields";
import { Loader } from "../components/common/Loader";
import type { Item } from "../store/baseApi";
import { useDetailQuery } from "../store/hooks";

function Evidence({ items, title }: { items: unknown; title: string }) {
  const records = Array.isArray(items)
    ? items.filter(
        (item): item is Item =>
          typeof item === "object" &&
          item !== null &&
          !Array.isArray(item) &&
          typeof item.id === "string",
      )
    : [];
  return (
    <article>
      <h3>{title}</h3>
      {records.length === 0 ? (
        <p>No {title.toLowerCase()} recorded.</p>
      ) : (
        records.map((item) => (
          <section className="record" key={item.id}>
            <Fields item={item} />
          </section>
        ))
      )}
    </article>
  );
}
export function IncidentDetailsPage() {
  const { id } = useParams();
  const { currentData: item, isError } = useDetailQuery(
    `incidents/${encodeURIComponent(id ?? "")}`,
    { pollingInterval: 10000 },
  );
  if (isError) return <EmptyState>Unable to load this record.</EmptyState>;
  if (!item) return <Loader>Loading…</Loader>;
  const { executions, attempts, prs, repository, repairPlan, ...incident } =
    item;
  const plan = repairPlan as { patch?: unknown; run?: unknown } | null;
  const patch = typeof plan?.patch === "string" ? plan.patch : null;
  const run =
    typeof plan?.run === "string" && /^https:\/\/github\.com\//.test(plan.run)
      ? plan.run
      : null;
  return (
    <>
      <Link to="/dashboard/incidents">Back to incidents</Link>
      <article>
        <h3>Incident details</h3>
        <Fields
          item={{
            ...incident,
            repairPlan: patch ? undefined : repairPlan,
            repository: (repository as { fullName?: string } | undefined)
              ?.fullName,
          }}
        />
        {typeof item.patrolId === "string" && (
          <Link to={`/dashboard/patrol/${encodeURIComponent(item.patrolId)}`}>
            View patrol activity and report
          </Link>
        )}
      </article>
      {patch && (
        <article>
          <h3>Local candidate</h3>
          <p>
            Review this patch before applying it. BatOps has not published it.
          </p>
          <div className="actions">
            {run && <a href={run}>View failed GitHub run</a>}
            <a
              download="batops-candidate.patch"
              href={`data:text/plain;charset=utf-8,${encodeURIComponent(patch)}`}
            >
              Download patch
            </a>
          </div>
          <details>
            <summary>Show code changes</summary>
            <pre className="overflow-auto whitespace-pre">{patch}</pre>
          </details>
        </article>
      )}
      <Evidence title="Repair attempts" items={attempts} />
      <Evidence title="Pull requests" items={prs} />
      <Evidence title="Executions" items={executions} />
    </>
  );
}
