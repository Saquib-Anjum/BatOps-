import { Link } from "react-router-dom";
import { Fields } from "../../../components/common/Fields";
import type { Patrol } from "../patrol.types";
export function PatrolCard({
  item,
  action,
}: {
  item: Patrol;
  action?: (url: string) => void;
}) {
  return (
    <>
      <Fields item={item} />
      <Link to={`/dashboard/patrol/${encodeURIComponent(item.id)}`}>
        View patrol
      </Link>{" "}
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
    </>
  );
}
