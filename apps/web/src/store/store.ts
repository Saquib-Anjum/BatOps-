import { configureStore } from "@reduxjs/toolkit";
import { service } from "./baseApi";
export const store = configureStore({
  reducer: { api: service.reducer },
  middleware: (get) => get().concat(service.middleware),
});
