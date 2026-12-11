import { describe, expect, it } from "vitest";
import { runBalanceReport } from "../src/sim/headlessSim";

describe("Headless multi-generation balance simulation", () => {
  const smart = runBalanceReport(400, 2026, true);

  it("breaks the curse in roughly 5-8 generations", () => {
    console.info("BALANCE REPORT (smart bot):", JSON.stringify(smart));

    expect(smart.avgGen1Floor).toBeGreaterThanOrEqual(4.5);
    expect(smart.avgGen1Floor).toBeLessThanOrEqual(9);
    expect(smart.clearRate).toBeGreaterThanOrEqual(0.9);
    expect(smart.medianGenerationsToClear).toBeGreaterThanOrEqual(5);
    expect(smart.medianGenerationsToClear).toBeLessThanOrEqual(8);
    expect(smart.awakeningRate).toBeGreaterThanOrEqual(0.2);
  });

  it.each(["first", "always_reforge", "never_reforge"] as const)(
    "rewards thought over the one-line loot rule %s",
    (policy) => {
      const rule = runBalanceReport(400, 2026, true, policy);
      console.info(`BALANCE REPORT (${policy}):`, JSON.stringify(rule));

      // Costs at least one extra heir on average
      expect(rule.avgGenerationsToClear).toBeGreaterThanOrEqual(smart.avgGenerationsToClear + 1);
    }
  );
});
