/**
 * Each age after the first bends one rule of the window, so a new age asks a new question rather than
 * the same one with its deepest glass dulled. Every rule reads what is in the window (AGENTS.md, the
 * heirloom rule), and none multiplies a foe's stats on its own.
 */
import { PANES, WINDOW_SIZE } from "./panes";
import type { House, PaneId } from "./types";

export type AgeRuleId = "relics" | "ash" | "breadth" | "whole";

export interface AgeRule {
  id: AgeRuleId;
  /** The age's name, as the heir screen shows it. */
  name: string;
  /** What it does, in at most twelve words. */
  line: string;
}

export const AGE_RULES: Record<AgeRuleId, AgeRule> = {
  relics: { id: "relics", name: "The Age of Relics", line: "Boss relics fire a tier deeper. Killers want them most." },
  ash: { id: "ash", name: "The Age of Ash", line: "Curses fire a tier deeper, and bite more often." },
  breadth: { id: "breadth", name: "The Age of Breadth", line: "Panes still at tier I fire as tier II." },
  whole: { id: "whole", name: "The Age of the Whole", line: "A full window fires a tier deeper. Each hole emboldens foes." }
};

const BY_AGE: (AgeRuleId | undefined)[] = [undefined, undefined, "relics", "ash", "breadth", "whole"];

/** The rule this age holds, if any. The first age is the tower as it is; vows start the ages over. */
export function ageRule(house: { age?: number }): AgeRule | undefined {
  const id = BY_AGE[Math.min(5, Math.max(1, house.age ?? 1))];
  return id ? AGE_RULES[id] : undefined;
}

/** How much more often curses bite in the Age of Ash. */
export const ASH_BITE = 1.3;
/** How much harder foes strike for each empty place, in the Age of the Whole. */
export const HOLE_ATTACK = 0.1;

/** The tier a pane fires at under this age's rule, from the tier it would otherwise fire at. `held` is its set tier. */
export function underAge(house: House, id: PaneId, tier: number, held: number): number {
  if (!tier) return tier;
  switch (ageRule(house)?.id) {
    case "relics":
      return PANES[id].kind === "earned" ? tier + 1 : tier;
    case "ash":
      return PANES[id].kind === "cursed" ? tier + 1 : tier;
    case "breadth":
      return held === 1 ? tier + 1 : tier;
    case "whole":
      return house.heirloom.panes.length >= WINDOW_SIZE ? tier + 1 : tier;
    default:
      return tier;
  }
}

/** The share foes strike harder by in this age: the Age of the Whole punishes holes. */
export const foeAttackMult = (house: House): number =>
  ageRule(house)?.id === "whole" ? 1 + HOLE_ATTACK * Math.max(0, WINDOW_SIZE - house.heirloom.panes.length) : 1;

/** Curse odds under this age. */
export const ashOdds = (house: { age?: number }, odds: number): number => (ageRule(house)?.id === "ash" ? Math.min(0.95, odds * ASH_BITE) : odds);
