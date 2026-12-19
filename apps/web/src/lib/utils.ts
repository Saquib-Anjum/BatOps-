export function text(value: unknown): string {
  if (typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value))
    return new Date(value).toLocaleString();
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}
export function filteredUrl(path: string, repo: string) {
  return repo ? `${path}?repositoryId=${encodeURIComponent(repo)}` : path;
}
