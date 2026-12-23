import "./ui/theme.css";
import { guardGamepads } from "./platform/gamepadGuard";
import { loadTuningCanon } from "@slu/web-shell/tuning";
import { GameController } from "./game/GameController";
import { preloadPainted } from "./art/figures/painted";

async function main() {
  guardGamepads();
  // Load any saved canon tuning JSON from tuning/*.json
  loadTuningCanon(import.meta.glob("/tuning/*.json", { eager: true }));

  // painted figures load before the first portrait or fight is drawn
  await preloadPainted();

  const canvases = {
    ink: document.getElementById("stage-ink") as HTMLCanvasElement,
    glass: document.getElementById("stage-glass") as HTMLCanvasElement
  };
  const overheadRoot = document.getElementById("overhead-layer") as HTMLElement;
  const floatingRoot = document.getElementById("floating-layer") as HTMLElement;
  const uiRoot = document.getElementById("ui") as HTMLElement;

  const controller = await GameController.boot(canvases, overheadRoot, floatingRoot, uiRoot);

  // Dev live tuning panel when opened with ?tune (SLU Web Shell built-in)
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("tune")) {
    const { mountTuningPanel } = await import("@slu/web-shell/tuning/panel");
    mountTuningPanel({ startOpen: true });
  }

  // Expose debug handle on window in dev mode for Playwright/E2E or inspection
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__HEIRLOOM_CLIMB__ = controller;
  }
}

void main();
