export function StatCard({ title, count }: { title: string; count?: number }) {
  return (
    <article>
      <small>{title}</small>
      <h2>{count ?? "—"}</h2>
    </article>
  );
}
