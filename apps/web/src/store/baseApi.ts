import type { PublicCI } from "@batops/shared";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { apiBase } from "../constants/config";
import type { SettingsData } from "../features/settings/settings.types";
export type Item = Record<string, unknown> & {
  id: string;
  status?: string;
  fullName?: string;
};
export type Overview = {
  user: { name: string; email: string };
  counts?: { repositories: number; incidents: number; pullRequests: number };
  activePatrol?: Item;
  worker?: { id: string; fullName: string; mode: string } | null;
  latestReport?: Item;
};
export const service = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: apiBase, credentials: "include" }),
  keepUnusedDataFor: 0,
  tagTypes: ["Data"],
  endpoints: (b) => ({
    publicCI: b.query<PublicCI, string>({
      query: (id) => `repositories/${encodeURIComponent(id)}/ci`,
      keepUnusedDataFor: 60,
    }),
    detail: b.query<Item, string>({
      query: (url) => url,
      providesTags: ["Data"],
    }),
    signedIn: b.query<boolean, void>({
      query: () => ({ url: "auth/get-session", cache: "no-store" }),
      transformResponse: (session: { user?: { id: string } } | null) =>
        Boolean(session?.user?.id),
    }),
    overview: b.query<Overview, void>({
      query: () => "dashboard/overview",
      providesTags: ["Data"],
    }),
    list: b.query<{ items: Item[] }, string>({
      query: (url) => url,
      providesTags: ["Data"],
    }),
    settings: b.query<SettingsData, void>({
      query: () => "settings",
      providesTags: ["Data"],
    }),
    save: b.mutation<unknown, { url: string; method: string; body?: unknown }>({
      query: (args) => args,
      invalidatesTags: ["Data"],
    }),
  }),
});
