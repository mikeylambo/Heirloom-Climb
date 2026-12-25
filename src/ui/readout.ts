import { PANES } from "../sim/panes";
import type { Heirloom, PaneId } from "../sim/types";
import { iconSvg } from "./icons";

/** What each pane did in one fight: times it fired, times it bit, times it answered a boss's special. */
export interface FightTally {
  fired: Partial<Record<PaneId, number>>;
  bit: Partial<Record<PaneId, number>>;
  feared: Partial<Record<PaneId, number>>;
  /** The boss special a feared pane answered, for the line. */
  special?: string;
  /** The panes in the window when the fight began. A pane set since then has no part in the account. */
  ids: PaneId[];
}

export const emptyTally = (ids: PaneId[] = []): FightTally => ({ fired: {}, bit: {}, feared: {}, ids });

const times = (n: number): string => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** What a pane did, in its own verb. */
const FIRED: Record<PaneId, (n: number) => string> = {
  keen: (n) => `struck again ${times(n)}`,
  barbed: (n) => `cut back ${times(n)}`,
  leech: (n) => `drank ${times(n)}`,
  ward: (n) => `blocked ${count(n, "hit")}`,
  cleave: (n) => `spilled over ${times(n)}`,
  firstblood: (n) => `opened ${count(n, "foe")}`,
  headsman: (n) => `struck the wounded ${times(n)}`,
  flurry: (n) => `added ${count(n, "strike")}`,
  young: () => "quickened the heir",
  kindred: () => "shielded the heir",
  saint: (n) => `took ${count(n, "bite")}`,
  crown: (n) => `raised ${count(n, "shield")}`,
  tear: () => "pulled the heir back",
  hollow: (n) => `stopped ${count(n, "heal")}`,
  heart: () => "",
  thirst: () => "",
  frenzy: () => "",
  pyre: () => "",
  deathless: () => "raised the heir"
};

/** What a curse's price did. */
const BIT: Partial<Record<PaneId, (n: number) => string>> = {
  thirst: (n) => `bit ${times(n)}`,
  frenzy: (n) => `let ${count(n, "blow")} land harder`,
  pyre: (n) => `spoiled ${count(n, "heal")}`,
  deathless: () => "started this fight wounded"
};

/** Panes that work on every blow without a moment of their own. */
const ALWAYS: Partial<Record<PaneId, string>> = {
  heart: "beat in every blow",
  thirst: "thirsted all fight",
  frenzy: "raged all fight",
  pyre: "burned every foe struck"
};

/** One line per pane in the window, in window order. */
export function tallyLines(heirloom: Heirloom, tally: FightTally): { id: PaneId; text: string; idle: boolean; bite: boolean }[] {
  const panes = [...heirloom.panes].filter((p) => tally.ids.includes(p.id)).sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
  const lines = panes.map((pane) => {
    const id = pane.id;
    const fired = tally.fired[id] ?? 0;
    const bit = tally.bit[id] ?? 0;
    const feared = tally.feared[id] ?? 0;
    const parts: string[] = [];
    if (fired) parts.push(FIRED[id](fired));
    if (feared) parts.push(`blunted ${tally.special ?? "the special"}${feared > 1 ? ` ${times(feared)}` : ""}`);
    if (!parts.length && ALWAYS[id]) parts.push(ALWAYS[id]!);
    if (bit && BIT[id]) parts.push(BIT[id]!(bit));
    const text = parts.filter(Boolean).join(", ");
    return { id, text: text || "did nothing", idle: !text, bite: Boolean(bit) };
  });
  // A pane the killer took is gone from the window, but it was in the fight.
  const held = new Set(heirloom.panes.map((p) => p.id));
  const taken = tally.ids.filter((id) => !held.has(id)).map((id) => ({ id, text: "was taken", idle: false, bite: true }));
  return [...lines, ...taken];
}

/** The window's account of the last fight, for the rail under the glass. */
export function readoutHtml(heirloom: Heirloom, tally: FightTally | undefined, title = "Last fight"): string {
  const lines = tally ? tallyLines(heirloom, tally) : [];
  if (!lines.length) return "";
  const rows = lines
    .map(
      (l) => `<li class="${l.idle ? "is-idle" : ""} ${l.bite ? "is-bite" : ""}">${iconSvg(l.id)}<span><b>${PANES[l.id].name}</b> ${l.text}</span></li>`
    )
    .join("");
  return `<section class="readout" aria-label="${title}"><span class="readout-title">${title}</span><ul>${rows}</ul></section>`;
}
