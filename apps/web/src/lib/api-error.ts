export function apiError(error: unknown): string {
  if (error instanceof HtmlResponseError) return error.message;
  const result = error as
    | { status?: number | string; originalStatus?: number; data?: unknown }
    | undefined;
  const status = result?.originalStatus ?? result?.status;
  if (typeof status === "number" && status >= 500)
    return `API server error (HTTP ${status}). Try again later.`;
  if (
    result?.status === "PARSING_ERROR" &&
    typeof result.data === "string" &&
    /^\s*</.test(result.data)
  )
    return new HtmlResponseError().message;
  if (status === 401) return "Session expired. Sign in again.";
  if (status === 403)
    return "Access denied. Check permissions and trusted origins.";
  if (result?.status === "PARSING_ERROR") return "Invalid JSON from the API.";
  if (typeof status === "number" && status)
    return `API request failed (HTTP ${status}).`;
  return "Network error. Check connectivity, HTTPS and CORS.";
}

export class HtmlResponseError extends Error {
  constructor() {
    super("Received HTML instead of JSON. Check VITE_API_URL and API routing.");
  }
}

export const fetchJsonResponse: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (
    response.headers.get("content-type")?.includes("text/html") &&
    response.status < 500
  )
    throw new HtmlResponseError();
  return response;
};
