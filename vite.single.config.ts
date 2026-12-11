import { defineConfig, mergeConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import base from "./vite.config";

/** One self-contained HTML file for sharing a playable build: `npm run build:single` writes dist-single/index.html. */
export default mergeConfig(base, defineConfig({ plugins: [viteSingleFile()], build: { outDir: "dist-single", sourcemap: false } }));
