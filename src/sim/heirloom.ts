import { PANES, WINDOW_SIZE } from "./panes";
import type { FoeId, Heirloom, House, Pane, Theft, Tier } from "./types";

export const MAX_TIER = 3;
export const MAX_THEFTS = 3;

export function createHeirloom(): Heirloom {
  return { name: "Vane's Edge", panes: [], kills: 0, bossKills: 0 };
}

export const slotOf = (heirloom: Heirloom, id: Pane["id"]): number => heirloom.panes.findIndex((p) => p.id === id);
export const paneOf = (heirloom: Heirloom, id: Pane["id"]): Pane | undefined => heirloom.panes[slotOf(heirloom, id)];

export type Placement = "deepen" | "fill" | "break" | "full";

/** What setting this pane would do. "full" means it is already as deep as it goes. */
export function placement(heirloom: Heirloom, pane: Pane): Placement {
  const held = paneOf(heirloom, pane.id);
  if (held) return held.tier >= MAX_TIER ? "full" : "deepen";
  return heirloom.panes.length < WINDOW_SIZE ? "fill" : "break";
}

const deeper = (a: Tier, by: number): Tier => Math.min(MAX_TIER, a + by) as Tier;

/**
 * Sets a pane into the window. A repeat deepens the one already there; a full window needs
 * `breakSlot`, and whatever was in it is gone. Returns false if nothing changed.
 */
export function setPane(heirloom: Heirloom, pane: Pane, breakSlot?: number): boolean {
  switch (placement(heirloom, pane)) {
    case "full":
      return false;
    case "deepen": {
      const slot = slotOf(heirloom, pane.id);
      const held = heirloom.panes[slot]!;
      heirloom.panes[slot] = {
        ...held,
        tier: deeper(held.tier, pane.tier),
        bonus: pane.bonus ?? held.bonus,
        by: pane.by,
        floor: pane.floor,
        generation: pane.generation
      };
      return true;
    }
    case "fill": {
      const taken = new Set(heirloom.panes.map((p) => p.slot));
      let slot = 0;
      while (taken.has(slot)) slot += 1;
      heirloom.panes.push({ ...pane, slot });
      return true;
    }
    case "break":
      if (breakSlot === undefined || !heirloom.panes[breakSlot]) return false;
      heirloom.panes[breakSlot] = { ...pane, slot: heirloom.panes[breakSlot]!.slot };
      return true;
  }
}

/** The pane a killer takes: the newest earned one, else the newest forged one. Curses cling. */
export function stealable(heirloom: Heirloom): number {
  let best = -1;
  let rank = -1;
  heirloom.panes.forEach((pane, i) => {
    const kind = PANES[pane.id].kind;
    if (kind === "cursed") return;
    const score = (kind === "earned" ? 1_000_000 : 0) + pane.generation * 100 + pane.floor + i / 10;
    if (score > rank) {
      rank = score;
      best = i;
    }
  });
  return best;
}

export interface Loss {
  theft?: Theft;
  /** A second pane taken (the vow of the Grasp). */
  also?: Theft;
  /** Thefts pushed off the end of the list: those panes are gone for good. */
  lost: Theft[];
}

/** The theft that falls off the list if one more pane is taken. Shown cracked, so it is never a surprise. */
export const nextLost = (house: House): Theft | undefined => (house.thefts.length >= maxThefts(house) ? house.thefts[0] : undefined);

/** How many thefts can be hunted at once. The vow of Short Memory makes it two. */
export const maxThefts = (house: Pick<House, "vow">): number => ((house.vow ?? 0) >= SHORT_MEMORY_VOW ? MAX_THEFTS - 1 : MAX_THEFTS);

/** The vow that brings Short Memory (kept here, not imported, so the rules below the vows do not import them). */
export const SHORT_MEMORY_VOW = 6;

/** A killer takes a pane: the one in `slot` if given (a stake), else the newest earned one. */
export function steal(house: House, foe: FoeId, foeName: string, floor: number, from: string, slot = stealable(house.heirloom)): Loss {
  // Curses cling, unless one was staked on the boss that fears it.
  if (slot < 0 || !house.heirloom.panes[slot]) return { lost: [] };
  const [pane] = house.heirloom.panes.splice(slot, 1);
  const theft: Theft = { pane: pane!, floor, foe, foeName, from };
  house.thefts.push(theft);
  // Only so many thieves can be hunted; the oldest takes its prize for good, and the player is told.
  const cap = maxThefts(house);
  const lost = house.thefts.length > cap ? house.thefts.splice(0, house.thefts.length - cap) : [];
  return { theft, lost };
}

/** A pane won back comes home one tier deeper (no deeper under the vow of Plain Return). */
export function recovered(theft: Theft, by: string, generation: number, deepen = true): Pane {
  return { ...theft.pane, tier: deepen ? deeper(theft.pane.tier, 1) : theft.pane.tier, by, generation };
}
