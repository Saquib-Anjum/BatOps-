import { Link } from "react-router-dom";
import { Fields } from "../../../components/common/Fields";
import type { Repository } from "../repository.types";
export function RepositoryCard({ item }: { item: Repository }) {
  return (
    <>
      <div className="row">
        <strong>{item.fullName}</strong>
        <Link
          className="btn alt"
          to={`/dashboard/patrol?repositoryId=${encodeURIComponent(item.id)}`}
        >
          Create patrol
        </Link>
      </div>
      <details>
        <summary>Saved configuration</summary>
        <Fields item={item} />
      </details>
    </>
  );
}
