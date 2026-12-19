import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  root: ".",
  publicDir: "public",
  build: {
    outDir: "dist/web",
    emptyOutDir: true,
  },
  server: {
    port: 5177,
    proxy: {
      "/api": "http://127.0.0.1:4177",
      "/v1": "http://127.0.0.1:4177",
      "/healthz": "http://127.0.0.1:4177",
      "/readyz": "http://127.0.0.1:4177",
    },
  },
});
