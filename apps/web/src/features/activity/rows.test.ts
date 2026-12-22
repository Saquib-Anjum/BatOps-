import { expect, it } from "vitest";
import { renderDemo } from "./render-demo.js";
import { mergeActivity } from "./rows.js";

it("deduplicates replay, orders by cursor and bounds the activity list", () => {
  const rows = Array.from({ length: 250 }, (_, i) => ({
    sequence: i + 1,
    id: String(i + 1),
  }));
  const updated = mergeActivity(rows, { sequence: 251, id: "251" });
  expect(updated).toHaveLength(250);
  expect(updated.at(-1)?.sequence).toBe(2);
  expect(mergeActivity(updated, rows[0])).toEqual(updated);
  expect(mergeActivity(updated, rows[20])).toEqual(updated);
});
it("renders only a single escaped event after reconnect", () => {
  const row = { id: "a", sequence: 1, message: "<script>untrusted</script>" };
  const html = renderDemo([row, row]);
  expect(html).not.toContain("<script>");
  expect(html.match(/&lt;script&gt;/g)).toHaveLength(1);
});
