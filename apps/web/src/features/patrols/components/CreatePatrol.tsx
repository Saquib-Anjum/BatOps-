import { useState } from "react";
import { Link } from "react-router-dom";
import type { PatrolFormProps } from "../patrol.types";
import { PatrolConfig } from "./PatrolConfig";
export function CreatePatrol({
  submit,
  isLoading,
  repo,
  duration,
}: PatrolFormProps) {
  const [mode, setMode] = useState("draft");
  return (
    <form onSubmit={submit}>
      <small className="eyebrow">02 / Night patrol</small>
      <h3>Choose when to queue your patrol</h3>
      <p>
        {repo
          ? "A configured worker checks the approved commit once. CI mode can generate a local patch for a failed push. Health mode checks src/health.ts."
          : "Select a repository above or register one first."}
      </p>
      <label>
        Start option
        <select
          name="mode"
          value={mode}
          onChange={(event) => setMode(event.target.value)}
        >
          <option value="draft">Save a draft</option>
          <option value="now">Queue now</option>
          <option value="scheduled">Schedule for later</option>
        </select>
      </label>
      {mode === "scheduled" && (
        <label>
          Local time ({Intl.DateTimeFormat().resolvedOptions().timeZone})
          <input type="datetime-local" name="schedule" required />
        </label>
      )}
      <details className="patrol-options">
        <summary>Advanced preferences</summary>
        <p>
          These preferences are stored with the request. The current worker runs
          one check per patrol.
        </p>
        <PatrolConfig duration={duration} />
      </details>
      <button type="submit" disabled={!repo || isLoading}>
        {isLoading
          ? "Saving…"
          : mode === "draft"
            ? "Save patrol"
            : mode === "now"
              ? "Queue patrol"
              : "Schedule patrol"}
      </button>
      <Link to="/dashboard/repositories">Register a repository</Link>
    </form>
  );
}
