import type { BiomeId, BossSpecial, Door, FoeId, FoeRole, PaneId } from "./types";

export const MAX_FLOOR = 20;
export const BOSS_FLOORS = [5, 10, 15, 20] as const;
export const isBossFloor = (floor: number): boolean => (BOSS_FLOORS as readonly number[]).includes(floor);
export const biomeForFloor = (floor: number): BiomeId => (floor >= 11 ? "catacombs" : "crypt");

export interface FoeDef {
  id: FoeId;
  name: string;
  spriteKey: string;
  /** Multipliers on the floor's base health and attack. */
  hp: number;
  atk: number;
  spd: number;
  armour: number;
  mends?: boolean;
  special?: BossSpecial;
}

const foe = (id: FoeId, name: string, hp: number, atk: number, spd: number, armour: number, extra: Partial<FoeDef> = {}): FoeDef => ({
  id,
  name,
  spriteKey: `enemy.${id}`,
  hp,
  atk,
  spd,
  armour,
  ...extra
});

const boss = (id: FoeId, name: string, hp: number, atk: number, spd: number, armour: number, special: NonNullable<FoeDef["special"]>): FoeDef => ({
  ...foe(id, name, hp, atk, spd, armour, { special }),
  spriteKey: `boss.${id}`
});

export const FOES: Record<FoeId, FoeDef> = {
  skeleton: foe("skeleton", "Skeleton", 0.48, 0.57, 9.5, 0),
  bone_archer: foe("bone_archer", "Bone Archer", 0.73, 0.78, 14.5, 0),
  bone_knight: foe("bone_knight", "Bone Knight", 1.93, 1.98, 7, 0.85),
  ghoul: foe("ghoul", "Crypt Ghoul", 1.04, 1.09, 10, 0.15),
  wraith: foe("wraith", "Mourner", 0.79, 0.57, 11, 0, { mends: true }),
  drowned_skeleton: foe("drowned_skeleton", "Drowned", 0.48, 0.57, 10, 0.1),
  drowned_ghoul: foe("drowned_ghoul", "Bilge Ghoul", 0.73, 0.78, 14, 0.1),
  barnacle_brute: foe("barnacle_brute", "Barnacle Brute", 2.04, 2.01, 6.8, 1),
  siren: foe("siren", "Siren", 0.83, 0.6, 11.5, 0, { mends: true }),
  ossuary_king: boss("ossuary_king", "The Ossuary King", 2.48, 1.06, 9.8, 0.5, { name: "Bone Storm", fears: ["ward", "barbed", "firstblood"], line: "Every third turn, a crushing blow.", every: 3, mult: 1.7, heal: 0 }),
  drowned_abbess: boss("drowned_abbess", "The Drowned Abbess", 2.56, 1.02, 11, 0.4, { name: "Lament", fears: ["leech", "headsman", "pyre"], line: "Heavy blow that heals it. Siren mends.", every: 3, mult: 1.5, heal: 0.07 }),
  hollow_father: boss("hollow_father", "The Hollow Father", 2.72, 1.1, 10.5, 0.8, { name: "Unmaking", fears: ["barbed", "keen", "deathless"], line: "Heavy armour. Every third turn, a huge blow.", every: 3, mult: 1.8, heal: 0 }),
  heart_of_crypt: boss("heart_of_crypt", "Heart of the Crypt", 2.96, 1.1, 11, 0.6, { name: "Heartbeat", fears: ["cleave", "flurry", "pyre"], line: "Heavy blow that heals it. Drowned guard it.", every: 3, mult: 1.6, heal: 0.05 })
};

/** The pane this boss fears in this house. Drawn from the seed, so it holds for every heir and is shown on the door. */
export function fearsOf(seed: number, foe: FoeId): PaneId | undefined {
  const options = FOES[foe].special?.fears;
  if (!options) return undefined;
  let h = Math.imul((seed >>> 0) ^ Math.imul(BOSS_ORDER.indexOf(foe) + 1, 0x9e3779b9), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return options[(h >>> 0) % options.length];
}

const BOSS_ORDER: FoeId[] = ["ossuary_king", "drowned_abbess", "hollow_father", "heart_of_crypt"];

export const BOSS_AT: Record<number, FoeId> = { 5: "ossuary_king", 10: "drowned_abbess", 15: "hollow_father", 20: "heart_of_crypt" };

/** Who stands with each boss. They ask the window a question of their own. */
export const COURT: Record<number, FoeId[]> = {
  5: ["skeleton", "skeleton"],
  10: ["siren"],
  15: [],
  20: ["drowned_skeleton", "drowned_skeleton"]
};

/** Each kind of door asks the window a different question. */
export const ROLES: Record<Exclude<FoeRole, "boss" | "thief">, { name: string; line: string; foes: Record<BiomeId, FoeId[]> }> = {
  swarm: {
    name: "Swarm",
    line: "Many weak foes.",
    foes: { crypt: ["skeleton", "skeleton", "skeleton", "skeleton"], catacombs: ["drowned_skeleton", "drowned_skeleton", "drowned_skeleton", "drowned_skeleton"] }
  },
  quick: {
    name: "Quick",
    line: "Fast, frequent hits.",
    foes: { crypt: ["bone_archer", "bone_archer"], catacombs: ["drowned_ghoul", "drowned_ghoul"] }
  },
  armoured: {
    name: "Armoured",
    line: "One slow, heavy hitter.",
    foes: { crypt: ["bone_knight"], catacombs: ["barnacle_brute"] }
  },
  menders: {
    name: "Menders",
    line: "A healer keeps them standing.",
    foes: { crypt: ["ghoul", "wraith"], catacombs: ["drowned_ghoul", "siren"] }
  }
};

export const ROLE_IDS = Object.keys(ROLES) as (keyof typeof ROLES)[];

/** How hard a floor hits, before a foe's own multipliers. */
export const SCALE = { hp: 70, hpRamp: 0.215, hpCurve: 1.18, atk: 15, atkRamp: 0.16, armour: 0.28, perAge: 0.25 };

export function floorScale(floor: number, age: number): { hp: number; atk: number; armour: number } {
  // The first floors are where a new player learns what a door means, so they hit softer.
  const grow = (1 + (age - 1) * SCALE.perAge) * Math.min(1, 0.65 + (floor - 1) * 0.1);
  return {
    hp: SCALE.hp * Math.pow(1 + SCALE.hpRamp * (floor - 1), SCALE.hpCurve) * grow,
    atk: SCALE.atk * (1 + SCALE.atkRamp * (floor - 1)) * grow,
    armour: SCALE.atk * (1 + SCALE.atkRamp * (floor - 1)) * SCALE.armour
  };
}

export function doorName(door: Door): string {
  if (door.role === "boss") return FOES[door.foes[0]!].name;
  if (door.role === "thief") return "Thief";
  return ROLES[door.role].name;
}
