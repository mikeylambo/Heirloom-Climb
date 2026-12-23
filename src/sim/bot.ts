/**
 * Plays whole dynasties without a screen. "smart" stands in for a thoughtful player; the rest are
 * the lazy habits the design must not reward.
 */
import { FINAL_AGE } from "./ages";
import { swearVow } from "./vows";
import { createBattle, stepBattle } from "./combat";
import { BOSS_FLOORS, FOES, bossAt, courtAt, fearedIn, MAX_FLOOR, ROLES, ROLE_IDS, biomeForFloor, isBossFloor } from "./foes";
import { heroStats } from "./heroes";
import { placement, setPane } from "./heirloom";
import { PANES, WINDOW_SIZE } from "./panes";
import { SeededRng } from "./rng";
import { advance, breakCurse, choose, createHouse, die, enterRoom, heirCandidates, killerOf, stakePane, stakeable, startRun, winFight, type Choice } from "./run";
import { GLAZIER_COST } from "./events";
import type { ClassId, Door, Heir, Heirloom, House, Pane, PaneId, Run } from "./types";

export type Policy = "smart" | "first" | "random" | "forge_only" | "rest_only" | "altar_only" | "never_set" | "luck_only";

export const LAZY: Policy[] = ["first", "random", "forge_only", "rest_only", "altar_only", "never_set", "luck_only"];

/**
 * How a window would do against what is coming: every door type a couple of floors up, and the
 * next boss. This stands in for a player who has learned what each pane is for.
 */
function appraise(house: House, classId: ClassId, panes: Pane[]): number {
  const floor = house.run?.floor ?? 1;
  const ahead = Math.min(MAX_FLOOR - 1, floor + 2);
  const boss = BOSS_FLOORS.find((f) => f > floor) ?? MAX_FLOOR;
  const biome = biomeForFloor(ahead, house.age);
  let total = 2.5 * trial(house, classId, panes, boss, { role: "boss", reward: "claim", foes: [bossAt(boss, house.age)!, ...courtAt(boss, house.age)] }, 1);
  for (const role of ROLE_IDS) total += trial(house, classId, panes, ahead, { role, reward: "rest", foes: ROLES[role].foes[biome] }, 1);
  return total;
}

/** Plays one fight on a copy of the house: 1 plus health left for a win, partial credit for a loss. */
function trial(house: House, classId: ClassId, panes: Pane[], floor: number, door: Door, health: number, chosen?: PaneId): number {
  const copy: House = { ...house, heirloom: { ...house.heirloom, panes } };
  const rng = new SeededRng(floor * 7919 + door.foes.length * 31 + door.foes[0]!.length);
  const max = heroStats(classId, copy.heirloom).hp;
  // Against a boss, a reader stakes what the door says it fears, if the window has it; else the current stake.
  const fears = door.role === "boss" ? FOES[door.foes[0]!].special?.fears : undefined;
  const read = fears ? fearedIn(fears, panes) : undefined;
  const stake = chosen ?? read ?? (house.run?.floor === floor ? house.run.stake : undefined);
  const run: Run = { heir: { name: "", classId }, floor, hp: Math.round(max * health), kills: 0, doors: [door], offers: [], stake };
  copy.run = run;
  const { battle } = createBattle(copy, run, door, rng);
  while (!battle.finished) stepBattle(battle, copy, run, rng);
  if (battle.won) return 1 + battle.hero.hp / battle.hero.maxHp;
  const left = battle.enemies.reduce((s, e) => s + e.hp, 0) / battle.enemies.reduce((s, e) => s + e.maxHp, 0);
  return 0.5 * (1 - left);
}

/**
 * An heir climbs the whole tower and arrives at most fights hurt, so a fresh single fight misjudges
 * classes whose strength grows over a run (the Reaver's rage and Leech). A thoughtful player learns which
 * heir goes furthest; this stands in for that with short rollouts on copies of the house.
 */
function heirWorth(house: House, heir: Heir, seed: number): number {
  let total = 0;
  for (let k = 0; k < ROLLOUTS; k++) {
    const copy: House = JSON.parse(JSON.stringify(house));
    const rng = new SeededRng(seed + k * 101);
    const run = startRun(copy, heir, rng);
    for (;;) {
      while (run.offers.length) {
        const offer = run.offers[0]!;
        const open = offer.panes.findIndex((p) => placement(copy.heirloom, p) === "deepen" || placement(copy.heirloom, p) === "fill");
        if (!(open >= 0 && choose(copy, run, { take: open }))) choose(copy, run, { skip: true });
      }
      const door = run.doors.find((d) => d.reward === "rest") ?? run.doors.find((d) => !d.event)!;
      const { battle } = createBattle(copy, run, door, rng);
      while (!battle.finished) stepBattle(battle, copy, run, rng);
      if (!battle.won) break;
      winFight(copy, run, battle, rng);
      if (advance(copy, run, rng)) return total + MAX_FLOOR + 5;
    }
    total += run.floor;
  }
  return total;
}

const ROLLOUTS = 4;

function after(house: House, pane: Pane, breakSlot?: number): Pane[] | undefined {
  const heirloom: Heirloom = { ...house.heirloom, panes: [...house.heirloom.panes] };
  return setPane(heirloom, pane, breakSlot) ? heirloom.panes : undefined;
}

/**
 * A room without a fight, read the way a thoughtful player would: deepen what helps most if the heir
 * can spare the blood, rest when badly hurt, and lend only glass the window barely misses.
 */
function smartRoom(house: House, run: Run, offer: Extract<Run["offers"][number], { kind: "event" }>): Choice {
  const classId = run.heir.classId;
  const health = run.hp / heroStats(classId, house.heirloom).hp;
  const now = appraise(house, classId, house.heirloom.panes);
  let best: Choice = { skip: true };
  let top = now;
  offer.options.forEach((option, take) => {
    const slot = house.heirloom.panes.findIndex((p) => p.id === option.pane);
    let value = -Infinity;
    if (option.act === "heal") value = now + (health < 0.5 ? (1 - health) * now : -1);
    else if (option.act === "deepen" && slot >= 0) {
      if (offer.event === "glazier" && health - GLAZIER_COST < 0.45) return;
      const panes = house.heirloom.panes.map((p, i) => (i === slot ? { ...p, tier: Math.min(3, p.tier + 1) as Pane["tier"] } : p));
      value = appraise(house, classId, panes);
    } else if (option.act === "lend" && slot >= 0) {
      const without = appraise(house, classId, house.heirloom.panes.filter((_, i) => i !== slot));
      // A pane the window barely misses now comes back a tier deeper later.
      value = without >= now * 0.97 ? now + 0.01 : -Infinity;
    }
    if (value > top) [top, best] = [value, { take }];
  });
  return best;
}

function smartChoice(house: House, run: Run): Choice {
  const offer = run.offers[0]!;
  if (offer.kind === "event") return smartRoom(house, run, offer);
  const classId = run.heir.classId;
  let best: Choice = { skip: true };
  let top = appraise(house, classId, house.heirloom.panes);
  const consider = (choice: Choice, panes: Pane[] | undefined) => {
    if (!panes) return;
    const value = appraise(house, classId, panes);
    if (value > top) {
      top = value;
      best = choice;
    }
  };
  offer.panes.forEach((pane, take) => {
    if (placement(house.heirloom, pane) === "break") {
      house.heirloom.panes.forEach((_, breakSlot) => consider({ take, breakSlot }, after(house, pane, breakSlot)));
    } else {
      consider({ take }, after(house, pane));
    }
  });
  if (offer.kind === "altar") {
    house.heirloom.panes.forEach((p, i) => {
      if (PANES[p.id].kind === "cursed") consider({ cleanse: i }, house.heirloom.panes.filter((_, j) => j !== i));
    });
  }
  return best;
}

/** The foes are shown on the door, so a thoughtful player knows which fight they can afford. */
function smartDoor(house: House, run: Run): number {
  const classId = run.heir.classId;
  const health = run.hp / heroStats(classId, house.heirloom).hp;
  const scores = run.doors.map((door) => {
    // No fight: as good as a clean win at the health the heir has now.
    if (door.event) return 3 + health + 0.5;
    const outcome = trial(house, classId, house.heirloom.panes, run.floor, door, health);
    const left = outcome >= 1 ? outcome - 1 : 0;
    const reward =
      door.reward === "rest" ? 1 - left
      : door.reward === "forge" ? (house.heirloom.panes.length < WINDOW_SIZE ? 0.8 : 0.35)
      : door.reward === "claim" ? 0.9
      : classId === "hexblade" ? 0.6 : 0.3;
    return (outcome >= 1 ? 3 + left : outcome) + reward;
  });
  return scores.indexOf(Math.max(...scores));
}

/** Before a boss, a thoughtful player stakes the pane that does most against it. Lazy play leaves the default. */
function pickStake(policy: Policy, house: House, run: Run, rng: SeededRng): void {
  const options = stakeable(house);
  if (!isBossFloor(run.floor) || !options.length) return;
  if (policy === "random") stakePane(house, run, rng.pick(options));
  if (policy !== "smart") return;
  const health = run.hp / heroStats(run.heir.classId, house.heirloom).hp;
  let best = -1;
  let pick = options[0]!;
  for (const id of options) {
    const score = trial(house, run.heir.classId, house.heirloom.panes, run.floor, run.doors[0]!, health, id);
    if (score > best) [best, pick] = [score, id];
  }
  stakePane(house, run, pick);
}

function pickDoor(policy: Policy, house: House, run: Run, rng: SeededRng): number {
  const want = (reward: string) => Math.max(0, run.doors.findIndex((d) => d.reward === reward));
  switch (policy) {
    case "smart": return smartDoor(house, run);
    case "random": return rng.int(0, run.doors.length - 1);
    case "forge_only": return want("forge");
    case "rest_only": return want("rest");
    case "altar_only": return want("altar");
    default: return 0;
  }
}

function pickChoice(policy: Policy, house: House, run: Run, rng: SeededRng): Choice {
  const offer = run.offers[0]!;
  if (offer.kind === "event" && policy !== "smart") {
    if (policy === "never_set" || !offer.options.length) return { skip: true };
    return policy === "random" ? (rng.chance(0.3) ? { skip: true } : { take: rng.int(0, offer.options.length - 1) }) : { take: 0 };
  }
  const open = offer.panes.map((_, i) => i).filter((i) => placement(house.heirloom, offer.panes[i]!) !== "full");
  const takeWith = (take: number, breakSlot: number): Choice => ({ take, breakSlot });
  switch (policy) {
    case "smart": return smartChoice(house, run);
    case "never_set": return { skip: true };
    case "random": return !open.length || rng.chance(0.15) ? { skip: true } : takeWith(rng.pick(open), rng.int(0, 4));
    case "luck_only": {
      const lucky = open.find((i) => offer.panes[i]!.bonus?.stat === "lck") ?? open[0]!;
      return takeWith(lucky, 0);
    }
    case "forge_only":
    case "rest_only":
    case "altar_only": return takeWith(open[0]!, rng.int(0, 4));
    default: return takeWith(open[0]!, 0);
  }
}

function pickHeir(policy: Policy, house: House, heirs: Heir[], rng: SeededRng): Heir {
  if (policy === "random") return rng.pick(heirs);
  if (policy !== "smart") return heirs[0]!;
  const seed = house.seed * 31 + house.generation * 977;
  const scores = heirs.map((h) => heirWorth(house, h, seed));
  return heirs[scores.indexOf(Math.max(...scores))]!;
}

export interface DynastyResult {
  won: boolean;
  generations: number;
  floors: number[];
  fights: number;
  fightSeconds: number;
  thefts: number;
  recoveries: number;
  /** Every death in order: the floor, and the foe that claimed the pane. */
  deaths: { floor: number; foe: string; age: number }[];
  /** Generation on which each age was broken. */
  agesBroken: number[];
  /** Generation on which the heirloom became whole, then each vow was kept. */
  vowsKept: number[];
  /** Stolen panes pushed off the thief list for good. */
  lost: number;
  bossKills: number;
  /** The class of every heir sent up, in order. */
  heirs: ClassId[];
  /** The window that broke the curse, and the class that carried it. */
  window?: { classId: ClassId; panes: PaneId[] };
}

export interface BotOptions {
  maxGenerations?: number;
  policy?: Policy;
  /** Holds the dynasty to one class, to compare them. */
  only?: ClassId;
  /** How many ages to break before the dynasty counts as won. Default 1. */
  ages?: number;
  /** Play past the whole heirloom, swearing each vow in turn, until this many are kept. Overrides `ages`. */
  vows?: number;
  /** Lets a measurement adjust the house before each heir. */
  prepare?: (house: House) => void;
  /** Reports every fight: which heir, the floor, its start floor, sim seconds and whether it was won. */
  onFight?: (fight: { generation: number; floor: number; startFloor: number; seconds: number; won: boolean; boss: boolean }) => void;
}

export function playDynasty(seed: number, options: BotOptions = {}): DynastyResult {
  const { maxGenerations = 16, policy = "smart", only, prepare, ages = 1, vows, onFight } = options;
  const rng = new SeededRng(seed);
  const house = createHouse(seed);
  const result: DynastyResult = { won: false, generations: 0, floors: [], fights: 0, fightSeconds: 0, thefts: 0, recoveries: 0, deaths: [], lost: 0, bossKills: 0, heirs: [], agesBroken: [], vowsKept: [] };

  while (result.generations < maxGenerations && !result.won) {
    prepare?.(house);
    result.generations += 1;
    const candidates = heirCandidates(house, rng);
    const heir = (only && candidates.find((c) => c.classId === only)) || pickHeir(policy, house, candidates, rng);
    result.heirs.push(heir.classId);
    const run = startRun(house, heir, rng);
    // An heir who starts above floors already won may have forges waiting before the first door.
    while (run.offers.length) {
      if (!choose(house, run, pickChoice(policy, house, run, rng))) choose(house, run, { skip: true });
    }

    for (;;) {
      // A pane a pilgrim brought home to a full window waits to be set.
      while (run.offers.length) {
        if (!choose(house, run, pickChoice(policy, house, run, rng))) choose(house, run, { skip: true });
      }
      pickStake(policy, house, run, rng);
      const door = run.doors[pickDoor(policy, house, run, rng)]!;
      if (door.event) {
        enterRoom(house, run, run.doors.indexOf(door));
        while (run.offers.length) {
          if (!choose(house, run, pickChoice(policy, house, run, rng))) choose(house, run, { skip: true });
        }
        advance(house, run, rng);
        continue;
      }
      const { battle } = createBattle(house, run, door, rng);
      while (!battle.finished) stepBattle(battle, house, run, rng);
      result.fights += 1;
      result.fightSeconds += battle.elapsed;
      onFight?.({ generation: result.generations, floor: run.floor, startFloor: run.startFloor ?? 1, seconds: battle.elapsed, won: battle.won, boss: door.role === "boss" });
      if (!battle.won) {
        result.floors.push(run.floor);
        const killer = killerOf(door, battle);
        result.deaths.push({ floor: run.floor, foe: killer.foe, age: house.age });
        const loss = die(house, run, killer);
        if (loss.theft) result.thefts += 1;
        if (loss.also) result.thefts += 1;
        result.lost += loss.lost.length;
        break;
      }
      if (door.theft) result.recoveries += 1;
      if (door.role === "boss") result.bossKills += 1;
      winFight(house, run, battle, rng);
      while (run.offers.length) {
        if (!choose(house, run, pickChoice(policy, house, run, rng))) choose(house, run, { skip: true });
      }
      if (advance(house, run, rng)) {
        result.floors.push(run.floor);
        const whole = breakCurse(house, run);
        result.agesBroken.push(result.generations);
        if (whole.fused || whole.kept) result.vowsKept.push(result.generations);
        // The window is recorded when the first age is broken, which is what the variety targets measure.
        result.window ??= { classId: run.heir.classId, panes: house.heirloom.panes.map((p) => p.id) };
        if (vows === undefined) result.won = house.age > ages;
        else if ((house.vowsKept ?? 0) >= vows && house.rose) result.won = true;
        else if (house.age > FINAL_AGE) swearVow(house);
        break;
      }
    }
  }
  return result;
}

export interface Report {
  winRate: number;
  medianGenerations: number;
  meanGenerations: number;
  firstHeirFloor: number;
  secondsPerFight: number;
  thefts: number;
  recoveries: number;
}

export function report(houses: number, baseSeed: number, options: BotOptions = {}): Report {
  const results = Array.from({ length: houses }, (_, i) => playDynasty(baseSeed + i * 37, options));
  const gens = results.map((r) => (r.won ? r.generations : (options.maxGenerations ?? 16) + 1)).sort((a, b) => a - b);
  const sum = (f: (r: DynastyResult) => number) => results.reduce((s, r) => s + f(r), 0);
  return {
    winRate: sum((r) => (r.won ? 1 : 0)) / houses,
    medianGenerations: gens[Math.floor(houses / 2)]!,
    meanGenerations: gens.reduce((a, b) => a + b, 0) / houses,
    firstHeirFloor: sum((r) => r.floors[0] ?? 0) / houses,
    secondsPerFight: sum((r) => r.fightSeconds) / Math.max(1, sum((r) => r.fights)),
    thefts: sum((r) => r.thefts) / houses,
    recoveries: sum((r) => r.recoveries) / houses
  };
}
