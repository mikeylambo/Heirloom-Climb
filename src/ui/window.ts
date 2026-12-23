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
  /** Panes that made the heirloom whole. */
  hallowed?: PaneId[];
  /** The rose above the window: absent before the heirloom is whole, then lit or dark. */
  rose?: boolean;
  /** The heirloom has just become whole: the panes flare in turn and the rose assembles. */
  fusing?: boolean;
  /** How many tiers a dulled pane loses (two under the Long Dark). */
  dullBy?: number;
  /** Vows kept, etched along the sill. */
  vowsKept?: number;
}

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/** The rose window: eight petals round a boss of glass, drawn over the arch. */
function roseHtml(lit: boolean): string {
  const petals = Array.from({ length: 8 }, (_, i) => `<ellipse cx="50" cy="26" rx="9" ry="20" transform="rotate(${i * 45} 50 50)"/>`).join("");
  return `<svg class="rose ${lit ? "is-lit" : ""}" viewBox="0 0 100 100" role="img" aria-label="${lit ? "Rose window, lit" : "Rose window, dark"}">
    <circle class="rose-rim" cx="50" cy="50" r="47"/>
    <g class="rose-petals">${petals}</g>
    <circle class="rose-heart" cx="50" cy="50" r="11"/>
  </svg>`;
}

const clip = (slot: number): string =>
  `polygon(${PANE_SHAPES[slot]!.points.map(([x, y]) => `${x}% ${(y / 1.5).toFixed(2)}%`).join(",")})`;

const pips = (pane: Pane, worn: boolean, view: WindowView): string => {
  const tier = worn ? pane.tier - (view.dullBy ?? 1) : pane.tier;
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
      pane && view.hallowed?.includes(pane.id) ? "pane--hallowed" : "",
      view.selected === slot ? "is-selected" : "",
      target ? "is-target" : view.targets ? "is-dim" : "",
      bite === false ? "is-firing" : bite === true ? "is-biting" : "",
      view.fresh === slot ? "is-fresh" : ""
    ].join(" ");
    const mark = pane
      ? `<span class="pane-mark" style="left:${cx}%;top:${(cy / 1.5).toFixed(2)}%">${iconSvg(pane.id)}${pips(pane, Boolean(view.worn?.includes(pane.id)), view)}${pane.titles?.length ? `<i class="etch" aria-label="Etched">${iconSvg("etch")}</i>` : ""}</span>`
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
  const rose = view.rose === undefined ? "" : roseHtml(view.rose);
  const vows = view.vowsKept ? `<div class="vows" aria-label="Vows kept: ${view.vowsKept}">${NUMERALS.slice(0, view.vowsKept).map((n) => `<span>${n}</span>`).join("")}</div>` : "";
  return `<div class="window ${view.rose === undefined ? "" : "window--whole"} ${view.fusing ? "window--fusing" : ""}">${slots}<svg class="leading" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">${leading}</svg>${rose}</div>${vows}`;
}
