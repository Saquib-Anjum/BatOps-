import type { ActivityEvent } from "../../features/activity/activity.types";
import { Fields } from "../common/Fields";
export function ActivityRows({ rows }: { rows: ActivityEvent[] }) {
  if (!rows.length) return <p>No matching activity.</p>;
  return (
    <ol className="chronicle__timeline">
      {rows.map((row) => (
        <li key={row.sequence}>
          <details>
            <summary>
              <strong>{String(row.agentName ?? "Unknown source")}</strong> ·{" "}
              {String(row.eventType ?? "Event")}
              {typeof row.createdAt === "string" && (
                <time className="block" dateTime={row.createdAt}>
                  {new Date(row.createdAt).toLocaleString()}
                </time>
              )}
              <span className="block">{String(row.message ?? "")}</span>
            </summary>
            <Fields
              item={{
                id: row.id,
                sequence: row.sequence,
                severity: row.severity,
                patrol: row.patrolId,
                execution: row.workflowExecutionId,
              }}
            />
          </details>
        </li>
      ))}
    </ol>
  );
}
