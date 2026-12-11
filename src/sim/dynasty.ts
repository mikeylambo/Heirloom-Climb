import { CLASSES, CLASS_LIST } from "./data/classes";
import { BLOODLINES, BLOODLINE_IDS, HEIR_FIRST_NAMES, MARRIAGE_HOUSES, RENOWN_UNLOCKS } from "./data/dynasty";
import { createStarterRelic, createStarterWeapon } from "./data/items";
import {
  addOrDeepenCurse,
  cloneHeirloom,
  computeHeirloomStats,
  embraceHeirloomCurse,
  evaluateHeirloomTitles,
  getHeirloomDisplayName,
  maybeDeepenCurseOnSuccession,
  purifyHeirloomCurse,
  reforgeHeirloom,
  tryAwakenHeirloom
} from "./heirloom";
import { generateRouteRows } from "./routes";
import type { SeededRng } from "./rng";
import type {
  ActiveRunState,
  BloodlineId,
  ClassId,
  CurseId,
  DynastySave,
  FallenHeirRecord,
  HeirCandidate,
  HeirloomItem,
  ItemSlot,
  LootOption,
  MarriageHouseId,
  RenownUnlockId,
  StatBlock
} from "./types";

export function availableClasses(save: DynastySave): ClassId[] {
  return CLASS_LIST.filter(
    (c) => !c.requiresUnlock || save.unlocks.includes(c.requiresUnlock)
  ).map((c) => c.id);
}

export function canBuyUnlock(save: DynastySave, id: RenownUnlockId): boolean {
  const def = RENOWN_UNLOCKS.find((u) => u.id === id);
  if (!def) return false;
  if (save.unlocks.includes(id)) return false;
  if (def.requires && !save.unlocks.includes(def.requires)) return false;
  return save.renown >= def.cost;
}

export function buyRenownUnlock(save: DynastySave, id: RenownUnlockId): boolean {
  const def = RENOWN_UNLOCKS.find((u) => u.id === id);
  if (!def || !canBuyUnlock(save, id)) return false;
  save.renown -= def.cost;
  save.unlocks.push(id);
  if (id === "vault_2") save.vaultCapacity = Math.max(save.vaultCapacity, 2);
  if (id === "vault_3") save.vaultCapacity = Math.max(save.vaultCapacity, 3);
  return true;
}

export function generateHeirCandidates(
  save: DynastySave,
  rng: SeededRng,
  marriageHouse?: MarriageHouseId
): HeirCandidate[] {
  const count = save.unlocks.includes("fourth_heir") ? 4 : 3;
  const classes = availableClasses(save);
  const lastHeir = save.roster[save.roster.length - 1];
  const house = marriageHouse ? MARRIAGE_HOUSES[marriageHouse] : undefined;

  const usedNames = new Set<string>();
  const candidates: HeirCandidate[] = [];

  for (let i = 0; i < count; i++) {
    let classId: ClassId;
    if (house && i < 2) {
      const validFavored = house.favoredClasses.filter((c) => classes.includes(c));
      classId = validFavored.length > 0 ? rng.pick(validFavored) : rng.pick(classes);
    } else if (i < classes.length && save.generation === 1) {
      // Gen 1 guarantees distinct starter classes for clear comparison
      classId = classes[i]!;
    } else {
      classId = rng.pick(classes);
    }

    let bloodline: BloodlineId;
    let inheritedFrom: string | undefined;
    if (lastHeir && (i === 0 || rng.chance(0.45))) {
      bloodline = lastHeir.bloodline;
      inheritedFrom = lastHeir.name;
    } else if (house && rng.chance(0.55)) {
      bloodline = house.favoredBloodline;
    } else {
      bloodline = rng.pick(BLOODLINE_IDS);
    }

    const namePool = HEIR_FIRST_NAMES.filter((n) => !usedNames.has(n));
    const firstName = rng.pick(namePool.length > 0 ? namePool : HEIR_FIRST_NAMES);
    usedNames.add(firstName);

    const cBase = CLASSES[classId].baseStats;
    const bStats = BLOODLINES[bloodline].stats;
    const baseStats: StatBlock = {
      vit: cBase.vit + (bStats.vit ?? 0) + rng.int(-1, 2),
      pow: cBase.pow + (bStats.pow ?? 0) + rng.int(-1, 2),
      spd: cBase.spd + (bStats.spd ?? 0) + rng.int(-1, 1),
      def: cBase.def + (bStats.def ?? 0) + rng.int(0, 1),
      crit: cBase.crit + (bStats.crit ?? 0) + rng.int(-1, 2),
      res: cBase.res + (bStats.res ?? 0) + rng.int(-1, 2)
    };

    candidates.push({
      id: `heir-g${save.generation}-${i}-${rng.int(100, 999)}`,
      name: `${firstName} Vane`,
      generation: save.generation,
      classId,
      bloodline,
      inheritedFrom,
      parentId: lastHeir?.id,
      spouseHouse: marriageHouse,
      baseStats
    });
  }

  return candidates;
}

export function computeEffectiveHeroStats(run: Pick<ActiveRunState, "heir" | "weapon" | "relic" | "charms">): StatBlock {
  const w = computeHeirloomStats(run.weapon);
  const r = computeHeirloomStats(run.relic);
  const out: StatBlock = {
    vit: run.heir.baseStats.vit + w.vit + r.vit,
    pow: run.heir.baseStats.pow + w.pow + r.pow,
    spd: run.heir.baseStats.spd + w.spd + r.spd,
    def: run.heir.baseStats.def + w.def + r.def,
    crit: run.heir.baseStats.crit + w.crit + r.crit,
    res: run.heir.baseStats.res + w.res + r.res
  };
  for (const charm of run.charms) {
    if (!charm.stats) continue;
    out.vit += charm.stats.vit ?? 0;
    out.pow += charm.stats.pow ?? 0;
    out.spd += charm.stats.spd ?? 0;
    out.def += charm.stats.def ?? 0;
    out.crit += charm.stats.crit ?? 0;
    out.res += charm.stats.res ?? 0;
  }
  out.spd = Math.max(4, out.spd);
  out.def = Math.max(0, out.def);
  out.crit = Math.max(2, Math.min(85, out.crit));
  return out;
}

export function computeHeroMaxHp(stats: StatBlock): number {
  return Math.max(60, Math.round(105 + stats.vit * 9));
}

/** Reforges each heir starts with; every boss slain grants one more. */
export const STARTING_FORGES = 2;

export function startRun(
  save: DynastySave,
  heir: HeirCandidate,
  selectedVaultItemId: string | undefined,
  rng: SeededRng
): ActiveRunState {
  const vaultItem =
    save.vault.find((v) => v.id === selectedVaultItemId) ?? save.vault[0] ?? createStarterWeapon();
  const carried = cloneHeirloom(vaultItem);

  const hasSignet = save.unlocks.includes("vane_signet");
  const weapon = carried.slot === "weapon" ? carried : createStarterWeapon(`run-w-${rng.int(100, 999)}`);
  const relic = carried.slot === "relic" ? carried : createStarterRelic(hasSignet, `run-r-${rng.int(100, 999)}`);

  const tempRun = { heir, weapon, relic, charms: [] };
  const stats = computeEffectiveHeroStats(tempRun);
  const maxHp = computeHeroMaxHp(stats);

  return {
    heir,
    weapon,
    relic,
    charms: [],
    floor: 1,
    biome: "crypt",
    stance: "steady",
    hp: maxHp,
    maxHp,
    kills: 0,
    bossesSlain: 0,
    routeMap: generateRouteRows(rng, 1, 3),
    rivalSpawned: false,
    forgesLeft: STARTING_FORGES,
    sourceVaultId: vaultItem.id
  };
}

export function refreshRunMaxHp(run: ActiveRunState): void {
  const stats = computeEffectiveHeroStats(run);
  const nextMax = computeHeroMaxHp(stats);
  const delta = nextMax - run.maxHp;
  run.maxHp = nextMax;
  if (delta > 0) run.hp = Math.min(nextMax, run.hp + delta);
  run.hp = Math.min(run.maxHp, Math.max(1, run.hp));
}

export function applyLootChoice(
  run: ActiveRunState,
  option: LootOption,
  rng: SeededRng
): { summary: string; awakened?: string } {
  let summary = "";
  let awakened: string | undefined;

  if (option.kind === "item" && option.item && run.forgesLeft > 0) {
    run.forgesLeft -= 1;
    const target = option.item.slot === "weapon" ? run.weapon : run.relic;
    reforgeHeirloom(target, option.item, {
      heirName: run.heir.name,
      generation: run.heir.generation,
      floor: run.floor
    });
    refreshRunMaxHp(run);
    summary = `Reforged ${option.item.baseName} into ${getHeirloomDisplayName(target)}.`;
  } else if (option.kind === "charm" && option.charm) {
    if (run.charms.length >= 3) run.charms.shift();
    run.charms.push(option.charm);
    refreshRunMaxHp(run);
    summary = `Attuned ${option.charm.name}.`;
  } else if (option.kind === "dark_pact" && option.curseToAdd) {
    const target = option.targetSlot === "relic" ? run.relic : run.weapon;
    if (target.slot === "weapon") {
      target.baseStats.pow = (target.baseStats.pow ?? 0) + 6;
    } else {
      target.baseStats.vit = (target.baseStats.vit ?? 0) + 8;
    }
    const res = addOrDeepenCurse(target, option.curseToAdd);
    refreshRunMaxHp(run);
    summary = `Dark Pact forged on ${target.baseName} (${res.curseId} ${res.tier}).`;
  } else if (option.kind === "purify") {
    const target = option.targetSlot === "relic" ? run.relic : run.weapon;
    const res = purifyHeirloomCurse(target, run.heir.classId === "templar");
    refreshRunMaxHp(run);
    summary = res
      ? `Purified ${res.removedCurse} from ${target.baseName} (+${res.sanctifiedAdded} Sanctified).`
      : `The shrine blesses ${target.baseName}.`;
  } else if (option.kind === "embrace") {
    const target = option.targetSlot === "relic" ? run.relic : run.weapon;
    const res = embraceHeirloomCurse(target, rng);
    refreshRunMaxHp(run);
    if (res.awakening) {
      awakened = getHeirloomDisplayName(target);
      summary = `Embraced darkness — ${awakened} AWAKENED!`;
    } else {
      summary = `Embraced ${res.curseId} on ${target.baseName}.`;
    }
  } else if (option.kind === "heal") {
    const amount = Math.round(run.maxHp * 0.55);
    run.hp = Math.min(run.maxHp, run.hp + amount);
    summary = `Restored ${amount} HP at the Shrine.`;
  } else {
    const amount = Math.round(run.maxHp * 0.15);
    run.hp = Math.min(run.maxHp, run.hp + amount);
    summary = `Tempered current gear (+${amount} HP).`;
  }

  return { summary, awakened };
}

export function healBetweenFloors(run: ActiveRunState, beforeBoss: boolean): number {
  const bloodHeal = BLOODLINES[run.heir.bloodline].healBonus ?? 0;
  const charmHeal = run.charms.reduce((s, c) => s + (c.healPerFloor ?? 0), 0);
  const hexTiers =
    run.weapon.curses.reduce((s, c) => s + (c.id === "hexed" ? c.tier : 0), 0) +
    run.relic.curses.reduce((s, c) => s + (c.id === "hexed" ? c.tier : 0), 0);
  const hexPenalty = Math.max(0.45, 1 - hexTiers * 0.08);
  const baseRate = (beforeBoss ? 0.55 : 0.34) + bloodHeal + charmHeal;
  const amount = Math.round(run.maxHp * baseRate * hexPenalty);
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return amount;
}

export interface SuccessionResult {
  passedItem: HeirloomItem;
  deepenedCurse: { curseId: CurseId; tier: 2 | 3 } | null;
  newTitles: string[];
  awakenedName?: string;
  renownEarned: number;
  record: FallenHeirRecord;
}

/**
 * Finalizes an heir's run (either on death or on Curse-Break victory), passing the chosen
 * heirloom into Vane Hall's Vault, deepening curses, recording lineage, and updating Nemeses.
 */
export function commitSuccession(
  save: DynastySave,
  run: ActiveRunState,
  chosenSlot: ItemSlot,
  outcome: {
    brokeCurse: boolean;
    fellTo: string;
    killerArchetypeId?: string;
    killerIsBoss?: boolean;
    killerIsRival?: boolean;
  },
  rng: SeededRng
): SuccessionResult {
  const chosen = cloneHeirloom(chosenSlot === "weapon" ? run.weapon : run.relic);

  chosen.bearers.push({
    heirId: run.heir.id,
    name: run.heir.name,
    generation: run.heir.generation,
    classId: run.heir.classId,
    deepestFloor: run.floor,
    fellTo: outcome.brokeCurse ? undefined : outcome.fellTo
  });

  const deepenedCurse = outcome.brokeCurse ? null : maybeDeepenCurseOnSuccession(chosen, rng);
  const newTitles = evaluateHeirloomTitles(chosen);
  const awakenedId = tryAwakenHeirloom(chosen);
  const awakenedName = awakenedId ? getHeirloomDisplayName(chosen) : undefined;

  const huntedTiers =
    run.weapon.curses.reduce((s, c) => s + (c.id === "hunted" ? c.tier : 0), 0) +
    run.relic.curses.reduce((s, c) => s + (c.id === "hunted" ? c.tier : 0), 0);
  const renownMult = 1 + huntedTiers * 0.25;
  const rawRenown = run.floor * 3 + run.kills + run.bossesSlain * 12 + (outcome.brokeCurse ? 60 : 0);
  const renownEarned = Math.round(rawRenown * renownMult);

  save.renown += renownEarned;
  save.deepestFloor = Math.max(save.deepestFloor, run.floor);
  save.generation += 1;

  if (outcome.brokeCurse) {
    save.cursesBroken += 1;
    save.dynastyAge += 1;
  }

  // Update Vault: replace source item if capacity reached, or append if space available
  const existingIdx = save.vault.findIndex((v) => v.id === chosen.id || v.id === run.sourceVaultId);
  if (save.vault.length < save.vaultCapacity && existingIdx >= 0 && save.vault[existingIdx]!.id !== chosen.id) {
    // Player brought item A and passed on a brand new item B while Vault has free pedestal!
    save.vault.push(chosen);
  } else if (existingIdx >= 0) {
    save.vault[existingIdx] = chosen;
  } else if (save.vault.length < save.vaultCapacity) {
    save.vault.push(chosen);
  } else {
    save.vault[0] = chosen;
  }

  // Track Boss Nemesis or House Morrow Rival if heir fell to one
  if (!outcome.brokeCurse && outcome.killerArchetypeId && (outcome.killerIsBoss || outcome.killerIsRival)) {
    const existing = save.nemeses.find((n) => n.enemyId === outcome.killerArchetypeId);
    if (existing) {
      existing.kills += 1;
      existing.victims.push(run.heir.name);
      existing.victimIds.push(run.heir.id);
    } else {
      save.nemeses.push({
        id: `nem-${outcome.killerArchetypeId}`,
        name: outcome.fellTo,
        enemyId: outcome.killerArchetypeId,
        isRival: Boolean(outcome.killerIsRival),
        kills: 1,
        victims: [run.heir.name],
        victimIds: [run.heir.id],
        taunt: outcome.killerIsRival
          ? `Remember ${run.heir.name}? House Morrow remembers.`
          : `I still hold ${run.heir.name}'s last breath.`
      });
    }
  }

  const record: FallenHeirRecord = {
    id: run.heir.id,
    name: run.heir.name,
    generation: run.heir.generation,
    classId: run.heir.classId,
    bloodline: run.heir.bloodline,
    inheritedFrom: run.heir.inheritedFrom,
    parentId: run.heir.parentId,
    spouseHouse: run.heir.spouseHouse,
    deepestFloor: run.floor,
    kills: run.kills,
    fellTo: outcome.brokeCurse ? "Broke the Curse" : outcome.fellTo,
    brokeCurse: outcome.brokeCurse,
    heirloomPassedId: chosen.id,
    heirloomPassedName: getHeirloomDisplayName(chosen),
    renownEarned
  };
  save.roster.push(record);
  save.seed = rng.currentSeed;

  return {
    passedItem: chosen,
    deepenedCurse,
    newTitles,
    awakenedName,
    renownEarned,
    record
  };
}
