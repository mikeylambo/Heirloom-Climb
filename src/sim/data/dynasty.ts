import type { BloodlineId, ClassId, MarriageHouseId, RenownUnlockId, StatBlock } from "../types";

export interface BloodlineDefinition {
  id: BloodlineId;
  name: string;
  summary: string;
  stats: Partial<StatBlock>;
  healBonus?: number;
  cursePowerBonus?: number;
}

export const BLOODLINES: Record<BloodlineId, BloodlineDefinition> = {
  ironblood: {
    id: "ironblood",
    name: "Ironblood",
    summary: "+4 VIT, +3 DEF.",
    stats: { vit: 4, def: 3 }
  },
  ancestral_fury: {
    id: "ancestral_fury",
    name: "Ancestral Fury",
    summary: "+4 POW, +4% CRIT.",
    stats: { pow: 4, crit: 4 }
  },
  keen_eyed: {
    id: "keen_eyed",
    name: "Keen-Eyed",
    summary: "+2 SPD, +9% CRIT.",
    stats: { spd: 2, crit: 9 }
  },
  cursed_blood: {
    id: "cursed_blood",
    name: "Cursed Blood",
    summary: "+5 RES, +12% POW per Curse Tier.",
    stats: { res: 5 },
    cursePowerBonus: 0.12
  },
  graveborn: {
    id: "graveborn",
    name: "Graveborn",
    summary: "+3 VIT, +3 POW, +8% floor heal.",
    stats: { vit: 3, pow: 3 },
    healBonus: 0.08
  },
  sanctified_vein: {
    id: "sanctified_vein",
    name: "Sanctified Vein",
    summary: "+3 DEF, +5 RES, +10% floor heal.",
    stats: { def: 3, res: 5 },
    healBonus: 0.1
  }
};

export const BLOODLINE_IDS: readonly BloodlineId[] = Object.keys(BLOODLINES) as BloodlineId[];

export interface MarriageHouseDefinition {
  id: MarriageHouseId;
  name: string;
  crest: string;
  summary: string;
  favoredClasses: readonly ClassId[];
  favoredBloodline: BloodlineId;
}

export const MARRIAGE_HOUSES: Record<MarriageHouseId, MarriageHouseDefinition> = {
  ashgrove: {
    id: "ashgrove",
    name: "House Ashgrove",
    crest: "shield",
    summary: "Favors Oathknight & Templar · Ironblood line.",
    favoredClasses: ["oathknight", "templar"],
    favoredBloodline: "ironblood"
  },
  corvane: {
    id: "corvane",
    name: "House Corvane",
    crest: "axe",
    summary: "Favors Reaver · Ancestral Fury line.",
    favoredClasses: ["reaver"],
    favoredBloodline: "ancestral_fury"
  },
  whitlow: {
    id: "whitlow",
    name: "House Whitlow",
    crest: "rapier",
    summary: "Favors Duelist · Keen-Eyed line.",
    favoredClasses: ["duelist"],
    favoredBloodline: "keen_eyed"
  },
  mireborn: {
    id: "mireborn",
    name: "House Mireborn",
    crest: "sigil",
    summary: "Favors Hexblade · Cursed Blood line.",
    favoredClasses: ["hexblade"],
    favoredBloodline: "cursed_blood"
  }
};

export const MARRIAGE_HOUSE_LIST: readonly MarriageHouseDefinition[] = Object.values(MARRIAGE_HOUSES);

export interface RenownUnlockDefinition {
  id: RenownUnlockId;
  name: string;
  cost: number;
  summary: string;
  requires?: RenownUnlockId;
}

export const RENOWN_UNLOCKS: readonly RenownUnlockDefinition[] = [
  {
    id: "vane_signet",
    name: "Vane Signet",
    cost: 45,
    summary: "Heirs start with the Vane Signet relic (+VIT/POW/DEF & Guard) instead of Mother's Ribbon."
  },
  {
    id: "fates_reroll",
    name: "Fate's Reroll",
    cost: 60,
    summary: "Reroll heir candidates once per generation."
  },
  {
    id: "templar_class",
    name: "Templar Order",
    cost: 80,
    summary: "Unlocks the Templar class (sustain & Shrine purification mastery)."
  },
  {
    id: "vault_2",
    name: "Manor Vault II",
    cost: 90,
    summary: "Expands Vane Hall to store 2 family heirlooms."
  },
  {
    id: "fourth_heir",
    name: "Fourth Child",
    cost: 110,
    summary: "Choose from 4 heir candidates each generation."
  },
  {
    id: "vault_3",
    name: "Manor Vault III",
    cost: 160,
    summary: "Expands Vane Hall to store 3 family heirlooms.",
    requires: "vault_2"
  }
];

export const HEIR_FIRST_NAMES = [
  "Roland", "Isolde", "Osric", "Brienne", "Alaric", "Seraphina",
  "Cedric", "Maren", "Gideon", "Elara", "Lucian", "Rowan",
  "Bram", "Vesper", "Corin", "Thalia", "Dorian", "Freya",
  "Haldor", "Nadia", "Kestrel", "Astrid", "Cassian", "Ysolde"
] as const;
