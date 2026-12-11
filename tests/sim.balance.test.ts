import { describe, expect, it } from "vitest";
import { LAZY, report } from "../src/sim/bot";

describe("balance", () => {
  const thoughtful = report(40, 9000, { policy: "smart" });

  it("lets thoughtful play break the curse in a reasonable number of heirs", () => {
    expect(thoughtful.winRate).toBeGreaterThan(0.9);
    expect(thoughtful.medianGenerations).toBeGreaterThanOrEqual(3);
    expect(thoughtful.medianGenerations).toBeLessThanOrEqual(10);
    expect(thoughtful.secondsPerFight).toBeLessThan(14);
  }, 120_000);

  it.each(LAZY)("does not reward the %s habit", (policy) => {
    const lazy = report(120, 9000, { policy });
    expect(lazy.winRate).toBeLessThan(0.55);
    expect(lazy.medianGenerations).toBeGreaterThan(thoughtful.medianGenerations * 1.5);
  }, 60_000);
});
