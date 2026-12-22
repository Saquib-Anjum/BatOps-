import { createAuthClient } from "better-auth/react";
import { api } from "../constants/config";

export const auth = createAuthClient({
  baseURL: api,
  fetchOptions: {
    credentials: "include",
  },
});
