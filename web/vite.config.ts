import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const api = "http://localhost:8787";

export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist", emptyOutDir: true },
  server: {
    port: 5173,
    proxy: {
      "/api": { target: api, changeOrigin: true },
      "/mcp": { target: api, changeOrigin: true },
    },
  },
});
