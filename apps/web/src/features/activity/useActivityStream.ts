import { useEffect, useState } from "react";
import { apiBase } from "../../constants/config";
import { useDebounce } from "../../hooks/useDebounce";
import type { ActivityEvent } from "./activity.types";
import { mergeActivity } from "./rows";
export function useActivityStream(repo: string, patrolId?: string) {
  const [rows, setRows] = useState<ActivityEvent[]>([]),
    [state, setState] = useState("Connecting"),
    [filter, setFilter] = useState("");
  useEffect(() => {
    setRows([]);
    setState("Connecting");
    const source = new EventSource(
      apiBase +
        "activity/stream?" +
        new URLSearchParams(
          patrolId ? { patrolId } : repo ? { repositoryId: repo } : {},
        ),
      { withCredentials: true },
    );
    source.onopen = () => setState("Connected");
    source.onerror = () =>
      setState(source.readyState === 2 ? "Disconnected" : "Reconnecting");
    source.onmessage = (e) => {
      const row: ActivityEvent = JSON.parse(e.data);
      setRows((old) => mergeActivity(old, row));
    };
    return () => {
      source.onmessage = null;
      source.close();
    };
  }, [repo, patrolId]);
  const search = useDebounce(filter);
  const filtered = rows.filter((row) =>
    [row.agentName, row.message, row.severity]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return { state, filter, setFilter, filtered };
}
