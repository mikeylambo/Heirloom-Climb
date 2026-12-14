import type { Heirloom, House, PaneId } from "./types";

/** The most panes a new age can dull. The window has five. */
export const WORN_CAP = 4;

/** Age 1 is the tower as it is. Age 2 dulls two of the heirloom's panes, and each age after one more, up to the cap. */
export const wornCount = (age: number): number => (age <= 1 ? 0 : Math.min(WORN_CAP, age));

/**
 * The panes a new age dulls: the deepest ones, and among equals the oldest glass. The window that broke the
 * last age is what the next asks a different question of, so a finished build cannot simply walk in again.
 */
export function wearOut(heirloom: Heirloom, age: number): PaneId[] {
  return heirloom.panes
    .map((pane, i) => ({ pane, i }))
    .sort((a, b) => b.pane.tier - a.pane.tier || a.pane.generation - b.pane.generation || a.i - b.i)
    .slice(0, wornCount(age))
    .map((x) => x.pane.id);
}

export const isWorn = (house: Pick<House, "worn">, id: PaneId): boolean => Boolean(house.worn?.includes(id));

/** A dulled pane fires one tier lower, and goes dark at tier one. */
export const dulled = (house: Pick<House, "worn">, id: PaneId, tier: number): number => (tier > 0 && isWorn(house, id) ? tier - 1 : tier);

/** Adds boss kills to the heirloom's whole history and to the age it is in. */
export function addBossKills(heirloom: Heirloom, n: number): void {
  heirloom.bossKills += n;
  heirloom.ageBossKills = (heirloom.ageBossKills ?? heirloom.bossKills - n) + n;
}
