import { useListQuery } from "../../../store/hooks";
export function IncidentChart() {
  const { data } = useListQuery("incidents?limit=25");
  if (!data?.items.length) return null;
  const groups = new Map<string, number>();
  for (const item of data.items) {
    const label = String(item.severity ?? "Unclassified");
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  return (
    <article>
      <h3>Severity · last {data.items.length} incidents</h3>
      {Array.from(groups, ([label, count]) => (
        <label key={label}>
          {label} · {count}
          <progress value={count} max={data.items.length} />
        </label>
      ))}
    </article>
  );
}
