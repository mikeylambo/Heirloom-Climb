import { describe, expect, it } from "vitest";
import { FeelDirector } from "@slu/web-shell/feel";
import { applyMotion } from "../src/stage/motion";

/** Steps the real feel director at 60 fps and reports how long the simulation stayed frozen and how far the screen moved. */
function play(reduced: boolean, speed: number, act: (feel: FeelDirector) => void) {
  const feel = new FeelDirector();
  applyMotion(feel, { reduced, speed });
  act(feel);
  let frozenMs = 0;
  let shake = 0;
  for (let i = 0; i < 120; i++) {
    const step = feel.step(1 / 60);
    if (step.simDt === 0) frozenMs += 1000 / 60;
    shake = Math.max(shake, Math.hypot(feel.shake.offset.x, feel.shake.offset.y) * feel.shake.scale);
  }
  return { frozenMs, shake };
}

describe("motion", () => {
  it("shortens hit-stop with fight speed so 2x and 3x stay that fast", () => {
    const hold = (speed: number) => play(false, speed, (f) => f.hitstop(120)).frozenMs;
    expect(hold(1)).toBeGreaterThanOrEqual(100);
    expect(hold(2)).toBeLessThan(hold(1) * 0.65);
    expect(hold(3)).toBeLessThan(hold(1) * 0.45);
    expect(hold(3)).toBeGreaterThan(0);
  });

  it("turns off shake and hit-stop entirely with reduced motion, at every speed", () => {
    for (const speed of [1, 2, 3]) {
      const full = play(false, speed, (f) => { f.addTrauma(0.6); f.hitstop(120); });
      const calm = play(true, speed, (f) => { f.addTrauma(0.6); f.hitstop(120); f.impact("hit.heavy"); f.impact("hit.kill"); });
      expect(full.shake).toBeGreaterThan(0);
      expect(full.frozenMs).toBeGreaterThan(0);
      expect(calm).toEqual({ frozenMs: 0, shake: 0 });
    }
  });
});
