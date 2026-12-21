export function StatCard({ title, count }: { title: string; count?: number }) {
  return (
    <article className="rounded-xl border border-bat-border bg-bat-surface p-6">
      <small className="font-mono uppercase tracking-wider text-bat-muted">
        {title}
      </small>
      <h2>{count ?? "—"}</h2>
    </article>
  );
}
