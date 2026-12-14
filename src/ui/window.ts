import { PANES, WINDOW_SIZE } from "../sim/panes";
import type { Heirloom, Pane, PaneId } from "../sim/types";
import { iconSvg } from "./icons";
import { PANE_SHAPES } from "./windowShape";

export interface WindowView {
  /** Slot the player is looking at. */
  selected?: number;
  /** Slots that can be chosen to break or cleanse. */
  targets?: number[];
  /** Panes that just acted; true means a curse collecting its price. */
  firing?: Map<PaneId, boolean>;
  /** Slot that was just set, for the forge flash. */
  fresh?: number;
  /** Panes this age has dulled: drawn dim, with the tier they fire at. */
  worn?: PaneId[];
  /** Panes cannot be pressed (during a fight). */
  inert?: boolean;
}

const clip = (slot: number): string =>
  `polygon(${PANE_SHAPES[slot]!.points.map(([x, y]) => `${x}% ${(y / 1.5).toFixed(2)}%`).join(",")})`;

const pips = (pane: Pane, worn: boolean): string => {
  const tier = worn ? pane.tier - 1 : pane.tier;
  return tier > 1 ? `<i class="pips">${"<b></b>".repeat(tier)}</i>` : "";
};

/** The heirloom itself. Everything it does is a pane you can see here. */
export function windowHtml(heirloom: Heirloom, view: WindowView = {}): string {
  /** Index into the pane list for each place in the window, or -1 for a hole. */
  const at = Array.from({ length: WINDOW_SIZE }, (_, place) => heirloom.panes.findIndex((p, i) => (p.slot ?? i) === place));
  const slots = at.map((slot, place) => {
    const pane = heirloom.panes[slot];
    const [cx, cy] = PANE_SHAPES[place]!.centre;
    const target = view.targets?.includes(slot);
    const bite = pane ? view.firing?.get(pane.id) : undefined;
    const classes = [
      "pane",
      pane ? `pane--${PANES[pane.id].kind}` : "pane--empty",
      pane && view.worn?.includes(pane.id) ? "pane--worn" : "",
      view.selected === slot ? "is-selected" : "",
      target ? "is-target" : view.targets ? "is-dim" : "",
      bite === false ? "is-firing" : bite === true ? "is-biting" : "",
      view.fresh === slot ? "is-fresh" : ""
    ].join(" ");
    const mark = pane
      ? `<span class="pane-mark" style="left:${cx}%;top:${(cy / 1.5).toFixed(2)}%">${iconSvg(pane.id)}${pips(pane, Boolean(view.worn?.includes(pane.id)))}</span>`
      : "";
    const pressable = !view.inert && pane;
    const tag = pressable ? "button" : "div";
    const attrs = pressable
      ? `data-action="pane" data-slot="${slot}" aria-label="${PANES[pane.id].name.replace(/'/g, "&#39;")}"`
      : 'aria-hidden="true"';
    return `<${tag} class="${classes}" ${attrs} data-key="${place}"><span class="pane-glass" style="clip-path:${clip(place)}"></span>${mark}</${tag}>`;
  }).join("");
  // The leading is one drawing over the glass, so states can be outlined along the true pane shapes.
  const leading = PANE_SHAPES.map((shape, place) => {
    const slot = at[place]!;
    const pane = heirloom.panes[slot];
    const bite = pane ? view.firing?.get(pane.id) : undefined;
    const state = [
      view.selected === slot ? "is-selected" : "",
      view.targets?.includes(slot) ? "is-target" : "",
      bite === false ? "is-firing" : bite === true ? "is-biting" : "",
      view.fresh === slot ? "is-fresh" : "",
      pane ? "" : "is-hole"
    ].join(" ").trim();
    return `<polygon class="${state}" points="${shape.points.map((p) => p.join(",")).join(" ")}"/>`;
  }).join("");
  return `<div class="window">${slots}<svg class="leading" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">${leading}</svg></div>`;
}
