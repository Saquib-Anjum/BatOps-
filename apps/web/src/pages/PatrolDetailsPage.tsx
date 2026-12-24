import { Link, useParams } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { Loader } from "../components/common/Loader";
import { Records } from "../components/common/Records";
import { ActivityFeed } from "../components/dashboard/ActivityFeed";
import { apiBase } from "../constants/config";
import type { Item } from "../store/baseApi";
import { useDetailQuery, useListQuery } from "../store/hooks";

const descriptions: Record<string, string> = {
  DRAFT:
    "Your draft is saved. Queue it when you are ready for a worker to pick it up.",
  QUEUED:
    "Waiting for a worker. Only a worker configured for your account and repository can start this request.",
  INVESTIGATING: "BatSignal is checking the configured repository.",
  GENERATING_FIX: "DarkKnight is preparing a candidate change.",
  TESTING: "The worker is checking the candidate.",
  COMPLETED: "The worker finished. Review the report for the results.",
  NEEDS_REVIEW:
    "Review the latest activity and any available report before acting. No changes are published automatically.",
  CANCELLED: "This patrol was cancelled.",
  FAILED: "The worker reported a failure. Check the activity below.",
};
export function PatrolDetailsPage({
  change,
  busy,
  repositories,
}: {
  change: (url: string) => void;
  busy: boolean;
  repositories: Item[];
}) {
  const { id = "" } = useParams();
  const path = `patrols/${encodeURIComponent(id)}`;
  const {
    currentData: item,
    isError,
    refetch,
  } = useDetailQuery(path, { pollingInterval: 10000 });
  const finished =
    !!item?.completedAt ||
    ["COMPLETED", "NEEDS_REVIEW", "FAILED"].includes(item?.status ?? "");
  const reports = useListQuery(`reports?patrolId=${encodeURIComponent(id)}`, {
    skip: !finished || item?.status === "CANCELLED",
  });
  if (isError)
    return (
      <EmptyState>
        Unable to load this patrol.{" "}
        <button type="button" onClick={() => refetch()}>
          Retry
        </button>
      </EmptyState>
    );
  if (!item) return <Loader>Loading…</Loader>;
  const status = item.status ?? "Unknown";
  const report = reports.currentData?.items[0];
  const repo = repositories.find((r) => r.id === item.repositoryId);
  const scheduled =
    typeof item.scheduledAt === "string" ? new Date(item.scheduledAt) : null;
  return (
    <>
      <Link
        to={
          repo
            ? `/dashboard/patrol?repositoryId=${repo.id}`
            : "/dashboard/patrol"
        }
      >
        ← Back to patrols
      </Link>
      <article className="launch-card">
        <small className="eyebrow">03 / Patrol details</small>
        <div className="row">
          <h3>{repo?.fullName ?? "Night patrol"}</h3>
          <strong aria-live="polite">{status.replaceAll("_", " ")}</strong>
        </div>
        <p>
          {status === "QUEUED" && scheduled && scheduled.getTime() > Date.now()
            ? `Scheduled for ${scheduled.toLocaleString()}. A configured worker can pick it up after that time.`
            : (descriptions[status] ??
              "Follow this patrol in the activity log.")}
        </p>
        {["DRAFT", "QUEUED"].includes(status) && (
          <div className="actions">
            {status === "DRAFT" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => change(`${path}/start`)}
              >
                Queue patrol
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className="alt"
              onClick={() => change(`${path}/cancel`)}
            >
              Cancel patrol
            </button>
          </div>
        )}
      </article>
      {finished && status !== "CANCELLED" && (
        <article>
          <h3>Morning report</h3>
          {reports.isError ? (
            <button type="button" onClick={() => reports.refetch()}>
              Retry report
            </button>
          ) : report ? (
            <>
              <p className="report-text">
                {String(report.content ?? report.summary)}
              </p>
              <Link
                className="btn"
                to={`/dashboard/reports/${encodeURIComponent(report.id)}`}
              >
                Open Gotham Chronicle
              </Link>
              <a
                className="btn alt"
                href={`${apiBase}reports/${report.id}/export`}
              >
                Export Markdown
              </a>
            </>
          ) : (
            <p>
              {reports.isFetching
                ? "Loading report…"
                : "No report was generated for this patrol."}
            </p>
          )}
        </article>
      )}
      {!["DRAFT", "QUEUED", "CANCELLED"].includes(status) && (
        <Records
          key={id}
          url={`incidents?patrolId=${encodeURIComponent(id)}`}
          title="Patrol incidents"
        />
      )}
      <h3>Patrol activity</h3>
      <ActivityFeed repo="" patrolId={id} />
    </>
  );
}
