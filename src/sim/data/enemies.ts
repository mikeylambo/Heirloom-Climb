import type { BiomeId, EnemyArchetype } from "../types";

export const ENEMIES: Record<string, EnemyArchetype> = {
  skeleton: {
    id: "skeleton",
    name: "Crypt Skeleton",
    spriteKey: "enemy.skeleton",
    family: "skeleton",
    biome: "crypt",
    minFloor: 1,
    maxFloor: 10,
    hpMult: 0.9,
    powMult: 0.95,
    spd: 9.5,
    def: 2
  },
  bone_archer: {
    id: "bone_archer",
    name: "Bone Archer",
    spriteKey: "enemy.bone_archer",
    family: "skeleton",
    biome: "crypt",
    minFloor: 2,
    maxFloor: 10,
    hpMult: 0.68,
    powMult: 1.05,
    spd: 13.5,
    def: 1
  },
  ghoul: {
    id: "ghoul",
    name: "Crypt Ghoul",
    spriteKey: "enemy.ghoul",
    family: "ghoul",
    biome: "crypt",
    minFloor: 3,
    maxFloor: 10,
    hpMult: 1.05,
    powMult: 1.0,
    spd: 10.5,
    def: 2
  },
  plague_ghoul: {
    id: "plague_ghoul",
    name: "Plague Ghoul",
    spriteKey: "enemy.plague_ghoul",
    family: "ghoul",
    biome: "crypt",
    minFloor: 4,
    maxFloor: 10,
    hpMult: 0.95,
    powMult: 0.88,
    spd: 10.0,
    def: 2,
    poisonOnHit: 3
  },
  wraith: {
    id: "wraith",
    name: "Crypt Wraith",
    spriteKey: "enemy.wraith",
    family: "wraith",
    biome: "crypt",
    minFloor: 6,
    maxFloor: 10,
    hpMult: 0.92,
    powMult: 1.15,
    spd: 12.2,
    def: 3
  },
  bone_knight: {
    id: "bone_knight",
    name: "Bone Knight",
    spriteKey: "enemy.bone_knight",
    family: "knight",
    biome: "crypt",
    minFloor: 7,
    maxFloor: 10,
    hpMult: 1.25,
    powMult: 1.12,
    spd: 8.8,
    def: 5
  },
  drowned_skeleton: {
    id: "drowned_skeleton",
    name: "Drowned Skeleton",
    spriteKey: "enemy.drowned_skeleton",
    family: "skeleton",
    biome: "catacombs",
    minFloor: 11,
    maxFloor: 20,
    hpMult: 1.05,
    powMult: 1.05,
    spd: 10.5,
    def: 4
  },
  siren: {
    id: "siren",
    name: "Catacomb Siren",
    spriteKey: "enemy.siren",
    family: "wraith",
    biome: "catacombs",
    minFloor: 11,
    maxFloor: 20,
    hpMult: 0.88,
    powMult: 0.92,
    spd: 12.0,
    def: 3,
    healsAlliesEvery: 3
  },
  drowned_ghoul: {
    id: "drowned_ghoul",
    name: "Bilge Ghoul",
    spriteKey: "enemy.drowned_ghoul",
    family: "ghoul",
    biome: "catacombs",
    minFloor: 12,
    maxFloor: 20,
    hpMult: 1.1,
    powMult: 1.02,
    spd: 10.8,
    def: 4,
    poisonOnHit: 5
  },
  barnacle_brute: {
    id: "barnacle_brute",
    name: "Barnacle Brute",
    spriteKey: "enemy.barnacle_brute",
    family: "knight",
    biome: "catacombs",
    minFloor: 14,
    maxFloor: 20,
    hpMult: 1.35,
    powMult: 1.18,
    spd: 8.2,
    def: 6,
    damageReduction: 0.25
  }
};

export const BOSSES: Record<number, EnemyArchetype> = {
  5: {
    id: "ossuary_king",
    name: "The Ossuary King",
    spriteKey: "boss.ossuary_king",
    family: "boss",
    biome: "crypt",
    minFloor: 5,
    maxFloor: 5,
    isBoss: true,
    hpMult: 2.35,
    powMult: 1.08,
    spd: 9.8,
    def: 5,
    specialEvery: 3,
    specialName: "Bone Storm",
    specialKind: "bone_storm",
    taunt: "Another Vane comes to join my throne of ribs."
  },
  10: {
    id: "drowned_abbess",
    name: "The Drowned Abbess",
    spriteKey: "boss.drowned_abbess",
    family: "boss",
    biome: "crypt",
    minFloor: 10,
    maxFloor: 10,
    isBoss: true,
    hpMult: 2.5,
    powMult: 1.12,
    spd: 11.2,
    def: 6,
    specialEvery: 3,
    specialName: "Lament",
    specialKind: "lament",
    taunt: "The tide keeps every vow your bloodline broke."
  },
  15: {
    id: "hollow_father",
    name: "The Hollow Father",
    spriteKey: "boss.hollow_father",
    family: "boss",
    biome: "catacombs",
    minFloor: 15,
    maxFloor: 15,
    isBoss: true,
    hpMult: 2.65,
    powMult: 1.18,
    spd: 10.6,
    def: 7,
    specialEvery: 3,
    specialName: "Unmaking",
    specialKind: "unmaking",
    taunt: "Drop your heirloom, child. Steel rusts; grief endures."
  },
  20: {
    id: "heart_of_crypt",
    name: "Heart of the Crypt",
    spriteKey: "boss.heart_of_crypt",
    family: "boss",
    biome: "catacombs",
    minFloor: 20,
    maxFloor: 20,
    isBoss: true,
    hpMult: 2.8,
    powMult: 1.18,
    spd: 10.8,
    def: 7,
    specialEvery: 3,
    specialName: "Crimson Heartbeat",
    specialKind: "heartbeat",
    taunt: "Three hundred years of Vane blood beat inside me."
  }
};

export const RIVAL_CHAMPION_NAMES = [
  "Ser Aldric Morrow",
  "Lady Vespera Morrow",
  "Ser Corvin Morrow",
  "Dame Isolde Morrow"
] as const;

export function createRivalArchetype(name: string): EnemyArchetype {
  return {
    id: `rival_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
    name,
    spriteKey: "enemy.morrow_rival",
    family: "knight",
    biome: "both",
    minFloor: 4,
    maxFloor: 19,
    isRival: true,
    hpMult: 2.1,
    powMult: 1.14,
    spd: 11.5,
    def: 6,
    specialEvery: 3,
    specialName: "Morrow's Claim",
    specialKind: "rival_cleave",
    taunt: "House Morrow claims that heirloom by right of steel."
  };
}

export function biomeForFloor(floor: number): BiomeId {
  return floor >= 11 ? "catacombs" : "crypt";
}

export function enemiesForFloor(floor: number): EnemyArchetype[] {
  const biome = biomeForFloor(floor);
  const matching = Object.values(ENEMIES).filter(
    (e) => (e.biome === biome || e.biome === "both") && floor >= e.minFloor && floor <= e.maxFloor
  );
  return matching.length > 0 ? matching : [ENEMIES.skeleton!];
}
