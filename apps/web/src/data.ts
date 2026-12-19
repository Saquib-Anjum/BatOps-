import { configureStore } from "@reduxjs/toolkit";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { api } from "./lib/auth-client";
export type Item = Record<string, unknown> & {
  id: string;
  status?: string;
  fullName?: string;
};
type Overview = {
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
    overview: b.query<Overview, void>({
      query: () => "dashboard/overview",
      providesTags: ["Data"],
    }),
    list: b.query<{ items: Item[] }, string>({
      query: (url) => url,
      providesTags: ["Data"],
    }),
    settings: b.query<
      {
        timezone: string;
        defaultPatrolDuration: number;
        notificationPreferences: Record<string, boolean>;
      },
      void
    >({ query: () => "settings", providesTags: ["Data"] }),
    save: b.mutation<unknown, { url: string; method: string; body?: unknown }>({
      query: (args) => args,
      invalidatesTags: ["Data"],
    }),
  }),
});
export const store = configureStore({
  reducer: { api: service.reducer },
  middleware: (get) => get().concat(service.middleware),
});
export const {
  useOverviewQuery,
  useListQuery,
  useSettingsQuery,
  useSaveMutation,
} = service;
