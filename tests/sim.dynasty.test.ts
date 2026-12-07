import { describe, expect, it } from "vitest";
import {
  availableClasses,
  buyRenownUnlock,
  commitSuccession,
  generateHeirCandidates,
  startRun
} from "../src/sim/dynasty";
import { SeededRng } from "../src/sim/rng";
import { createFreshDynasty, deserializeDynasty, serializeDynasty } from "../src/sim/save";

describe("Dynasty succession, Vault, Unlocks & Save resilience", () => {
  it("tracks Nemesis, Renown, Marriages, Vault pedestals, and Templar unlock", () => {
    const rng = new SeededRng(505);
    const save = createFreshDynasty(505);
    expect(availableClasses(save)).not.toContain("templar");

    const heir = generateHeirCandidates(save, rng)[0]!;
    const run = startRun(save, heir, save.vault[0]!.id, rng);
    run.floor = 5;
    run.kills = 14;

    const succ = commitSuccession(
      save,
      run,
      "weapon",
      {
        brokeCurse: false,
        fellTo: "The Ossuary King",
        killerArchetypeId: "ossuary_king",
        killerIsBoss: true,
        killerIsRival: false
      },
      rng
    );

    expect(succ.renownEarned).toBeGreaterThan(20);
    expect(save.generation).toBe(2);
    expect(save.nemeses.length).toBe(1);
    expect(save.nemeses[0]?.victims).toContain(heir.name);

    // Grant Renown and test unlocks
    save.renown = 300;
    expect(buyRenownUnlock(save, "templar_class")).toBe(true);
    expect(buyRenownUnlock(save, "vault_2")).toBe(true);
    expect(availableClasses(save)).toContain("templar");
    expect(save.vaultCapacity).toBe(2);

    // Marriage biases generation 2 candidates
    const gen2 = generateHeirCandidates(save, rng, "mireborn");
    expect(gen2.some((c) => c.classId === "hexblade")).toBe(true);
    expect(gen2.some((c) => c.inheritedFrom === heir.name)).toBe(true);
  });

  it("advances Dynasty Age on Curse Break and recovers cleanly from corrupted saves", () => {
    const rng = new SeededRng(606);
    const save = createFreshDynasty(606);
    const heir = generateHeirCandidates(save, rng)[0]!;
    const run = startRun(save, heir, save.vault[0]!.id, rng);
    run.floor = 20;
    run.bossesSlain = 4;

    commitSuccession(save, run, "weapon", { brokeCurse: true, fellTo: "Broke the Curse" }, rng);
    expect(save.dynastyAge).toBe(2);
    expect(save.cursesBroken).toBe(1);

    const serialized = serializeDynasty(save);
    const roundtrip = deserializeDynasty(serialized);
    expect(roundtrip.recovered).toBe(false);
    expect(roundtrip.save.dynastyAge).toBe(2);

    const corrupt = deserializeDynasty("{not valid json!!!");
    expect(corrupt.recovered).toBe(true);
    expect(corrupt.save.schemaVersion).toBe(1);
    expect(corrupt.save.vault.length).toBeGreaterThan(0);
  });
});
