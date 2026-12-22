export function parseRepository(value: string) {
  const pair = value
    .trim()
    .replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/i, "");
  const match =
    /^([a-z0-9][a-z0-9._-]{0,99})\/([a-z0-9][a-z0-9._-]{0,99})$/i.exec(pair);
  return match ? { owner: match[1], name: match[2] } : null;
}
