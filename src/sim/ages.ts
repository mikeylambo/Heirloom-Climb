import { VOW } from "./vowRules";
import { FOES, bossAt, isBossFloor } from "./foes";
import type { Heirloom, House, PaneId } from "./types";

/** Breaking this age's curse makes the heirloom whole. Play can go on after it, at the same strength of tower. */
export const FINAL_AGE = 5;

/** A pane etched with this many bosses has met them all: it fires a tier deeper against any boss. */
export const VETERAN = 3;

/** The most panes a new age can dull. The window has five. */
export const WORN_CAP = 4;

/**
 * Age 1 is the tower as it is. Age 2 dulls one of the heirloom's panes and every age after it two: each age
 * now asks its own question (`ageRules.ts`), so dulling only has to keep a finished window from walking in again.
 */
export const wornCount = (age: number, extra = 0): number => (age <= 1 ? 0 : Math.min(WORN_CAP + extra, Math.min(2, age - 1) + extra));

/**
 * The panes a new age dulls: the deepest ones, and among equals the oldest glass. The window that broke the
 * last age is what the next asks a different question of, so a finished build cannot simply walk in again.
 */
export function wearOut(heirloom: Heirloom, age: number, extra = 0): PaneId[] {
  return heirloom.panes
    .map((pane, i) => ({ pane, i }))
    .sort((a, b) => b.pane.tier - a.pane.tier || a.pane.generation - b.pane.generation || a.i - b.i)
    .slice(0, wornCount(age, extra))
    .map((x) => x.pane.id);
}

export const isWorn = (house: Pick<House, "worn">, id: PaneId): boolean => Boolean(house.worn?.includes(id));

/** A dulled pane fires one tier lower, and goes dark at tier one. */
export const dulled = (house: Pick<House, "worn" | "vow">, id: PaneId, tier: number): number =>
  tier > 0 && isWorn(house, id) ? Math.max(0, tier - ((house.vow ?? 0) >= VOW.longDark ? 2 : 1)) : tier;

/** Adds boss kills to the heirloom's whole history and to the age it is in. */
export function addBossKills(heirloom: Heirloom, n: number): void {
  heirloom.bossKills += n;
  heirloom.ageBossKills = (heirloom.ageBossKills ?? heirloom.bossKills - n) + n;
}

/**
 * A boss that holds a pane keeps it only while that boss still waits on its floor. When an age gives a floor
 * a new boss, the pane passes to the one now there, so nothing can be stranded behind a boss who never returns.
 */
export function rehomeThefts(house: House): void {
  for (const theft of house.thefts) {
    if (!isBossFloor(theft.floor)) continue;
    const boss = bossAt(theft.floor, house.age);
    if (boss && theft.foe !== boss) {
      theft.foe = boss;
      theft.foeName = FOES[boss].name;
    }
  }
}
