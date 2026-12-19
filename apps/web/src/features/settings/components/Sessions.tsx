import { useEffect, useState } from "react";
import { auth } from "../../../lib/auth-client";
export function Sessions() {
  const [sessions, setSessions] = useState<string[]>();
  useEffect(() => {
    let active = true;
    auth
      .listSessions()
      .then(({ data }) => {
        if (active)
          setSessions(
            data?.map((session) =>
              new Date(session.expiresAt).toLocaleString(),
            ) ?? [],
          );
      })
      .catch(() => {
        if (active) setSessions([]);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <article>
      <h3>Active sessions</h3>
      {!sessions ? (
        "Checking sessions…"
      ) : sessions.length ? (
        <p>
          {sessions.length} signed in · Expiry times: {sessions.join(" · ")}
        </p>
      ) : (
        "Session list unavailable."
      )}
    </article>
  );
}
