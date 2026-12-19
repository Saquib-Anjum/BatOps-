import { Link } from "react-router-dom";
import type { PatrolFormProps } from "../patrol.types";
import { PatrolConfig } from "./PatrolConfig";
export function CreatePatrol({
  submit,
  isLoading,
  repo,
  duration,
}: PatrolFormProps) {
  return (
    <form onSubmit={submit}>
      <p>
        Select a repository above. Save a draft to queue manually or schedule a
        future request. Worker execution is unavailable.
      </p>
      <PatrolConfig duration={duration} />{" "}
      <button type="submit" disabled={!repo || isLoading}>
        Save patrol
      </button>
      <Link to="/dashboard/repositories">Register a repository</Link>
    </form>
  );
}
