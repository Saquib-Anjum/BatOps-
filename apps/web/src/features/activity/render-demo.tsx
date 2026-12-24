import { renderToStaticMarkup } from "react-dom/server";
import { ActivityRows } from "../../components/dashboard/ActivityRows.js";
import type { ActivityEvent } from "./activity.types.js";
import { mergeActivity } from "./rows.js";
export function renderDemo(events: ActivityEvent[]) {
  const rows = events.reduce<ActivityEvent[]>(
    (current, event) => mergeActivity(current, event),
    [],
  );
  return renderToStaticMarkup(<ActivityRows rows={rows} />);
}
