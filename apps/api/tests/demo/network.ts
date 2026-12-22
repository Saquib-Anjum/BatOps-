export interface SSEEvent {
  id: string;
  data: string;
}

export async function verifySSEReconnect(
  url: string,
  sessionCookie: string,
  lastEventId: string,
  until: (event: SSEEvent) => boolean,
  timeoutMs = 10_000,
): Promise<SSEEvent[]> {
  const response = await fetch(url, {
    headers: {
      Accept: "text/event-stream",
      Cookie: sessionCookie,
      "Last-Event-ID": lastEventId,
    },
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });

  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing SSE response body");
  const decoder = new TextDecoder();
  const events: SSEEvent[] = [];
  let buffer = "";
  let id = lastEventId;
  let data: string[] = [];

  try {
    if (
      response.status !== 200 ||
      !/^text\/event-stream(?:;|$)/i.test(
        response.headers.get("content-type") ?? "",
      )
    )
      throw new Error(`Invalid SSE response: ${response.status}`);

    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      while (true) {
        const end = buffer.search(/[\r\n]/);
        if (
          end < 0 ||
          (!done && end === buffer.length - 1 && buffer[end] === "\r")
        )
          break;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + (buffer.startsWith("\r\n", end) ? 2 : 1));
        if (line === "" && data.length) {
          const event = { id, data: data.join("\n") };
          data = [];
          events.push(event);
          if (until(event)) return events;
        } else if (/^id(?::|$)/.test(line) && !line.includes("\0")) {
          id = line.replace(/^id(?:: ?)?/, "");
        } else if (/^data(?::|$)/.test(line)) {
          data.push(line.replace(/^data(?:: ?)?/, ""));
        }
      }
      if (done) throw new Error("SSE ended before expected event");
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
