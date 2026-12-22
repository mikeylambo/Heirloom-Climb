import { defineConfig } from "vite";
import { sluTuning } from "@slu/web-shell/look/vite";

export default defineConfig(({ mode }) => ({
  plugins: [sluTuning()],
  base: "./",
  server: {
    port: 5173,
    strictPort: false
  },
  build: {
    target: "es2022",
    sourcemap: true,
    rollupOptions: {
      output: {
        // three.js changes far less often than the game, so it gets its own cacheable chunk
        // (except in the one-file playable, which must stay a single chunk).
        manualChunks: mode === "single" ? undefined : (id) => (id.includes("node_modules/three/") ? "three" : undefined)
      }
    }
  }
}));
