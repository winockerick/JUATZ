import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Server code reads process.env. Real environment values win over .env.
  process.env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  return {
    plugins: [tailwindcss(), reactRouter()],
    resolve: { alias: { "~": fileURLToPath(new URL("./app", import.meta.url)) } },
    server: { port: 5173 },
  };
});
