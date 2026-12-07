import type { ClassId, StanceId, StatBlock } from "../types";

export interface ClassDefinition {
  id: ClassId;
  name: string;
  badge: string;
  accentHex: string;
  spriteKey: string;
  passiveName: string;
  passiveSummary: string;
  baseStats: StatBlock;
  requiresUnlock?: "templar_class";
}

export const CLASSES: Record<ClassId, ClassDefinition> = {
  oathknight: {
    id: "oathknight",
    name: "Oathknight",
    badge: "shield",
    accentHex: "#6cb6ff",
    spriteKey: "hero.oathknight",
    passiveName: "Bulwark Counter",
    passiveSummary: "Gains Guard on hit; every 3rd hit taken counters for 1.4x + Thorns boost.",
    baseStats: { vit: 16, pow: 12, spd: 9, def: 8, crit: 8, res: 10 }
  },
  reaver: {
    id: "reaver",
    name: "Reaver",
    badge: "axe",
    accentHex: "#ff6b6b",
    spriteKey: "hero.reaver",
    passiveName: "Blood Frenzy",
    passiveSummary: "+1.2% POW & SPD per 1% missing HP; Bloodthirst fuels fury.",
    baseStats: { vit: 14, pow: 15, spd: 11, def: 4, crit: 12, res: 8 }
  },
  hexblade: {
    id: "hexblade",
    name: "Hexblade",
    badge: "sigil",
    accentHex: "#c678ff",
    spriteKey: "hero.hexblade",
    passiveName: "Cursed Conduit",
    passiveSummary: "+18% POW & applies Hex per Curse Tier on equipped gear.",
    baseStats: { vit: 12, pow: 13, spd: 11, def: 5, crit: 10, res: 15 }
  },
  duelist: {
    id: "duelist",
    name: "Duelist",
    badge: "rapier",
    accentHex: "#5de6a5",
    spriteKey: "hero.duelist",
    passiveName: "Opening Gambit",
    passiveSummary: "Starts at 65% ATB; +35% crit multiplier & double First Strike.",
    baseStats: { vit: 11, pow: 12, spd: 15, def: 4, crit: 20, res: 9 }
  },
  templar: {
    id: "templar",
    name: "Templar",
    badge: "halo",
    accentHex: "#f5d061",
    spriteKey: "hero.templar",
    passiveName: "Sanctifier",
    passiveSummary: "Heals 6% HP on crits & kills; Shrine purifications grant Blessed power.",
    baseStats: { vit: 15, pow: 13, spd: 10, def: 7, crit: 11, res: 16 },
    requiresUnlock: "templar_class"
  }
};

export const CLASS_LIST: readonly ClassDefinition[] = Object.values(CLASSES);

export interface StanceDefinition {
  id: StanceId;
  name: string;
  badge: string;
  summary: string;
  powMult: number;
  defMult: number;
  spdMult: number;
  critAdd: number;
  damageTakenMult: number;
  thornsBonus: number;
}

export const STANCES: Record<StanceId, StanceDefinition> = {
  steady: {
    id: "steady",
    name: "Steady",
    badge: "balance",
    summary: "Balanced offense and defense.",
    powMult: 1,
    defMult: 1,
    spdMult: 1,
    critAdd: 0,
    damageTakenMult: 1,
    thornsBonus: 0
  },
  aggressive: {
    id: "aggressive",
    name: "Aggressive",
    badge: "sword",
    summary: "+25% POW, -15% DEF.",
    powMult: 1.25,
    defMult: 0.85,
    spdMult: 1.05,
    critAdd: 4,
    damageTakenMult: 1.08,
    thornsBonus: 0
  },
  guarded: {
    id: "guarded",
    name: "Guarded",
    badge: "shield",
    summary: "+35% DEF, +15% Thorns, -12% SPD.",
    powMult: 0.92,
    defMult: 1.35,
    spdMult: 0.88,
    critAdd: 0,
    damageTakenMult: 0.84,
    thornsBonus: 0.15
  },
  reckless: {
    id: "reckless",
    name: "Reckless",
    badge: "flame",
    summary: "+28% SPD, +15% CRIT, +22% dmg taken.",
    powMult: 1.15,
    defMult: 0.78,
    spdMult: 1.28,
    critAdd: 15,
    damageTakenMult: 1.22,
    thornsBonus: 0
  }
};

export const STANCE_LIST: readonly StanceDefinition[] = Object.values(STANCES);
