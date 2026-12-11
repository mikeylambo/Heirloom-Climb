import { AWAKENINGS, CURSES, CURSE_IDS, TITLES } from "./data/cursesTitles";
import type { SeededRng } from "./rng";
import type {
  AwakeningId,
  CurseId,
  EnemyFamily,
  HeirloomItem,
  ItemEffect,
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
    bearers: item.bearers.map((b) => ({ ...b })),
    traits: (item.traits ?? []).map((t) => ({ ...t })),
    forgings: (item.forgings ?? []).map((f) => ({ ...f }))
  };
}

/** History opens sockets: 1 to start, +1 at 2 bearers, +1 at 4. */
export function traitSockets(item: HeirloomItem): number {
  return 1 + Math.min(2, Math.floor(item.bearers.length / 2));
}

/** The innate effect (if any) followed by every forged trait. */
export function itemEffects(item: HeirloomItem): ItemEffect[] {
  return [...(item.effect ? [item.effect] : []), ...(item.traits ?? [])];
}

/** How much of the gap to a better drop a single reforge closes. */
export const REFORGE_TEMPER_RATE = 0.6;
/** Ceiling on what one reforge can add to a single stat. */
export const REFORGE_MAX_GAIN = 8;

export interface ReforgePreview {
  /** Base stat increases the heirloom would receive. */
  gains: Partial<StatBlock>;
  /** Trait the heirloom would gain or deepen. */
  trait?: ItemEffect;
  deepensTrait: boolean;
  /** Oldest forged trait that would be pushed out of a full heirloom. */
  displaced?: ItemEffect;
  curses: CurseId[];
}

const TRAIT_DEEPEN_STEP = 0.03;

/** Ceiling for a trait deepened by repeated reforging. */
const TRAIT_CAP: Record<ItemEffect["id"], number> = {
  lifesteal: 0.24,
  thorns: 0.45,
  first_strike: 0.8,
  execute: 0.5,
  ward_burst: 0.28,
  hex_touch: 0.24
};

export function previewReforge(target: HeirloomItem, material: HeirloomItem): ReforgePreview {
  const gains: Partial<StatBlock> = {};
  for (const k of STAT_KEYS) {
    const gap = (material.baseStats[k] ?? 0) - (target.baseStats[k] ?? 0);
    if (gap > 0) gains[k] = Math.min(REFORGE_MAX_GAIN, Math.ceil(gap * REFORGE_TEMPER_RATE));
  }
  // A reforge is never a dead pick: weaker material still leaves a small mark.
  if (Object.keys(gains).length === 0 && !material.effect) {
    const best = [...STAT_KEYS].sort((a, b) => (material.baseStats[b] ?? 0) - (material.baseStats[a] ?? 0))[0]!;
    gains[best] = 1;
  }

  const traits = target.traits ?? [];
  const trait = material.effect ? { ...material.effect } : undefined;
  let deepensTrait = false;
  let displaced: ItemEffect | undefined;
  if (trait) {
    const held = itemEffects(target).find((t) => t.id === trait.id);
    if (held) {
      deepensTrait = true;
      trait.value = Number(
        Math.max(held.value, Math.min(TRAIT_CAP[trait.id], Math.max(held.value, trait.value) + TRAIT_DEEPEN_STEP)).toFixed(2)
      );
    } else if (traits.length >= traitSockets(target)) {
      displaced = traits[0];
    }
  }

  return { gains, trait, deepensTrait, displaced, curses: material.curses.map((c) => c.id) };
}

/**
 * Melts a drop into an heirloom. The heirloom keeps its identity and history; it takes the
 * drop's better stats, its trait and its curses. Mutates `target`.
 */
export function reforgeHeirloom(
  target: HeirloomItem,
  material: HeirloomItem,
  by: { heirName: string; generation: number; floor: number }
): ReforgePreview {
  const preview = previewReforge(target, material);

  for (const k of STAT_KEYS) {
    const gain = preview.gains[k];
    if (gain) target.baseStats[k] = (target.baseStats[k] ?? 0) + gain;
  }

  target.traits ??= [];
  const { trait } = preview;
  if (trait) {
    if (preview.deepensTrait) {
      if (target.effect?.id === trait.id) target.effect = trait;
      else target.traits = target.traits.map((t) => (t.id === trait.id ? trait : t));
    } else {
      if (preview.displaced) target.traits.shift();
      target.traits.push(trait);
    }
  }

  for (const curseId of preview.curses) addOrDeepenCurse(target, curseId);

  target.forgings ??= [];
  target.forgings.push({ material: material.baseName, ...by });
  return preview;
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
  // History adds only modest raw stats; most of its weight is behaviour (traits, titles, awakenings).
  const priorBearers = Math.min(item.bearers.length, 10);
  const killTier = Math.min(Math.floor(item.kills / 15), 10);
  const history = priorBearers * 2 + killTier;
  if (item.slot === "weapon") {
    out.pow += history;
    out.vit += priorBearers;
  } else {
    out.vit += history;
    out.def += Math.floor(priorBearers / 2);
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
    itemEffects(item).length * 14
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

function hasEffect(item: HeirloomItem, id: ItemEffect["id"]): boolean {
  return itemEffects(item).some((t) => t.id === id);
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
  if (item.curses.some((c) => c.id === "bloodthirst") || hasEffect(item, "lifesteal")) {
    chosen = "crimson_tithe";
  } else if (item.slot === "relic" || hasEffect(item, "ward_burst") || hasEffect(item, "thorns")) {
    chosen = "aegis_of_ash";
  } else if (item.curses.length >= 2 || item.titles.includes("avenger")) {
    chosen = "oathbreaker";
  } else if (hasEffect(item, "first_strike") || (item.baseStats.crit ?? 0) >= 8) {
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
