/**
 * Titles etched on a pane by what it has lived through. They are the game's achievements, kept on
 * the glass that earned them rather than in a list beside it (docs/parked.md, slayer titles). A title
 * changes nothing in a fight: it is the window's history made visible.
 */
import type { House, Pane, TitleId } from "./types";

export interface TitleDef {
  id: TitleId;
  name: string;
  /** How it was earned, in at most eight words. */
  line: string;
}

export const TITLES: Record<TitleId, TitleDef> = {
  avenger: { id: "avenger", name: "Avenger", line: "Won back from the one who took it." },
  wayfarer: { id: "wayfarer", name: "Wayfarer", line: "Carried up the tower by a pilgrim." },
  witness: { id: "witness", name: "Witness", line: "In the window when an age fell." },
  old: { id: "old", name: "Old Glass", line: "Carried by five heirs." },
  bloodied: { id: "bloodied", name: "Bloodied", line: "Fired a hundred times." },
  storied: { id: "storied", name: "Storied", line: "Fired five hundred times." }
};

/** Heirs a pane must outlast for Old Glass, and fires for Bloodied and Storied. */
export const OLD_GLASS = 5;
export const BLOODIED = 100;
export const STORIED = 500;

/** Etches a title on a pane. Returns true if it is new. */
export function etch(pane: Pane, title: TitleId): boolean {
  if (pane.titles?.includes(title)) return false;
  pane.titles = [...(pane.titles ?? []), title];
  return true;
}

/** Two copies of a pane deepening together keep every title either one had. */
export const mergedTitles = (a: Pane, b: Pane): TitleId[] | undefined => {
  const all = [...new Set([...(a.titles ?? []), ...(b.titles ?? [])])];
  return all.length ? all : undefined;
};

/** A pane fired in a fight: counted for life, and etched at the marks. */
export function noteFire(pane: Pane): void {
  pane.fires = (pane.fires ?? 0) + 1;
  if (pane.fires >= BLOODIED) etch(pane, "bloodied");
  if (pane.fires >= STORIED) etch(pane, "storied");
}

/** An heir's climb ended: every pane still in the window has been carried once more. */
export function noteCarried(house: House): void {
  for (const pane of house.heirloom.panes) {
    pane.carried = (pane.carried ?? 0) + 1;
    if (pane.carried >= OLD_GLASS) etch(pane, "old");
  }
}

/** Every title in the window, as `paneId:title`, to tell what was etched since the last look. */
export const titleKeys = (house: House): string[] => house.heirloom.panes.flatMap((p) => (p.titles ?? []).map((t) => `${p.id}:${t}`));
