/// <reference types="vite/client" />
import { createAuthClient } from "better-auth/react";
import { z } from "zod";
export const api = z
  .url({ protocol: /^https?$/ })
  .parse(import.meta.env.VITE_API_URL ?? "http://localhost:5000")
  .replace(/\/$/, "");
export const auth = createAuthClient({
  baseURL: api,
  fetchOptions: { credentials: "include" },
});
