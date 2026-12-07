import type { HeirloomItem, ItemEffectId, ItemSlot, RunCharm, StatBlock } from "../types";
import type { SeededRng } from "../rng";
import { CURSE_IDS } from "./cursesTitles";

export interface ItemTemplate {
  baseName: string;
  slot: ItemSlot;
  icon: string;
  stats: Partial<StatBlock>;
  preferredEffect?: ItemEffectId;
}

export const WEAPON_TEMPLATES: readonly ItemTemplate[] = [
  { baseName: "Vane Arming Sword", slot: "weapon", icon: "sword", stats: { pow: 8, crit: 4 } },
  { baseName: "Thorned Cleaver", slot: "weapon", icon: "axe", stats: { pow: 11, vit: 2 }, preferredEffect: "lifesteal" },
  { baseName: "Silvered Rapier", slot: "weapon", icon: "rapier", stats: { pow: 7, spd: 4, crit: 9 }, preferredEffect: "first_strike" },
  { baseName: "Crypt Halberd", slot: "weapon", icon: "halberd", stats: { pow: 10, def: 3 }, preferredEffect: "execute" },
  { baseName: "Censer Flail", slot: "weapon", icon: "mace", stats: { pow: 9, res: 5 }, preferredEffect: "hex_touch" },
  { baseName: "Gravewyrm Fang", slot: "weapon", icon: "dagger", stats: { pow: 9, spd: 3, crit: 10 }, preferredEffect: "lifesteal" },
  { baseName: "Ironbound Greatsword", slot: "weapon", icon: "greatsword", stats: { pow: 13, def: 2, spd: -1 }, preferredEffect: "execute" }
];

export const RELIC_TEMPLATES: readonly ItemTemplate[] = [
  { baseName: "Saint's Locket", slot: "relic", icon: "locket", stats: { vit: 10, res: 4 }, preferredEffect: "ward_burst" },
  { baseName: "Spiked Pauldron", slot: "relic", icon: "shield", stats: { vit: 7, def: 5 }, preferredEffect: "thorns" },
  { baseName: "Quicksilver Hourglass", slot: "relic", icon: "hourglass", stats: { spd: 5, crit: 6 }, preferredEffect: "first_strike" },
  { baseName: "Ossuary Chalice", slot: "relic", icon: "chalice", stats: { vit: 8, pow: 4 }, preferredEffect: "lifesteal" },
  { baseName: "Warden's Signet", slot: "relic", icon: "ring", stats: { vit: 6, def: 4, res: 4 }, preferredEffect: "thorns" },
  { baseName: "Veiled Lantern", slot: "relic", icon: "lantern", stats: { pow: 5, crit: 7, res: 5 }, preferredEffect: "hex_touch" }
];

export const LEGENDARY_TEMPLATES: readonly ItemTemplate[] = [
  { baseName: "Sorrowfang", slot: "weapon", icon: "greatsword", stats: { pow: 17, crit: 12, spd: 3 }, preferredEffect: "lifesteal" },
  { baseName: "Requiem", slot: "weapon", icon: "rapier", stats: { pow: 15, spd: 6, crit: 16 }, preferredEffect: "first_strike" },
  { baseName: "Oathkeeper's Edge", slot: "weapon", icon: "halberd", stats: { pow: 16, def: 6, vit: 6 }, preferredEffect: "execute" },
  { baseName: "The Black Lantern", slot: "relic", icon: "lantern", stats: { vit: 14, pow: 8, res: 10 }, preferredEffect: "hex_touch" },
  { baseName: "Crown of the First Vane", slot: "relic", icon: "crown", stats: { vit: 16, def: 7, crit: 8 }, preferredEffect: "ward_burst" },
  { baseName: "Heartthorn Aegis", slot: "relic", icon: "shield", stats: { vit: 15, def: 9 }, preferredEffect: "thorns" }
];

export const RUN_CHARMS: readonly RunCharm[] = [
  {
    id: "vampiric_fang",
    name: "Vampiric Fang",
    icon: "fang",
    summary: "+14% Lifesteal on all attacks.",
    effect: { id: "lifesteal", value: 0.14 }
  },
  {
    id: "iron_brambles",
    name: "Iron Brambles",
    icon: "thorns",
    summary: "+28% Thorns & +3 DEF.",
    stats: { def: 3 },
    effect: { id: "thorns", value: 0.28 }
  },
  {
    id: "quicksilver_vial",
    name: "Quicksilver Vial",
    icon: "vial",
    summary: "+3 SPD & start fights at +30% ATB.",
    stats: { spd: 3 },
    atbStartBonus: 0.3
  },
  {
    id: "martyrs_coin",
    name: "Martyr's Coin",
    icon: "coin",
    summary: "+35% POW while below 50% HP.",
    lowHpPowBonus: 0.35
  },
  {
    id: "hex_idol",
    name: "Hex Idol",
    icon: "idol",
    summary: "+15% POW per active Curse Tier.",
    cursePowBonus: 0.15,
    stats: { res: 4 }
  },
  {
    id: "executioners_seal",
    name: "Executioner's Seal",
    icon: "seal",
    summary: "+35% damage vs foes under 35% HP.",
    effect: { id: "execute", value: 0.35 },
    stats: { crit: 6 }
  },
  {
    id: "pilgrims_flask",
    name: "Pilgrim's Flask",
    icon: "flask",
    summary: "Restore +14% extra HP between floors & +5 VIT.",
    stats: { vit: 5 },
    healPerFloor: 0.14
  },
  {
    id: "duelists_glove",
    name: "Duelist's Glove",
    icon: "glove",
    summary: "Opening strike deals +55% damage & +8% CRIT.",
    stats: { crit: 8 },
    effect: { id: "first_strike", value: 0.55 }
  },
  {
    id: "ashen_censer",
    name: "Ashen Censer",
    icon: "censer",
    summary: "Hits inflict Hex (+15% dmg taken) & +4 POW.",
    stats: { pow: 4 },
    effect: { id: "hex_touch", value: 0.15 }
  },
  {
    id: "crypt_ward",
    name: "Crypt Ward",
    icon: "ward",
    summary: "Start every battle with 18% max HP Guard.",
    effect: { id: "ward_burst", value: 0.18 },
    stats: { def: 3 }
  }
];

export const EFFECT_LABELS: Record<ItemEffectId, (v: number) => string> = {
  lifesteal: (v) => `Lifesteal ${Math.round(v * 100)}%`,
  thorns: (v) => `Thorns ${Math.round(v * 100)}%`,
  first_strike: (v) => `First Strike +${Math.round(v * 100)}%`,
  execute: (v) => `Execute +${Math.round(v * 100)}%`,
  ward_burst: (v) => `Start Guard ${Math.round(v * 100)}%`,
  hex_touch: (v) => `Hex Touch +${Math.round(v * 100)}%`
};

function emptyFamilyKills() {
  return { skeleton: 0, ghoul: 0, wraith: 0, knight: 0, drowned: 0, boss: 0 };
}

export function createStarterWeapon(id = "starter-vane-blade"): HeirloomItem {
  return {
    id,
    baseName: "Vane Heirloom Blade",
    slot: "weapon",
    rarity: "common",
    icon: "sword",
    baseStats: { pow: 9, crit: 5 },
    curses: [],
    sanctifiedCount: 0,
    titles: [],
    kills: 0,
    killsByFamily: emptyFamilyKills(),
    bossKills: 0,
    bearers: []
  };
}

export function createStarterRelic(hasVaneSignet: boolean, id = "starter-relic"): HeirloomItem {
  if (hasVaneSignet) {
    return {
      id,
      baseName: "Vane Signet",
      slot: "relic",
      rarity: "rare",
      icon: "ring",
      baseStats: { vit: 7, pow: 3, def: 2 },
      effect: { id: "ward_burst", value: 0.14 },
      curses: [],
      sanctifiedCount: 0,
      titles: [],
      kills: 0,
      killsByFamily: emptyFamilyKills(),
      bossKills: 0,
      bearers: []
    };
  }
  return {
    id,
    baseName: "Mother's Ribbon",
    slot: "relic",
    rarity: "common",
    icon: "locket",
    baseStats: { vit: 4, res: 2 },
    curses: [],
    sanctifiedCount: 0,
    titles: [],
    kills: 0,
    killsByFamily: emptyFamilyKills(),
    bossKills: 0,
    bearers: []
  };
}

let itemSeq = 1;

export function generateDropItem(
  rng: SeededRng,
  floor: number,
  options: { forceCursed?: boolean; forceLegendary?: boolean; bossBonus?: boolean; slot?: ItemSlot; luckBonus?: number } = {}
): HeirloomItem {
  const legChance = (options.bossBonus ? 0.16 : 0.05) + (options.luckBonus ?? 0) * 0.04;
  const isLegendary = options.forceLegendary || (!options.forceCursed && rng.chance(legChance));
  const isCursed = !isLegendary && (options.forceCursed || rng.chance(0.32));

  let template: ItemTemplate;
  if (isLegendary) {
    const pool = options.slot ? LEGENDARY_TEMPLATES.filter((t) => t.slot === options.slot) : LEGENDARY_TEMPLATES;
    template = rng.pick(pool);
  } else {
    const slot: ItemSlot = options.slot ?? (rng.chance(0.58) ? "weapon" : "relic");
    template = rng.pick(slot === "weapon" ? WEAPON_TEMPLATES : RELIC_TEMPLATES);
  }

  const floorScale = 1 + (floor - 1) * 0.085;
  const rarityScale = isLegendary ? 1.45 : isCursed ? 1.32 : 1;
  const scaled: Partial<StatBlock> = {};
  for (const [k, v] of Object.entries(template.stats) as [keyof StatBlock, number][]) {
    scaled[k] = v < 0 ? v : Math.max(1, Math.round(v * floorScale * rarityScale));
  }

  const effectChance = isLegendary ? 1 : isCursed ? 0.55 : 0.35;
  let effect = undefined;
  if (rng.chance(effectChance)) {
    const effectId: ItemEffectId =
      template.preferredEffect ?? rng.pick(["lifesteal", "thorns", "first_strike", "execute", "ward_burst", "hex_touch"]);
    const baseVal =
      effectId === "lifesteal" ? 0.14 :
      effectId === "thorns" ? 0.25 :
      effectId === "first_strike" ? 0.5 :
      effectId === "execute" ? 0.3 :
      effectId === "ward_burst" ? 0.16 : 0.14;
    effect = { id: effectId, value: Number((baseVal * (isLegendary ? 1.35 : 1)).toFixed(2)) };
  }

  const curses = isCursed ? [{ id: rng.pick(CURSE_IDS), tier: 1 as const }] : [];

  return {
    id: `item-${floor}-${itemSeq++}-${rng.int(100, 999)}`,
    baseName: template.baseName,
    slot: template.slot,
    rarity: isLegendary ? "legendary" : isCursed ? "cursed" : effect ? "rare" : "common",
    icon: template.icon,
    baseStats: scaled,
    effect,
    curses,
    sanctifiedCount: 0,
    titles: [],
    kills: 0,
    killsByFamily: emptyFamilyKills(),
    bossKills: 0,
    bearers: []
  };
}
