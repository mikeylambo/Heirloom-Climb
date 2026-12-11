import { describe, expect, it } from "vitest";
import { createStarterWeapon, generateDropItem } from "../src/sim/data/items";
import { applyLootChoice, commitSuccession, generateHeirCandidates, startRun, STARTING_FORGES } from "../src/sim/dynasty";
import { itemEffects, reforgeHeirloom, traitSockets } from "../src/sim/heirloom";
import { SeededRng } from "../src/sim/rng";
import { generateNodeChoices } from "../src/sim/routes";
import { createFreshDynasty, deserializeDynasty, serializeDynasty } from "../src/sim/save";
import type { HeirloomItem, ItemEffect, LootOption, RouteNode } from "../src/sim/types";

const by = { heirName: "Roland Vane", generation: 1, floor: 3 };

function drop(effect?: ItemEffect, pow = 30): HeirloomItem {
  return { ...createStarterWeapon("drop"), baseName: "Thorned Cleaver", baseStats: { pow }, effect };
}

function lootOption(item: HeirloomItem): LootOption {
  return { id: "x", kind: "item", item, title: item.baseName, subtitle: "", badge: item.slot };
}

function newRun() {
  const rng = new SeededRng(11);
  const save = createFreshDynasty(11);
  const run = startRun(save, generateHeirCandidates(save, rng)[0]!, save.vault[0]!.id, rng);
  return { rng, save, run };
}

describe("Reforging", () => {
  it("never replaces the heirloom, even when the drop is far stronger", () => {
    const { rng, save, run } = newRun();
    const originalId = run.weapon.id;

    applyLootChoice(run, lootOption(drop({ id: "lifesteal", value: 0.14 }, 90)), rng);

    expect(run.weapon.id).toBe(originalId);
    expect(run.weapon.baseName).toBe("Vane Heirloom Blade");
    expect(run.weapon.baseStats.pow).toBeGreaterThan(9);
    expect(run.weapon.forgings).toEqual([expect.objectContaining({ material: "Thorned Cleaver" })]);

    commitSuccession(save, run, "weapon", { brokeCurse: false, fellTo: "Ghoul" }, rng);
    expect(save.vault[0]!.id).toBe(originalId);
    expect(save.vault[0]!.traits).toEqual([{ id: "lifesteal", value: 0.14 }]);
  });

  it("limits traits to the sockets history has opened, pushing out the oldest", () => {
    const blade = createStarterWeapon();
    reforgeHeirloom(blade, drop({ id: "lifesteal", value: 0.14 }), by);
    reforgeHeirloom(blade, drop({ id: "execute", value: 0.3 }), by);
    expect(itemEffects(blade).map((t) => t.id)).toEqual(["execute"]);

    const bearer = { heirId: "h", name: "A", generation: 1, classId: "reaver" as const, deepestFloor: 4 };
    blade.bearers.push(bearer, bearer);
    expect(traitSockets(blade)).toBe(2);
    reforgeHeirloom(blade, drop({ id: "thorns", value: 0.25 }), by);
    expect(itemEffects(blade).map((t) => t.id)).toEqual(["execute", "thorns"]);
  });

  it("deepens a repeated trait up to a cap", () => {
    const blade = createStarterWeapon();
    for (let i = 0; i < 12; i++) reforgeHeirloom(blade, drop({ id: "lifesteal", value: 0.14 }), by);
    expect(itemEffects(blade)).toEqual([{ id: "lifesteal", value: 0.24 }]);
  });

  it("spends a forge charge and stops offering drops when none are left", () => {
    const { rng, run } = newRun();
    for (let i = 0; i < STARTING_FORGES; i++) applyLootChoice(run, lootOption(drop()), rng);
    expect(run.forgesLeft).toBe(0);

    const node: RouteNode = {
      id: "n", floor: 3, biome: "crypt", type: "crypt", label: "", enemyPreview: [], rewardHint: ""
    };
    for (const type of ["crypt", "reliquary"] as const) {
      for (let i = 0; i < 20; i++) {
        const options = generateNodeChoices(rng, run, { ...node, type });
        expect(options.length).toBe(3);
        expect(options.some((o) => o.kind === "item")).toBe(false);
      }
    }
    expect(generateDropItem(rng, 3).forgings).toBeUndefined();
  });

  it("loads a save written before reforging existed", () => {
    const old = createFreshDynasty(5);
    delete old.vault[0]!.traits;
    delete old.vault[0]!.forgings;
    const { save, recovered } = deserializeDynasty(serializeDynasty(old));
    expect(recovered).toBe(false);

    const rng = new SeededRng(5);
    const run = startRun(save, generateHeirCandidates(save, rng)[0]!, save.vault[0]!.id, rng);
    applyLootChoice(run, lootOption(drop({ id: "thorns", value: 0.25 })), rng);
    expect(itemEffects(run.weapon)).toEqual([{ id: "thorns", value: 0.25 }]);
  });
});
