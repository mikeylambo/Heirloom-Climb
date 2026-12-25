import type { BiomeId, BossSpecial, Door, FoeId, FoeRole, PaneId } from "./types";
import { PANES } from "./panes";

/**
 * An age is twelve floors with three bosses. The numbers were tuned on a twenty-floor tower, so a floor
 * is read on that older scale through `depthOf`: floor 1 is depth 1, floor 12 is depth 20.
 */
export const MAX_FLOOR = 12;
export const BOSS_FLOORS = [4, 8, 12] as const;
export const isBossFloor = (floor: number): boolean => (BOSS_FLOORS as readonly number[]).includes(floor);
/** How hard a floor is, on the twenty-floor scale every foe and reward number was tuned on. */
export const depthOf = (floor: number): number => 1 + ((floor - 1) * 19) / 11;
/** Where a floor is. The upper half of the tower is the Catacombs, and from the second age the Belfry. */
export const biomeForFloor = (floor: number, age = 1): BiomeId => (floor >= 7 ? (age >= 2 ? "belfry" : "catacombs") : "crypt");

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
  ossuary_king: boss("ossuary_king", "The Ossuary King", 2.48, 1.06, 9.8, 0.5, { name: "Bone Storm", fears: ["ward"], line: "Every third turn, a crushing blow.", every: 3, mult: 1.7, heal: 0 }),
  drowned_abbess: boss("drowned_abbess", "The Drowned Abbess", 2.56, 1.02, 11, 0.4, { name: "Lament", fears: ["leech"], line: "Heavy blow that heals it. Siren mends.", every: 3, mult: 1.5, heal: 0.07 }),
  hollow_father: boss("hollow_father", "The Hollow Father", 2.72, 1.1, 10.5, 0.8, { name: "Unmaking", fears: ["barbed"], line: "Heavy armour. Every third turn, a huge blow.", every: 3, mult: 1.8, heal: 0 }),
  // Age 2. Not a stronger Hollow Father: a different rhythm. Lighter blows, twice as often, and a mourner keeps it standing.
  bellwright: boss("bellwright", "The Bellwright", 2.5, 0.95, 10.5, 0.5, { name: "Toll", fears: ["flurry"], line: "Tolls every other turn. A mourner mends it.", every: 2, mult: 1.45, heal: 0 }),
  // Age 3, floor 10. Slow and enormous: a long wait, then one blow that a window built to endure must be ready for.
  ashen_cantor: boss("ashen_cantor", "The Ashen Cantor", 2.6, 1.0, 10, 0.5, { name: "Dirge", fears: ["keen"], line: "Every fourth turn, a ruinous blow.", every: 4, mult: 2.4, heal: 0 }),
  // Age 4, floor 4. Raises the dead as it fights, and mends itself a little with each blow.
  gravedigger: boss("gravedigger", "The Gravedigger", 2.5, 1.0, 11, 0.45, { name: "Spade", fears: ["firstblood"], line: "Heavy blow that heals it a little.", every: 3, mult: 1.5, heal: 0.09 }),
  // Age 5, floor 12. The first to carry the curse, and the last thing between the heirloom and being whole.
  first_bearer: boss("first_bearer", "The First Bearer", 3.0, 1.1, 11.5, 0.6, { name: "Curse", fears: ["tear"], line: "Heavy blow that heals it. Two guard it.", every: 3, mult: 1.6, heal: 0.05 }),
  heart_of_crypt: boss("heart_of_crypt", "Heart of the Crypt", 2.96, 1.1, 11, 0.6, { name: "Heartbeat", fears: ["cleave", "cursed"], line: "Heavy blow that heals it. Drowned guard it.", every: 3, mult: 1.6, heal: 0.05 })
};

/**
 * Who waits on each boss floor in each age, and the depth each fights at. Each age brings in a boss of its own,
 * and a boss that comes down the tower brings the upper tower's weight with it, so it is that age's question
 * rather than a speed bump under a finished window. Tuning dials: the depths.
 */
export const TOWER: Record<1 | 2 | 3 | 4 | 5, readonly [{ boss: FoeId; depth: number }, { boss: FoeId; depth: number }, { boss: FoeId; depth: number }]> = {
  1: [{ boss: "ossuary_king", depth: 5 }, { boss: "drowned_abbess", depth: 12 }, { boss: "heart_of_crypt", depth: 20 }],
  2: [{ boss: "ossuary_king", depth: 5 }, { boss: "bellwright", depth: 14 }, { boss: "hollow_father", depth: 20 }],
  3: [{ boss: "ashen_cantor", depth: 7 }, { boss: "bellwright", depth: 14 }, { boss: "hollow_father", depth: 20 }],
  4: [{ boss: "gravedigger", depth: 7 }, { boss: "ashen_cantor", depth: 14 }, { boss: "heart_of_crypt", depth: 20.5 }],
  5: [{ boss: "gravedigger", depth: 7 }, { boss: "ashen_cantor", depth: 14 }, { boss: "first_bearer", depth: 22.5 }]
};

/** The tower an age stands in. Past the fifth (vows start the ages over), the fifth's tower holds. */
const towerOf = (age: number) => TOWER[Math.min(5, Math.max(1, age)) as 1 | 2 | 3 | 4 | 5];

/** The depth a fight on this floor is scaled as: the floor's own, or the depth its boss fights at. */
export function scaleFloorAt(floor: number, age = 1): number {
  const slot = (BOSS_FLOORS as readonly number[]).indexOf(floor);
  return slot >= 0 ? towerOf(age)[slot]!.depth : depthOf(floor);
}

/** Who waits on a boss floor in this age. */
export const bossAt = (floor: number, age = 1): FoeId | undefined => {
  const slot = (BOSS_FLOORS as readonly number[]).indexOf(floor);
  return slot >= 0 ? towerOf(age)[slot]!.boss : undefined;
};

/** Who stands with each boss. They ask the window a question of their own. */
const COURT: Partial<Record<FoeId, FoeId[]>> = {
  ossuary_king: ["skeleton", "skeleton"],
  drowned_abbess: ["siren"],
  hollow_father: [],
  heart_of_crypt: ["drowned_skeleton", "drowned_skeleton"],
  bellwright: ["wraith"],
  ashen_cantor: ["siren"],
  gravedigger: ["skeleton", "skeleton", "skeleton"],
  first_bearer: ["drowned_skeleton", "wraith"]
};

/** Who stands with the boss on this floor in this age. */
export const courtAt = (floor: number, age = 1): FoeId[] => COURT[bossAt(floor, age)!] ?? [];

/** Each kind of door asks the window a different question. */
export const ROLES: Record<Exclude<FoeRole, "boss" | "thief" | "event">, { name: string; line: string; foes: Record<BiomeId, FoeId[]> }> = {
  swarm: {
    name: "Swarm",
    line: "A crowd of the weak.",
    // Belfry: the swarm brings its own healer.
    foes: { crypt: ["skeleton", "skeleton", "skeleton", "skeleton"], catacombs: ["drowned_skeleton", "drowned_skeleton", "drowned_skeleton", "drowned_skeleton"], belfry: ["drowned_skeleton", "drowned_skeleton", "drowned_skeleton", "siren"] }
  },
  quick: {
    name: "Quick",
    line: "Blades that never rest.",
    foes: { crypt: ["bone_archer", "bone_archer"], catacombs: ["drowned_ghoul", "drowned_ghoul"], belfry: ["bone_archer", "drowned_ghoul", "bone_archer"] }
  },
  armoured: {
    name: "Armoured",
    line: "One slow, heavy brute.",
    // Belfry: two heavies at once.
    foes: { crypt: ["bone_knight"], catacombs: ["barnacle_brute"], belfry: ["barnacle_brute", "bone_knight"] }
  },
  menders: {
    name: "Menders",
    line: "A healer keeps them standing.",
    // Belfry: an armoured foe behind two healers.
    foes: { crypt: ["ghoul", "wraith"], catacombs: ["drowned_ghoul", "siren"], belfry: ["bone_knight", "siren", "wraith"] }
  }
};

export const ROLE_IDS = Object.keys(ROLES) as (keyof typeof ROLES)[];

/** How hard a floor hits, before a foe's own multipliers. */
export const SCALE = { hp: 70, hpRamp: 0.215, hpCurve: 1.18, atk: 15, atkRamp: 0.16, armour: 0.28 };

export function floorScale(floor: number, age: number): { hp: number; atk: number; armour: number } {
  // The first floors are where a new player learns what a door means, so they hit softer.
  // Ages do not multiply stats; a new age changes what is on the floors instead (`biomeForFloor`, `bossAt`).
  void age;
  const grow = Math.min(1, 0.65 + (floor - 1) * 0.1);
  return {
    hp: SCALE.hp * Math.pow(1 + SCALE.hpRamp * (floor - 1), SCALE.hpCurve) * grow,
    atk: SCALE.atk * (1 + SCALE.atkRamp * (floor - 1)) * grow,
    armour: SCALE.atk * (1 + SCALE.atkRamp * (floor - 1)) * SCALE.armour
  };
}

export function doorName(door: Door): string {
  if (door.role === "boss") return FOES[door.foes[0]!].name;
  if (door.role === "thief") return "Thief";
  if (door.role === "event") return "Room";
  return ROLES[door.role].name;
}

/** Whether a boss's fear covers this pane. */
export const feared = (fears: BossSpecial["fears"], id: PaneId): boolean =>
  fears.includes(id) || (fears.includes("cursed") && PANES[id].kind === "cursed");

/** The pane a boss's fear points at in this window: the staked one if it qualifies, else the first set one. */
export function fearedIn(fears: BossSpecial["fears"], panes: readonly { id: PaneId }[], stake?: PaneId): PaneId | undefined {
  if (stake && feared(fears, stake) && panes.some((p) => p.id === stake)) return stake;
  return panes.find((p) => feared(fears, p.id))?.id;
}
