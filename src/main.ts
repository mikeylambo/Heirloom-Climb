import "./ui/ffTheme.css";
import { loadTuningCanon } from "@slu/web-shell/tuning";
import { GameController } from "./game/GameController";

async function main() {
  // Load any saved canon tuning JSON from tuning/*.json
  loadTuningCanon(import.meta.glob("/tuning/*.json", { eager: true }));

  const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
  const overheadRoot = document.getElementById("overhead-layer") as HTMLElement;
  const floatingRoot = document.getElementById("floating-layer") as HTMLElement;
  const uiRoot = document.getElementById("ui") as HTMLElement;

  const controller = await GameController.boot(canvas, overheadRoot, floatingRoot, uiRoot);

  // Dev live tuning panel when opened with ?tune (SLU Web Shell built-in)
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("tune")) {
    const { mountTuningPanel } = await import("@slu/web-shell/tuning/panel");
    mountTuningPanel({
      startOpen: true,
      resolveColor: (v) => controller.stage.look.palette.resolve(v),
      colorTokens: () => controller.stage.look.palette.tokens()
    });
  }

  // Expose debug handle on window in dev mode for Playwright/E2E or inspection
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__HEIRLOOM_CLIMB__ = controller;
  }
}

void main();
