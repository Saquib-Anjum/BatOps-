import { Link, useParams } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { Fields } from "../components/common/Fields";
import { Loader } from "../components/common/Loader";
import { useDetailQuery } from "../store/hooks";
export function IncidentDetailsPage() {
  const { id } = useParams();
  const { currentData: item, isError } = useDetailQuery(
    `incidents/${encodeURIComponent(id ?? "")}`,
  );
  if (isError) return <EmptyState>Unable to load this record.</EmptyState>;
  if (!item) return <Loader>Loading…</Loader>;
  return (
    <>
      <Link to="/dashboard/incidents">Back to incidents</Link>
      <article>
        <h3>Incident details</h3>
        <Fields item={item} />
      </article>
    </>
  );
}
