import { apiOrigin } from "../../api-origin";

// Vitest runs from the workspace root without the web Vite config.
export const api: string = import.meta.env.DEV
  ? apiOrigin(import.meta.env.VITE_API_URL, false)
  : import.meta.env.VITE_API_URL;
export const apiBase = `${api}/api/`;

export const separateAccountHost =
  import.meta.env.VITE_ACCOUNT_ON_API_HOST === "true" &&
  typeof window !== "undefined" &&
  window.location.origin !== api;
