import { useActivityStream } from "../../features/activity/useActivityStream";
import { ActivityRows } from "./ActivityRows";
export function ActivityFeed({
  repo,
  patrolId,
}: {
  repo: string;
  patrolId?: string;
}) {
  const { state, filter, setFilter, filtered } = useActivityStream(
    repo,
    patrolId,
  );
  return (
    <article>
      <small>{state} · Latest 250 events</small>
      <input
        aria-label="Filter events"
        placeholder="Filter by agent, severity or message"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <ActivityRows rows={filtered} />
    </article>
  );
}
