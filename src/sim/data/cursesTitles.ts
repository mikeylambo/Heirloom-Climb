import type { AwakeningId, CurseId, EnemyFamily, TitleId } from "../types";

export interface CurseDefinition {
  id: CurseId;
  name: string;
  badge: string;
  summary: (tier: 1 | 2 | 3) => string;
  /** Bonus POW/VIT granted by the curse's dark potency. */
  potencyBonus: number;
}

export const CURSES: Record<CurseId, CurseDefinition> = {
  bloodthirst: {
    id: "bloodthirst",
    name: "Bloodthirst",
    badge: "drop",
    summary: (t) => `Lose ${t * 2.5} HP/s in battle (+${t * 5} POW).`,
    potencyBonus: 5
  },
  brittle: {
    id: "brittle",
    name: "Brittle",
    badge: "crack",
    summary: (t) => `Take +${t * 14}% damage (+${t * 6} POW, +${t * 4}% CRIT).`,
    potencyBonus: 6
  },
  hunted: {
    id: "hunted",
    name: "Hunted",
    badge: "eye",
    summary: (t) => `+${t >= 3 ? 2 : 1} extra foe per floor (+${t * 25}% Renown & loot luck).`,
    potencyBonus: 4
  },
  hexed: {
    id: "hexed",
    name: "Hexed",
    badge: "sigil",
    summary: (t) => `-${t * 8}% healing received (+${t * 4} POW, +${t * 3} RES).`,
    potencyBonus: 4
  },
  soulbound: {
    id: "soulbound",
    name: "Soulbound",
    badge: "chain",
    summary: (t) => `Starts fights at -${t * 10}% HP (+${t * 6} VIT, +${t * 4} POW).`,
    potencyBonus: 5
  }
};

export const CURSE_IDS: readonly CurseId[] = Object.keys(CURSES) as CurseId[];

export interface TitleDefinition {
  id: TitleId;
  label: string;
  priority: number;
  summary: string;
  powBonus?: number;
  vitBonus?: number;
  spdBonus?: number;
  critBonus?: number;
  defBonus?: number;
  vsFamily?: EnemyFamily;
  vsFamilyMult?: number;
  vsBossMult?: number;
}

export const TITLES: Record<TitleId, TitleDefinition> = {
  bloodied: {
    id: "bloodied",
    label: "the Bloodied",
    priority: 10,
    summary: "+3 POW (20+ kills).",
    powBonus: 3
  },
  storied: {
    id: "storied",
    label: "the Storied",
    priority: 25,
    summary: "+7 POW, +2 SPD (75+ kills).",
    powBonus: 7,
    spdBonus: 2
  },
  mythic: {
    id: "mythic",
    label: "the Mythic",
    priority: 50,
    summary: "+14 POW, +4 SPD, +8% CRIT (175+ kills).",
    powBonus: 14,
    spdBonus: 4,
    critBonus: 8
  },
  bonebane: {
    id: "bonebane",
    label: "Bonebane",
    priority: 30,
    summary: "+25% damage vs Skeletons & +5% CRIT.",
    vsFamily: "skeleton",
    vsFamilyMult: 0.25,
    critBonus: 5
  },
  ghoulsbane: {
    id: "ghoulsbane",
    label: "Ghoulsbane",
    priority: 31,
    summary: "+25% damage vs Ghouls & +3 VIT.",
    vsFamily: "ghoul",
    vsFamilyMult: 0.25,
    vitBonus: 3
  },
  wraithcutter: {
    id: "wraithcutter",
    label: "Wraithcutter",
    priority: 32,
    summary: "+25% damage vs Wraiths & +2 SPD.",
    vsFamily: "wraith",
    vsFamilyMult: 0.25,
    spdBonus: 2
  },
  knightbreaker: {
    id: "knightbreaker",
    label: "Knightbreaker",
    priority: 33,
    summary: "+25% damage vs Knights & +3 DEF.",
    vsFamily: "knight",
    vsFamilyMult: 0.25,
    defBonus: 3
  },
  heirloom_of_vane: {
    id: "heirloom_of_vane",
    label: "of House Vane",
    priority: 20,
    summary: "+4 VIT, +3 POW (2+ bearers).",
    vitBonus: 4,
    powBonus: 3
  },
  ancestral: {
    id: "ancestral",
    label: "the Ancestral",
    priority: 40,
    summary: "+8 VIT, +6 POW, +2 DEF (4+ bearers).",
    vitBonus: 8,
    powBonus: 6,
    defBonus: 2
  },
  dynastic: {
    id: "dynastic",
    label: "the Undying Legacy",
    priority: 60,
    summary: "+14 VIT, +11 POW, +4 DEF (7+ bearers).",
    vitBonus: 14,
    powBonus: 11,
    defBonus: 4
  },
  bossbane: {
    id: "bossbane",
    label: "Bossbane",
    priority: 45,
    summary: "+18% damage vs Bosses & +4 POW.",
    vsBossMult: 0.18,
    powBonus: 4
  },
  avenger: {
    id: "avenger",
    label: "the Avenger",
    priority: 75,
    summary: "+30% damage vs Bosses & Rivals, +6 POW.",
    vsBossMult: 0.3,
    powBonus: 6
  },
  sanctified: {
    id: "sanctified",
    label: "the Sanctified",
    priority: 55,
    summary: "+6 VIT, +5 POW, +4 DEF from purified curses.",
    vitBonus: 6,
    powBonus: 5,
    defBonus: 4
  }
};

export interface AwakeningDefinition {
  id: AwakeningId;
  name: string;
  prefix: string;
  summary: string;
}

export const AWAKENINGS: Record<AwakeningId, AwakeningDefinition> = {
  soul_cleave: {
    id: "soul_cleave",
    name: "Soul Cleave",
    prefix: "Awakened",
    summary: "Every 3rd attack cleaves all foes for 55% POW."
  },
  grave_echo: {
    id: "grave_echo",
    name: "Grave Echo",
    prefix: "Echoing",
    summary: "Crits trigger a phantom strike for 45% damage."
  },
  crimson_tithe: {
    id: "crimson_tithe",
    name: "Crimson Tithe",
    prefix: "Sanguine",
    summary: "Restores 10% max HP on every kill & +20% Lifesteal."
  },
  aegis_of_ash: {
    id: "aegis_of_ash",
    name: "Aegis of Ash",
    prefix: "Ashen",
    summary: "Starts every fight with a 28% max HP Guard barrier."
  },
  oathbreaker: {
    id: "oathbreaker",
    name: "Oathbreaker's Wrath",
    prefix: "Blighted",
    summary: "Deals +35% damage to Bosses & applies Hex on every hit."
  }
};

export const AWAKENING_IDS: readonly AwakeningId[] = Object.keys(AWAKENINGS) as AwakeningId[];

export function romanTier(tier: 1 | 2 | 3): string {
  return tier === 1 ? "I" : tier === 2 ? "II" : "III";
}
