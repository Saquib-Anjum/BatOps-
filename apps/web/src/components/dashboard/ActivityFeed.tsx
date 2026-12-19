import { useActivityStream } from "../../features/activity/useActivityStream";
import { Fields } from "../common/Fields";
export function ActivityFeed({ repo }: { repo: string }) {
  const { state, filter, setFilter, filtered } = useActivityStream(repo);
  return (
    <article>
      <small>{state} · Latest 250 events</small>
      <input
        aria-label="Filter events"
        placeholder="Filter by agent, severity or message"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {filtered.length === 0 && <p>No matching activity.</p>}
      {filtered.map((row) => (
        <Fields key={String(row.sequence)} item={row} />
      ))}
    </article>
  );
}
