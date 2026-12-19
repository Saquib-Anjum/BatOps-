import { z } from "zod";
export const api = z
  .url({ protocol: /^https?$/ })
  .parse(
    import.meta.env.PROD
      ? window.location.origin
      : (import.meta.env.VITE_API_URL ?? "http://localhost:5000"),
  )
  .replace(/\/$/, "");
