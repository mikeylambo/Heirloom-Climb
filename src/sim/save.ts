import { createStarterWeapon } from "./data/items";
import type { DynastySave } from "./types";

export const SAVE_STORAGE_KEY = "heirloom_climb_dynasty_v1";

export function createFreshDynasty(seed = Date.now() >>> 0): DynastySave {
  return {
    schemaVersion: 1,
    dynastyAge: 1,
    cursesBroken: 0,
    generation: 1,
    deepestFloor: 0,
    renown: 0,
    unlocks: [],
    vault: [createStarterWeapon("vane-ancestral-1")],
    vaultCapacity: 1,
    roster: [],
    nemeses: [],
    seenTips: [],
    seed: seed >>> 0 || 1337
  };
}

export function serializeDynasty(save: DynastySave): string {
  return JSON.stringify(save);
}

/**
 * Validates and migrates persisted dynasty JSON.
 * Guarantees a playable DynastySave even on corrupted, truncated, or older payloads.
 */
export function deserializeDynasty(raw: string | null | undefined, fallbackSeed = Date.now() >>> 0): {
  save: DynastySave;
  recovered: boolean;
} {
  if (!raw || typeof raw !== "string") {
    return { save: createFreshDynasty(fallbackSeed), recovered: false };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<DynastySave> | null;
    if (!parsed || typeof parsed !== "object") {
      return { save: createFreshDynasty(fallbackSeed), recovered: true };
    }

    const base = createFreshDynasty(typeof parsed.seed === "number" ? parsed.seed : fallbackSeed);
    const vault = Array.isArray(parsed.vault) && parsed.vault.length > 0
      ? parsed.vault.filter((it) => it && typeof it === "object" && typeof it.id === "string" && typeof it.baseName === "string")
      : base.vault;

    const unlocks = Array.isArray(parsed.unlocks) ? parsed.unlocks : [];
    const vaultCap = unlocks.includes("vault_3") ? 3 : unlocks.includes("vault_2") ? 2 : 1;

    const save: DynastySave = {
      schemaVersion: 1,
      dynastyAge: typeof parsed.dynastyAge === "number" && parsed.dynastyAge >= 1 ? Math.floor(parsed.dynastyAge) : 1,
      cursesBroken: typeof parsed.cursesBroken === "number" && parsed.cursesBroken >= 0 ? Math.floor(parsed.cursesBroken) : 0,
      generation: typeof parsed.generation === "number" && parsed.generation >= 1 ? Math.floor(parsed.generation) : 1,
      deepestFloor: typeof parsed.deepestFloor === "number" && parsed.deepestFloor >= 0 ? Math.floor(parsed.deepestFloor) : 0,
      renown: typeof parsed.renown === "number" && parsed.renown >= 0 ? Math.floor(parsed.renown) : 0,
      unlocks,
      vault: vault.length > 0 ? vault : base.vault,
      vaultCapacity: Math.max(vaultCap, typeof parsed.vaultCapacity === "number" ? parsed.vaultCapacity : 1),
      roster: Array.isArray(parsed.roster) ? parsed.roster : [],
      nemeses: Array.isArray(parsed.nemeses) ? parsed.nemeses : [],
      lastMarriageHouse: parsed.lastMarriageHouse,
      seenTips: Array.isArray(parsed.seenTips) ? parsed.seenTips : [],
      seed: typeof parsed.seed === "number" ? parsed.seed >>> 0 : base.seed
    };

    return { save, recovered: false };
  } catch {
    return { save: createFreshDynasty(fallbackSeed), recovered: true };
  }
}
