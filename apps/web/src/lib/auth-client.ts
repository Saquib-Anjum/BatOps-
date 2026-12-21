import { createAuthClient } from "better-auth/react";
import { api } from "../constants/config";
import { fetchJsonResponse } from "./api-error";
export const auth = createAuthClient({
  baseURL: api,
  fetchOptions: { customFetchImpl: fetchJsonResponse, credentials: "include" },
});
