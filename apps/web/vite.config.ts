import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import { apiOrigin } from "./api-origin.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, root, "VITE_API_URL");
  const origin = apiOrigin(env.VITE_API_URL, command === "build");
  return {
    plugins: [tailwindcss()],
    define: { "import.meta.env.VITE_API_URL": JSON.stringify(origin) },
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
  };
});
