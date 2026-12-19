import { Link, useParams } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { Fields } from "../components/common/Fields";
import { Loader } from "../components/common/Loader";
import { useDetailQuery } from "../store/hooks";
export function PatrolDetailsPage() {
  const { id } = useParams();
  const { currentData: item, isError } = useDetailQuery(
    `patrols/${encodeURIComponent(id ?? "")}`,
  );
  if (isError) return <EmptyState>Unable to load this record.</EmptyState>;
  if (!item) return <Loader>Loading…</Loader>;
  return (
    <>
      <Link to="/dashboard/patrol">Back to patrols</Link>
      <article>
        <h3>Patrol details</h3>
        <Fields item={item} />
      </article>
    </>
  );
}
