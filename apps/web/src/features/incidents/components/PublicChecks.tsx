import { Link } from "react-router-dom";
import { StatusBadge } from "../../../components/common/StatusBadge";
import type { Item } from "../../../store/baseApi";
import { usePublicCIQuery } from "../../../store/hooks";

export function PublicChecks({ repository }: { repository: Item }) {
  const {
    currentData: run,
    isError,
    isFetching,
    refetch,
  } = usePublicCIQuery(repository.id, { refetchOnMountOrArgChange: 60 });
  return (
    <article>
      <div className="row">
        <h3>GitHub Actions · {repository.fullName}</h3>
        <button
          type="button"
          className="alt"
          disabled={isFetching}
          onClick={() => refetch()}
        >
          {isFetching ? "Checking…" : "Refresh checks"}
        </button>
      </div>
      {isError && (
        <p>
          Could not refresh public checks. The repository may be private or
          GitHub may be rate limiting requests.
        </p>
      )}
      {run &&
        (run.url ? (
          <>
            <p>
              <StatusBadge value={run.status ?? "Pending"} />{" "}
              <a href={run.url}>
                {run.name ?? "Workflow"} · {run.branch} ·{" "}
                {run.revision?.slice(0, 7)}
              </a>
            </p>
            {run.updated && (
              <p>Run updated {new Date(run.updated).toLocaleString()}</p>
            )}
            {run.status === "failure" && (
              <p>
                This run failed.{" "}
                <Link
                  to={`/dashboard/patrol?repositoryId=${encodeURIComponent(repository.id)}`}
                >
                  Create a patrol for {repository.fullName}
                </Link>{" "}
                to investigate with a configured CI worker.
              </p>
            )}
            {run.steps?.map((step) => (
              <p key={step}>{step}</p>
            ))}
            {run.incomplete && (
              <p>
                Some details are unavailable. Open the run on GitHub for the
                full log.
              </p>
            )}
            {run.notes && (
              <details>
                <summary>
                  {run.job} ·{" "}
                  {run.notes.filter((n) => n.level === "failure").length} errors
                  · {run.notes.filter((n) => n.level === "warning").length}{" "}
                  warnings
                </summary>
                {run.notes.map((note) => (
                  <section className="record break-words" key={note.id}>
                    <strong>
                      {note.level} · {note.file} · line {note.line}
                    </strong>
                    <p>{note.title}</p>
                    <pre className="whitespace-pre-wrap break-words">
                      {note.message}
                    </pre>
                  </section>
                ))}
              </details>
            )}
          </>
        ) : (
          <p>No workflow runs found on {run.branch}.</p>
        ))}
    </article>
  );
}
