import { text } from "../../lib/utils";
import type { Item } from "../../store/baseApi";
import { StatusBadge } from "./StatusBadge";
export function Fields({ item }: { item: Item }) {
  return (
    <dl>
      {Object.entries(item)
        .filter(([k, v]) => v != null && !/Id$|^id$|token|secret/i.test(k))
        .map(([key, val]) => (
          <div key={key}>
            <dt>{key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`)}</dt>
            <dd>
              {typeof val === "string" &&
              /^https:\/\/github\.com\//.test(val) ? (
                <a href={val}>{val}</a>
              ) : key === "status" ? (
                <StatusBadge value={text(val)} />
              ) : (
                text(val)
              )}
            </dd>
          </div>
        ))}
    </dl>
  );
}
