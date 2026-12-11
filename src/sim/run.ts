import { FOES, MAX_FLOOR, ROLES, ROLE_IDS, biomeForFloor, bossAt, courtAt, isBossFloor } from "./foes";
import { CLASS_IDS, HEIR_NAMES, heroStats } from "./heroes";
import { createHeirloom, paneOf, placement, recovered, setPane, slotOf, steal, MAX_TIER, type Loss } from "./heirloom";
import { CURSED_IDS, FORGED_IDS, PANES } from "./panes";
import { staked, stakesCurse, type Battle } from "./combat";
import type { SeededRng } from "./rng";
import type { Door, FoeId, Heir, House, Offer, Pane, PaneId, RewardKind, Run, StatKey, Theft } from "./types";

/** Health regained on the way to the next floor, as a share of maximum. */
export const BREATHER = 0.12;

export function createHouse(seed: number): House {
  return { schema: 2, age: 1, generation: 1, deepestFloor: 0, heirloom: createHeirloom(), thefts: [], fallen: [], seed: seed >>> 0 || 1337 };
}

/** One candidate of each class. */
export function heirCandidates(house: House, rng: SeededRng): Heir[] {
  const used = new Set(house.fallen.slice(-12).map((b) => b.name));
  const names = rng.shuffle(HEIR_NAMES.filter((n) => !used.has(n)));
  return CLASS_IDS.map((classId, i) => ({ classId, name: names[i] ?? HEIR_NAMES[i]! }));
}

/** Kept small on purpose: a pane matters for what it does, and its stat is a nudge. */
const AMOUNT: Record<StatKey, (floor: number) => number> = {
  atk: (f) => Math.round(1 + f * 0.1),
  hp: (f) => Math.round(18 + f * 2),
  spd: (f) => Math.round((0.6 + f * 0.035) * 10) / 10,
  lck: (f) => Math.round(1.8 + f * 0.15)
};
export const STAT_KEYS: StatKey[] = ["atk", "hp", "spd", "lck"];

function newPane(id: PaneId, run: Run, house: House): Pane {
  return { id, tier: 1, by: run.heir.name, floor: run.floor, generation: house.generation };
}

function forgeOffer(house: House, run: Run, rng: SeededRng): Offer {
  const ids = rng.shuffle(FORGED_IDS.filter((id) => (paneOf(house.heirloom, id)?.tier ?? 0) < MAX_TIER)).slice(0, 3);
  return {
    kind: "forge",
    panes: ids.map((id) => {
      const stat = rng.pick(STAT_KEYS);
      return { ...newPane(id, run, house), bonus: { stat, amount: AMOUNT[stat](run.floor) } };
    })
  };
}

function altarOffer(house: House, run: Run, rng: SeededRng): Offer {
  const ids = rng.shuffle(CURSED_IDS.filter((id) => (paneOf(house.heirloom, id)?.tier ?? 0) < MAX_TIER)).slice(0, 2);
  return { kind: "altar", panes: ids.map((id) => newPane(id, run, house)) };
}

/** The thief this floor puts in the way, if any. Boss thieves wait on their boss's floor. */
function thiefOn(house: House, floor: number): Theft | undefined {
  return house.thefts.find((t) => !isBossFloor(t.floor) && floor >= t.floor);
}

export function generateDoors(house: House, floor: number, rng: SeededRng): Door[] {
  if (isBossFloor(floor)) {
    const foe = bossAt(floor, house.age)!;
    return [{ role: "boss", reward: "claim", foes: [foe, ...courtAt(floor, house.age)], theft: house.thefts.find((t) => t.foe === foe) }];
  }
  const roles = rng.shuffle(ROLE_IDS).slice(0, 3);
  // The first floor and the floor after a boss are reached at full health, where a rest is worth nothing.
  const spare: RewardKind = floor === 1 || isBossFloor(floor - 1) ? "forge" : "rest";
  const rewards: RewardKind[] = ["forge", rng.chance(0.55) ? spare : "forge", floor >= 3 && rng.chance(0.6) ? "altar" : spare];
  const doors: Door[] = roles.map((role, i) => ({
    role,
    reward: rewards[i]!,
    foes: ROLES[role].foes[biomeForFloor(floor, house.age)].slice(0, role === "swarm" ? (floor < 3 ? 3 : 4) : undefined)
  }));
  const theft = thiefOn(house, floor);
  if (theft) doors[2] = { role: "thief", reward: "claim", foes: [theft.foe], theft };
  return rng.shuffle(doors);
}

export function startRun(house: House, heir: Heir, rng: SeededRng): Run {
  const run: Run = {
    heir,
    floor: 1,
    hp: heroStats(heir.classId, house.heirloom).hp,
    kills: 0,
    doors: generateDoors(house, 1, rng),
    offers: []
  };
  house.run = run;
  return run;
}

const BOSS_PANE: Record<string, PaneId> = {
  ossuary_king: "crown",
  drowned_abbess: "tear",
  hollow_father: "hollow",
  bellwright: "hollow",
  heart_of_crypt: "heart"
};

/** Pays out a won fight: queues the choices the player now has. */
export function winFight(house: House, run: Run, battle: Battle, rng: SeededRng): void {
  const door = battle.door;
  run.hp = battle.hero.hp;
  run.entered = undefined;
  run.offers = [];
  const maxHp = () => heroStats(run.heir.classId, house.heirloom).hp;

  if (door.role === "boss") {
    // A slain boss gives back every pane it holds, each one deeper.
    const foe = door.foes[0]!;
    for (const theft of house.thefts.filter((t) => t.foe === foe)) {
      run.offers.push({ kind: "claim", from: "boss", panes: [recovered(theft, run.heir.name, house.generation)] });
    }
    house.thefts = house.thefts.filter((t) => t.foe !== foe);
  } else if (door.theft) {
    house.thefts = house.thefts.filter((t) => !(t.foe === door.theft!.foe && t.floor === door.theft!.floor && t.pane.id === door.theft!.pane.id));
    run.offers.push({ kind: "claim", from: "thief", panes: [recovered(door.theft, run.heir.name, house.generation)] });
  }
  if (door.role === "boss") {
    run.stake = undefined;
    run.hp = maxHp();
    run.offers.push({ kind: "claim", from: "boss", panes: [newPane(BOSS_PANE[door.foes[0]!]!, run, house)] });
  } else if (door.reward === "rest") {
    run.hp = maxHp();
  } else if (door.reward === "forge") {
    run.offers.push(forgeOffer(house, run, rng));
  } else if (door.reward === "altar") {
    run.offers.push(altarOffer(house, run, rng));
  }
  // A pane already at full depth, or an empty offer, is no choice at all.
  run.offers = run.offers.filter((o) => o.panes.some((p) => placement(house.heirloom, p) !== "full"));
}

export type Choice =
  | { take: number; breakSlot?: number }
  | { cleanse: number }
  | { skip: true };

/** Resolves the front offer. Returns false if the choice is incomplete or not allowed. */
export function choose(house: House, run: Run, choice: Choice): boolean {
  const offer = run.offers[0];
  if (!offer) return false;
  if ("cleanse" in choice) {
    const pane = house.heirloom.panes[choice.cleanse];
    if (offer.kind !== "altar" || !pane || PANES[pane.id].kind !== "cursed") return false;
    house.heirloom.panes.splice(choice.cleanse, 1);
  } else if ("take" in choice) {
    const pane = offer.panes[choice.take];
    if (!pane || !setPane(house.heirloom, pane, choice.breakSlot)) return false;
  }
  run.offers.shift();
  // Taking one pane can leave the next offer with nothing that would change the window.
  run.offers = run.offers.filter((o) => o.panes.some((p) => placement(house.heirloom, p) !== "full"));
  run.hp = Math.min(run.hp, heroStats(run.heir.classId, house.heirloom).hp);
  return true;
}

/** Moves on once nothing is left to choose. Returns true if the curse is broken. */
export function advance(house: House, run: Run, rng: SeededRng): boolean {
  house.deepestFloor = Math.max(house.deepestFloor, run.floor);
  if (run.floor >= MAX_FLOOR) return true;
  run.floor += 1;
  run.stake = undefined;
  const maxHp = heroStats(run.heir.classId, house.heirloom).hp;
  run.hp = Math.min(maxHp, Math.round(run.hp + maxHp * BREATHER));
  run.doors = generateDoors(house, run.floor, rng);
  return false;
}

function remember(house: House, run: Run, fellTo: string, won: boolean): void {
  house.fallen.push({ name: run.heir.name, classId: run.heir.classId, generation: house.generation, floor: run.floor, fellTo, won });
  house.deepestFloor = Math.max(house.deepestFloor, run.floor);
  house.generation += 1;
  house.run = undefined;
}

/** The panes a boss may be staked against: anything but a curse. */
export const stakeable = (house: House): PaneId[] =>
  house.heirloom.panes.filter((p) => PANES[p.id].kind !== "cursed" || (house.run && stakesCurse(house.run.floor, p.id, house.age))).map((p) => p.id);

/** Puts a pane on the line for this floor's boss. Returns false off a boss floor or for a pane that cannot be staked. */
export function stakePane(house: House, run: Run, id: PaneId): boolean {
  if (!isBossFloor(run.floor) || !stakeable(house).includes(id)) return false;
  run.stake = id;
  return true;
}

/** What is on the line before a boss: the chosen stake, or the pane a killer would take anyway. */
export const stakeOf = (house: House): PaneId | undefined => staked(house);

/** The heir is dead. Whatever killed them takes a pane: on a boss floor, the one staked. */
export function die(house: House, run: Run, killer: { foe: FoeId; name: string }): Loss {
  // A thief that wins again simply keeps hold of what it has and takes more.
  const stake = run === house.run ? stakeOf(house) : undefined;
  const loss = steal(house, killer.foe, killer.name, run.floor, run.heir.name, stake ? slotOf(house.heirloom, stake) : undefined);
  remember(house, run, killer.name, false);
  return loss;
}

export function breakCurse(house: House, run: Run): void {
  remember(house, run, "", true);
  house.age += 1;
}

/** Who would claim a pane if the heir fell on this door. */
export function killerOf(door: Door, battle?: Battle): { foe: FoeId; name: string } {
  // A boss claims the prize even when one of its court lands the blow.
  const index = battle?.killer && door.role !== "boss" ? battle.enemies.indexOf(battle.killer) : 0;
  const foe = door.foes[Math.max(0, index)]!;
  return { foe, name: door.theft && door.role === "thief" ? door.theft.foeName : FOES[foe].name };
}
