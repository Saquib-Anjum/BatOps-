export function apiOrigin(
  raw: string | undefined,
  production: boolean,
): string {
  const value = raw?.trim() || (production ? "" : "http://localhost:5000");
  const url = URL.parse(value);
  if (
    !url ||
    !/^https?:\/\/[^/?#@\\\s]+(?:\/api)?\/*$/.test(value) ||
    (production &&
      (url.protocol !== "https:" ||
        /^(?:127\..*|0\.0\.0\.0|\[::1?\]|(?:.*\.)?(?:localhost|amplify\.app))\.?$/i.test(
          url.hostname,
        )))
  ) {
    throw new Error(
      "Invalid or missing VITE_API_URL. Set the backend origin (public HTTPS in production), without credentials, query or fragment.",
    );
  }
  return url.origin;
}
