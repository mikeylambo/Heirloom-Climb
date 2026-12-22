/**
 * Builds one self-contained HTML file for sharing a playable build, with no extra dependency:
 * Vite builds with every asset inlined and one JS chunk, then the script and stylesheet are folded into index.html.
 * Run: npm run build:single  →  dist-single/index.html
 */
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";

const out = "dist-single";
await build({
  mode: "single",
  logLevel: "warn",
  build: {
    outDir: out,
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});

const html = join(out, "index.html");
let page = readFileSync(html, "utf8");
const assets = join(out, "assets");
// Inline text so `</script>` inside a bundle cannot close the tag early.
const safe = (code) => code.replace(/<\/script/gi, "<\\/script");
page = page.replace(/<script type="module" crossorigin src="\.\/assets\/([^"]+)"><\/script>/g, (_, file) =>
  `<script type="module">${safe(readFileSync(join(assets, file), "utf8"))}</script>`
);
page = page.replace(/<link rel="stylesheet" crossorigin href="\.\/assets\/([^"]+)">/g, (_, file) =>
  `<style>${readFileSync(join(assets, file), "utf8")}</style>`
);
page = page.replace(/<link rel="modulepreload"[^>]*>/g, "");
if (/\.\/assets\//.test(page)) throw new Error("single-file: an asset reference was left un-inlined");
writeFileSync(html, page);
for (const f of readdirSync(assets)) rmSync(join(assets, f));
rmSync(assets, { recursive: true });
console.log(`single-file: ${html} (${Math.round(page.length / 1024)} KB)`);
