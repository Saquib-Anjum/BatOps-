import { useEffect, useState } from "react";
import { apiBase } from "../../constants/config";
import { useDebounce } from "../../hooks/useDebounce";
import type { ActivityEvent } from "./activity.types";
export function useActivityStream(repo: string) {
  const [rows, setRows] = useState<ActivityEvent[]>([]),
    [state, setState] = useState("Connecting"),
    [filter, setFilter] = useState("");
  useEffect(() => {
    const source = new EventSource(
      apiBase +
        "activity/stream?" +
        new URLSearchParams(repo ? { repositoryId: repo } : {}),
      { withCredentials: true },
    );
    source.onopen = () => setState("Connected");
    source.onerror = () =>
      setState(source.readyState === 2 ? "Disconnected" : "Reconnecting");
    source.onmessage = (e) => {
      const row: ActivityEvent = JSON.parse(e.data);
      setRows((old) =>
        [row, ...old.filter((r) => r.sequence !== row.sequence)].slice(0, 250),
      );
    };
    return () => source.close();
  }, [repo]);
  const search = useDebounce(filter);
  const filtered = rows.filter((row) =>
    [row.agentName, row.message, row.severity]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return { state, filter, setFilter, filtered };
}
