import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { api } from "../constants/config";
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
  latestReport?: Item;
};
export const service = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: `${api}/api/`, credentials: "include" }),
  keepUnusedDataFor: 0,
  tagTypes: ["Data"],
  endpoints: (b) => ({
    detail: b.query<Item, string>({
      query: (url) => url,
      providesTags: ["Data"],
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
