/**
 * The house as a lineage: epithets its heirs earn and a crest that grows as the heirloom lives through
 * more. Both are read off what the heirloom has done (AGENTS.md, the heirloom rule): nothing here is
 * counted in a fight.
 */
import type { House, Pane, RunNote } from "../sim/types";
import { MAX_FLOOR } from "../sim/foes";
import { iconPath } from "./icons";

/** A name an heir earned by how they carried the heirloom. Absent for most: an epithet is worth having. */
export function epithet(note: Pick<RunNote, "won" | "floor" | "from" | "nth">): string | undefined {
  if (note.won) return "the Curse-breaker";
  if (note.floor >= MAX_FLOOR) return "the Undaunted";
  if ((note.from ?? 1) <= 1 && note.floor >= 8) return "the Long-climber";
  if ((note.nth ?? 0) === 1 && note.floor >= 4) return "the Firstborn";
  return undefined;
}

/** The heir's name with any epithet. */
export const styled = (name: string, note: Parameters<typeof epithet>[0]): string => {
  const e = epithet(note);
  return e ? `${name} ${e}` : name;
};

const FIELDS = ["#7d1f22", "#1f3566", "#1d4b36", "#4a2160", "#1a1418"];
const DIVISIONS = ["pale", "bend", "chevron", "fess"] as const;

/** The pane the house is known by: the one that has fired most, else the oldest. */
function charge(house: House): Pane | undefined {
  const panes = house.heirloom.panes;
  return [...panes].sort((a, b) => (b.fires ?? 0) - (a.fires ?? 0) || a.generation - b.generation)[0];
}

/** Ages broken across every vow, from the house's history. */
const agesBroken = (house: House): number => (house.log ?? []).filter((n) => n.won).length;

/**
 * The house crest. It starts as a plain field with the house's pane, and gains a division at the first
 * age broken, a bordure at the second, a chief at the third, a crown at the fifth, and a star per vow kept.
 */
export function crestSvg(house: House, cls = "crest"): string {
  const seed = house.seed >>> 0;
  const field = FIELDS[seed % FIELDS.length]!;
  const division = DIVISIONS[(seed >>> 3) % DIVISIONS.length]!;
  const ages = agesBroken(house);
  const shield = "M6 4H58V30C58 46 46 56 32 62C18 56 6 46 6 30Z";
  const gold = "#d9b46a";
  const parts: string[] = [`<path d="${shield}" fill="${field}"/>`];
  if (ages >= 1) {
    const shape = {
      pale: `<rect x="25" y="4" width="14" height="60" fill="${gold}" opacity="0.85"/>`,
      bend: `<path d="M6 10 12 4 58 50 52 58Z" fill="${gold}" opacity="0.85"/>`,
      chevron: `<path d="M6 44 32 22 58 44V54L32 32 6 54Z" fill="${gold}" opacity="0.85"/>`,
      fess: `<rect x="6" y="27" width="52" height="11" fill="${gold}" opacity="0.85"/>`
    }[division];
    parts.push(`<g clip-path="url(#crest-clip-${seed})">${shape}</g>`);
  }
  if (ages >= 3) parts.push(`<g clip-path="url(#crest-clip-${seed})"><rect x="6" y="4" width="52" height="12" fill="#efe6d2" opacity="0.9"/></g>`);
  const pane = charge(house);
  if (pane) {
    parts.push(`<circle cx="32" cy="${ages >= 3 ? 34 : 31}" r="12" fill="#120c10" stroke="${gold}" stroke-width="1.2"/>`);
    parts.push(`<path d="${iconPath(pane.id)}" fill="${gold}" fill-rule="evenodd" transform="translate(${32 - 8.4} ${(ages >= 3 ? 34 : 31) - 8.4}) scale(0.7)"/>`);
  }
  parts.push(`<path d="${shield}" fill="none" stroke="${ages >= 2 ? gold : "#8a6a2e"}" stroke-width="${ages >= 2 ? 3.2 : 1.6}"/>`);
  if (ages >= 2) parts.push(`<path d="${shield}" fill="none" stroke="#2a1d0a" stroke-width="0.8" transform="translate(3.2 3.6) scale(0.9)"/>`);
  if (ages >= 5) parts.push(`<path d="M18 2 22 -6 27 0 32 -8 37 0 42 -6 46 2Z" fill="${gold}" stroke="#2a1d0a" stroke-width="0.8"/>`);
  const vows = Math.min(8, house.vowsKept ?? 0);
  for (let i = 0; i < vows; i++) parts.push(`<circle cx="${32 + (i - (vows - 1) / 2) * 6}" cy="69" r="1.8" fill="${gold}"/>`);
  return `<svg class="${cls}" viewBox="0 -10 64 82" aria-label="The crest of the house" role="img"><defs><clipPath id="crest-clip-${seed}"><path d="${shield}"/></clipPath></defs>${parts.join("")}</svg>`;
}
