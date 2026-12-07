import { AWAKENINGS, CURSES, CURSE_IDS, TITLES } from "./data/cursesTitles";
import type { SeededRng } from "./rng";
import type {
  AwakeningId,
  CurseId,
  EnemyFamily,
  HeirloomItem,
  StatBlock,
  StatKey,
  TitleId
} from "./types";

const STAT_KEYS: readonly StatKey[] = ["vit", "pow", "spd", "def", "crit", "res"];

export function cloneHeirloom(item: HeirloomItem): HeirloomItem {
  return {
    ...item,
    baseStats: { ...item.baseStats },
    effect: item.effect ? { ...item.effect } : undefined,
    curses: item.curses.map((c) => ({ ...c })),
    titles: [...item.titles],
    killsByFamily: { ...item.killsByFamily },
    bearers: item.bearers.map((b) => ({ ...b }))
  };
}

export function totalCurseTiers(item: HeirloomItem): number {
  let total = 0;
  for (const c of item.curses) total += c.tier;
  return total;
}

export function getBestTitle(item: HeirloomItem): TitleId | undefined {
  let best: TitleId | undefined;
  let bestPrio = -1;
  for (const t of item.titles) {
    const def = TITLES[t];
    if (def && def.priority > bestPrio) {
      bestPrio = def.priority;
      best = t;
    }
  }
  return best;
}

export function getHeirloomDisplayName(item: HeirloomItem): string {
  const core = item.awakenedName ?? item.baseName;
  const best = getBestTitle(item);
  if (!best) return core;
  const label = TITLES[best].label;
  return label.startsWith("of ") ? `${core} ${label}` : `${core}, ${label}`;
}

/**
 * Computes effective stat contribution of an heirloom, combining:
 * - baseStats
 * - Generational Storied scaling (uncapped legacy growth that powers late generations)
 * - Mechanical Title stat bonuses
 * - Curse dark potency bonuses
 * - Sanctified purification bonuses
 * - Awakening bonus
 */
export function computeHeirloomStats(item: HeirloomItem): StatBlock {
  const out: StatBlock = { vit: 0, pow: 0, spd: 0, def: 0, crit: 0, res: 0 };

  for (const k of STAT_KEYS) {
    out[k] += item.baseStats[k] ?? 0;
  }

  // Generational Storied scaling: meaningful cross-generation progression
  const priorBearers = Math.max(0, item.bearers.length);
  if (priorBearers > 0) {
    const mult = 1 + Math.min(priorBearers, 10) * 0.28;
    if (item.slot === "weapon") {
      out.pow = Math.round(out.pow * mult) + priorBearers * 5;
      out.vit += priorBearers * 4;
      out.def += Math.floor(priorBearers * 1.2);
      out.crit += Math.min(priorBearers * 2, 20);
    } else {
      out.vit = Math.round(out.vit * mult) + priorBearers * 5;
      out.def += Math.floor(priorBearers * 1.8);
      out.pow += priorBearers * 4;
    }
  }

  // Kill-experience growth (smooth power curve inside & across runs)
  const killTier = Math.floor(item.kills / 15);
  if (killTier > 0) {
    if (item.slot === "weapon") {
      out.pow += Math.min(killTier * 2, 24);
    } else {
      out.vit += Math.min(killTier * 2, 24);
      out.def += Math.min(Math.floor(killTier * 0.6), 8);
    }
  }

  // Mechanical Title bonuses
  for (const t of item.titles) {
    const def = TITLES[t];
    if (!def) continue;
    out.pow += def.powBonus ?? 0;
    out.vit += def.vitBonus ?? 0;
    out.spd += def.spdBonus ?? 0;
    out.crit += def.critBonus ?? 0;
    out.def += def.defBonus ?? 0;
  }

  // Curse dark potency
  for (const c of item.curses) {
    const tierMult = c.embraced ? c.tier * 1.4 : c.tier;
    if (c.id === "bloodthirst") out.pow += Math.round(5 * tierMult);
    if (c.id === "brittle") {
      out.pow += Math.round(6 * tierMult);
      out.crit += Math.round(4 * tierMult);
    }
    if (c.id === "hunted") out.pow += Math.round(3 * tierMult);
    if (c.id === "hexed") {
      out.pow += Math.round(4 * tierMult);
      out.res += Math.round(3 * tierMult);
    }
    if (c.id === "soulbound") {
      out.vit += Math.round(6 * tierMult);
      out.pow += Math.round(4 * tierMult);
    }
  }

  // Sanctified bonuses (from Shrine / Templar purification)
  if (item.sanctifiedCount > 0) {
    out.vit += item.sanctifiedCount * 3;
    out.pow += item.sanctifiedCount * 3;
    out.def += item.sanctifiedCount * 2;
    out.res += item.sanctifiedCount * 3;
  }

  // Awakening mythic surge
  if (item.awakening) {
    out.pow += 12;
    out.vit += 10;
    out.def += 3;
    out.crit += 8;
  }

  return out;
}

export function heirloomPowerScore(item: HeirloomItem): number {
  const s = computeHeirloomStats(item);
  return (
    s.pow * 3 +
    s.vit * 2.2 +
    s.def * 2.4 +
    s.spd * 2.5 +
    s.crit * 1.1 +
    s.res * 0.8 +
    item.titles.length * 10 +
    (item.awakening ? 40 : 0) +
    (item.effect ? 14 : 0)
  );
}

/** Checks and awards any newly unlocked titles on an heirloom; returns newly added titles. */
export function evaluateHeirloomTitles(
  item: HeirloomItem,
  options: { avengedNemesis?: boolean } = {}
): TitleId[] {
  const gained: TitleId[] = [];
  const grant = (t: TitleId) => {
    if (!item.titles.includes(t)) {
      item.titles.push(t);
      gained.push(t);
    }
  };

  if (item.kills >= 20) grant("bloodied");
  if (item.kills >= 75) grant("storied");
  if (item.kills >= 175) grant("mythic");

  if ((item.killsByFamily.skeleton ?? 0) >= 20) grant("bonebane");
  if ((item.killsByFamily.ghoul ?? 0) >= 20) grant("ghoulsbane");
  if ((item.killsByFamily.wraith ?? 0) >= 20) grant("wraithcutter");
  if ((item.killsByFamily.knight ?? 0) >= 20) grant("knightbreaker");

  if (item.bearers.length >= 2) grant("heirloom_of_vane");
  if (item.bearers.length >= 4) grant("ancestral");
  if (item.bearers.length >= 7) grant("dynastic");

  if (item.bossKills >= 1) grant("bossbane");
  if (options.avengedNemesis) grant("avenger");
  if (item.sanctifiedCount >= 2) grant("sanctified");

  return gained;
}

/** Checks if an heirloom meets Mythic Awakening conditions. */
export function tryAwakenHeirloom(item: HeirloomItem, forceAwaken = false): AwakeningId | null {
  if (item.awakening) return null;

  const hasEmbracedT3 = item.curses.some((c) => c.tier === 3 && c.embraced);
  const qualifies =
    forceAwaken ||
    hasEmbracedT3 ||
    (item.bearers.length >= 3 && item.kills >= 60) ||
    (item.bearers.length >= 2 && item.titles.includes("avenger")) ||
    item.kills >= 100;

  if (!qualifies) return null;

  let chosen: AwakeningId;
  if (item.curses.some((c) => c.id === "bloodthirst") || item.effect?.id === "lifesteal") {
    chosen = "crimson_tithe";
  } else if (item.slot === "relic" || item.effect?.id === "ward_burst" || item.effect?.id === "thorns") {
    chosen = "aegis_of_ash";
  } else if (item.curses.length >= 2 || item.titles.includes("avenger")) {
    chosen = "oathbreaker";
  } else if (item.effect?.id === "first_strike" || (item.baseStats.crit ?? 0) >= 8) {
    chosen = "grave_echo";
  } else {
    chosen = "soul_cleave";
  }

  const def = AWAKENINGS[chosen];
  item.awakening = chosen;
  item.rarity = "awakened";
  item.awakenedName = `${def.prefix} ${item.baseName}`;
  return chosen;
}

export function addOrDeepenCurse(item: HeirloomItem, curseId: CurseId): { curseId: CurseId; tier: 1 | 2 | 3; deepened: boolean } {
  const existing = item.curses.find((c) => c.id === curseId);
  if (existing) {
    if (existing.tier < 3) {
      existing.tier = (existing.tier + 1) as 2 | 3;
      return { curseId, tier: existing.tier, deepened: true };
    }
    return { curseId, tier: 3, deepened: false };
  }
  item.curses.push({ id: curseId, tier: 1 });
  if (item.rarity === "common") item.rarity = "cursed";
  return { curseId, tier: 1, deepened: false };
}

/** Called on Gravestone succession: 35% chance an existing curse deepens by one tier. */
export function maybeDeepenCurseOnSuccession(
  item: HeirloomItem,
  rng: SeededRng
): { curseId: CurseId; tier: 2 | 3 } | null {
  const upgradeable = item.curses.filter((c) => c.tier < 3);
  if (upgradeable.length === 0) return null;
  if (!rng.chance(0.35)) return null;
  const target = rng.pick(upgradeable);
  target.tier = (target.tier + 1) as 2 | 3;
  return { curseId: target.id, tier: target.tier };
}

/** Shrine action: Purifies 1 tier of the strongest curse; Templar grants extra Sanctified power. */
export function purifyHeirloomCurse(
  item: HeirloomItem,
  isTemplar: boolean
): { removedCurse: CurseId; sanctifiedAdded: number; gainedTitles: TitleId[] } | null {
  if (item.curses.length === 0) return null;
  // Prefer highest tier non-embraced curse, else highest tier curse
  const sorted = [...item.curses].sort((a, b) => Number(Boolean(a.embraced)) - Number(Boolean(b.embraced)) || b.tier - a.tier);
  const target = sorted[0]!;
  const removedCurse = target.id;
  const tiersToRemove = isTemplar ? 2 : 1;
  if (target.tier <= tiersToRemove) {
    item.curses = item.curses.filter((c) => c.id !== target.id);
  } else {
    target.tier = (target.tier - tiersToRemove) as 1 | 2;
  }
  const sanctifiedAdded = isTemplar ? 2 : 1;
  item.sanctifiedCount += sanctifiedAdded;
  const gainedTitles = evaluateHeirloomTitles(item);
  return { removedCurse, sanctifiedAdded, gainedTitles };
}

/** Cursed Altar action: Embrace a curse to push it to Tier III and trigger Awakening. */
export function embraceHeirloomCurse(
  item: HeirloomItem,
  rng: SeededRng
): { curseId: CurseId; awakening: AwakeningId | null } {
  let target = item.curses.find((c) => !c.embraced) ?? item.curses[0];
  if (!target) {
    const id = rng.pick(CURSE_IDS);
    target = { id, tier: 2, embraced: true };
    item.curses.push(target);
  } else {
    target.tier = Math.min(3, target.tier + 1) as 2 | 3;
    target.embraced = true;
  }
  if (target.tier === 3) {
    const awakening = tryAwakenHeirloom(item, true);
    return { curseId: target.id, awakening };
  }
  return { curseId: target.id, awakening: null };
}

export function getDamageMultAgainst(item: HeirloomItem, family: EnemyFamily, isBossOrRival: boolean): number {
  let mult = 1;
  for (const t of item.titles) {
    const def = TITLES[t];
    if (!def) continue;
    if (def.vsFamily && def.vsFamily === family) mult += def.vsFamilyMult ?? 0;
    if (isBossOrRival && def.vsBossMult) mult += def.vsBossMult;
  }
  if (isBossOrRival && item.awakening === "oathbreaker") mult += 0.35;
  return mult;
}

export function describeCurseSummary(item: HeirloomItem): string[] {
  return item.curses.map((c) => `${CURSES[c.id].name} ${c.tier === 1 ? "I" : c.tier === 2 ? "II" : "III"}${c.embraced ? " ★" : ""}`);
}
