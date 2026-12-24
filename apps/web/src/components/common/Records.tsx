import { useState } from "react";
import { Link } from "react-router-dom";
import { apiBase } from "../../constants/config";
import { PatrolCard } from "../../features/patrols/components/PatrolCard";
import { RepositoryCard } from "../../features/repositories/components/RepositoryCard";
import { apiError } from "../../lib/api-error";
import { useListQuery } from "../../store/hooks";
import { EmptyState } from "./EmptyState";
import { Fields } from "./Fields";
import { Loader } from "./Loader";
export function Records({
  url,
  title,
  action,
}: {
  url: string;
  title: string;
  action?: (url: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const {
    currentData: data,
    isError,
    error,
    refetch,
  } = useListQuery(`${url + (url.includes("?") ? "&" : "?")}offset=${offset}`, {
    pollingInterval: /^(incidents|reports|executions)(\?|$)/.test(url)
      ? 15000
      : 0,
  });
  if (isError)
    return (
      <button type="button" onClick={refetch}>
        {apiError(error)} · Retry
      </button>
    );
  if (!data) return <Loader>Loading {title}…</Loader>;
  return (
    <article>
      <h3>{title}</h3>
      {!data.items.length && <EmptyState>No records to show.</EmptyState>}
      {data.items.map((item) => (
        <section className="record" key={item.id ?? String(item.provider)}>
          {url.startsWith("patrols") ? (
            <PatrolCard item={item} action={action} />
          ) : url.startsWith("repositories") ? (
            <RepositoryCard item={item} />
          ) : url.startsWith("reports") ? (
            <div className="chronicle-preview">
              <small>
                {typeof item.createdAt === "string" &&
                  new Date(item.createdAt).toLocaleString()}
              </small>
              <h4>{String(item.summary ?? "Morning report")}</h4>
              <p>
                {String(item.incidentCount ?? "—")} incidents ·{" "}
                {String(item.prCount ?? "—")} pull requests
              </p>
              <Link to={`/dashboard/reports/${encodeURIComponent(item.id)}`}>
                Open Gotham Chronicle →
              </Link>
            </div>
          ) : (
            <Fields item={item} />
          )}
          {url.startsWith("incidents") && (
            <Link to={`/dashboard/incidents/${encodeURIComponent(item.id)}`}>
              View incident
            </Link>
          )}{" "}
          {url.startsWith("reports") && (
            <a href={`${apiBase}reports/${item.id}/export`}>Export Markdown</a>
          )}
          {(url === "executions" || url.startsWith("executions?")) && (
            <details>
              <summary>Step timeline</summary>
              <Records url={`executions/${item.id}/steps`} title="Steps" />
            </details>
          )}
        </section>
      ))}
      <div className="actions">
        {offset > 0 && (
          <button type="button" onClick={() => setOffset(offset - 25)}>
            Previous
          </button>
        )}
        {data.items.length === 25 && (
          <button type="button" onClick={() => setOffset(offset + 25)}>
            Next
          </button>
        )}
      </div>
    </article>
  );
}
