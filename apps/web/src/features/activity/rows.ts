import type { ActivityEvent } from "./activity.types";
export function mergeActivity(rows: ActivityEvent[], row: ActivityEvent) {
  return [row, ...rows.filter((r) => r.sequence !== row.sequence)]
    .sort((a, b) => b.sequence - a.sequence)
    .slice(0, 250);
}
