import { describe, expect, it } from "vitest";
import { runBalanceReport } from "../src/sim/headlessSim";

describe("Headless multi-generation balance simulation", () => {
  it("breaks the curse in roughly 4-9 generations with no Floor 7-8 wall", () => {
    const report = runBalanceReport(120, 2026, true);
    console.info("BALANCE REPORT (smart bot, 120 houses):", JSON.stringify(report));

    // Must not clear on Gen 1 trivially and must reliably clear across 4-8 generations
    expect(report.avgGen1Floor).toBeGreaterThanOrEqual(4);
    expect(report.avgGen1Floor).toBeLessThanOrEqual(11);
    expect(report.clearRate).toBeGreaterThanOrEqual(0.8);
    expect(report.medianGenerationsToClear).toBeGreaterThanOrEqual(4);
    expect(report.medianGenerationsToClear).toBeLessThanOrEqual(9);
    expect(report.awakeningRate).toBeGreaterThanOrEqual(0.2);
  });
});
