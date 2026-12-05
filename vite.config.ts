import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";

export default defineConfig({
  base: "",
  build: {
    // ES2022 has native top-level await, which the WebAssembly import needs.
    target: "es2022",
    chunkSizeWarningLimit: 1000,
  },
  worker: {
    format: "es",
  },
  plugins: [wasm(), react()],
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3030",
        changeOrigin: true,
        secure: false,
        ws: true,
      },
    },
  },
});
