import { defineConfig } from "vite";
import { sluTuning } from "@slu/web-shell/look/vite";

export default defineConfig({
  plugins: [sluTuning()],
  base: "./",
  server: {
    port: 5173,
    strictPort: false
  },
  build: {
    target: "es2022",
    sourcemap: true
  }
});
