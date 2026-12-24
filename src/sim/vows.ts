import { FINAL_AGE, rehomeThefts } from "./ages";
import { ashOdds } from "./ageRules";
import { paneOf } from "./heirloom";
import type { House, PaneId } from "./types";

/**
 * The endgame. Breaking the fifth age's curse makes the heirloom whole: the five panes in the window fuse into a
 * rose window, and those five are hallowed. After that the house may swear vows, one at a time and in order. A vow
 * is a harder rule that threatens the window; it is kept by breaking all five ages again under it, and each vow kept
 * is etched on the frame. Vows stack: swearing the third also holds the first two.
 *
 * Heirloom rule: the rose reads the window's history (the panes that made it whole), and every vow threatens it.
 */

export interface VowDef {
  name: string;
  /** Eight words at most. */
  line: string;
}

export const VOWS: readonly VowDef[] = [
  { name: "Lean Forge", line: "Forges offer two panes, not three." },
  { name: "Bitter Glass", line: "Curses bite more often." },
  { name: "Dust", line: "Each age dulls one more pane." },
  { name: "Plain Return", line: "Won-back panes come home no deeper." },
  { name: "the High Tower", line: "Bosses hit harder and last longer." },
  { name: "Short Memory", line: "Thieves hold two panes, not three." },
  { name: "the Fearless", line: "A staked fear only blunts a boss." },
  { name: "the Dark Rose", line: "The rose no longer lights." }
];

export { VOW, VOW_DIALS } from "./vowRules";
import { VOW, VOW_DIALS } from "./vowRules";

export const NUMERAL = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII"] as const;

/** The vow being held: 0 before any is sworn. */
export const vowOf = (house: Pick<House, "vow">): number => house.vow ?? 0;
export const holds = (house: Pick<House, "vow">, rule: number): boolean => vowOf(house) >= rule;
export const vowName = (n: number): string => `Vow ${NUMERAL[n]}: ${VOWS[n - 1]!.name.replace(/^the /, "The ")}`;

/** Whether the heirloom is whole: the fifth age has fallen at least once. */
export const isWhole = (house: Pick<House, "rose">): boolean => Boolean(house.rose);

/** The next vow the house may swear, if any: only once the heirloom is whole and the vow held is kept. */
export function nextVow(house: House): number | undefined {
  if (!house.rose || house.age <= FINAL_AGE) return undefined;
  const n = vowOf(house) + 1;
  return (house.vowsKept ?? 0) >= vowOf(house) && n <= VOWS.length ? n : undefined;
}

/**
 * The curse of the fifth age is broken. The first time, the window as it stands fuses into the rose, and its
 * panes are hallowed. Under a vow, the vow is kept.
 */
export function makeWhole(house: House): { fused: boolean; kept?: number } {
  const fused = !house.rose;
  if (fused) house.rose = { panes: house.heirloom.panes.map((p) => p.id), generation: house.generation };
  const vow = vowOf(house);
  if (vow > (house.vowsKept ?? 0)) {
    house.vowsKept = vow;
    return { fused, kept: vow };
  }
  return { fused };
}

/** Swears the next vow: the tower starts over from the first age, with the window as it is. */
export function swearVow(house: House): boolean {
  const n = nextVow(house);
  if (!n || house.run) return false;
  house.vow = n;
  house.age = 1;
  house.waypoint = 0;
  house.fromFloorOne = false;
  house.heirloom.ageBossKills = 0;
  house.worn = [];
  rehomeThefts(house);
  return true;
}

/** A hallowed pane is one of the five that made the heirloom whole. */
export const isHallowed = (house: Pick<House, "rose">, id: PaneId): boolean => Boolean(house.rose?.panes.includes(id));

/** The rose is lit while every hallowed pane is set in the window together. Lit, they fire a tier deeper. */
export const roseLit = (house: Pick<House, "rose" | "heirloom" | "vow">): boolean =>
  !holds(house, VOW.darkRose) && Boolean(house.rose && house.rose.panes.length && house.rose.panes.every((id) => paneOf(house.heirloom, id)));

/** How many tiers lower a dulled pane fires: one, or two under the Long Dark. */
export const dullBy = (house: Pick<House, "vow">): number => (holds(house, VOW.longDark) ? 2 : 1);

/** Curse odds under the vow held. */
export const bitter = (house: Pick<House, "vow"> & { age?: number }, odds: number): number =>
  ashOdds(house, holds(house, VOW.bitterGlass) ? Math.min(0.95, odds * VOW_DIALS.bitter) : odds);
