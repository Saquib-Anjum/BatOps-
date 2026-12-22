import type { ActivityEvent } from "../../features/activity/activity.types";
import { Fields } from "../common/Fields";
export function ActivityRows({ rows }: { rows: ActivityEvent[] }) {
  return rows.length === 0 ? (
    <p>No matching activity.</p>
  ) : (
    rows.map((row) => <Fields key={String(row.sequence)} item={row} />)
  );
}
