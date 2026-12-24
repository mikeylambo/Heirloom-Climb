/**
 * Rooms without a fight. Each one asks a question about the window, never about raw stats:
 * the Glazier writes to it, the Pilgrim threatens it, the Shade reads its history (AGENTS.md, the heirloom rule).
 */
import { isBossFloor, MAX_FLOOR } from "./foes";
import { heroStats } from "./heroes";
import { MAX_TIER, slotOf } from "./heirloom";
import { PANES, WINDOW_SIZE } from "./panes";
import { SeededRng } from "./rng";
import { etch, mergedTitles } from "./titles";
import type { Door, EventId, EventOption, House, Offer, Pane, Run, Tier } from "./types";

export interface EventDef {
  id: EventId;
  name: string;
  /** Shown on the door. Eight words at most. */
  line: string;
}

export const EVENTS: Record<EventId, EventDef> = {
  glazier: { id: "glazier", name: "The Glazier", line: "Deepens one pane, for blood." },
  pilgrim: { id: "pilgrim", name: "The Pilgrim", line: "Carries a pane ahead. It returns deeper." },
  shade: { id: "shade", name: "The Shade", line: "An ancestor answers for the glass." }
};

/** The share of maximum health the Glazier takes. */
export const GLAZIER_COST = 0.25;
/** Floors the Pilgrim carries a pane before it comes home. */
export const PILGRIM_FLOORS = 2;
/** How often a floor has a room without a fight. */
export const EVENT_CHANCE = 0.3;

/** Panes the Glazier could deepen: anything not already as deep as it goes. */
const deepenable = (house: House): Pane[] => house.heirloom.panes.filter((p) => p.tier < MAX_TIER);

/** Panes the Pilgrim would carry: anything but a curse, which clings. Never the last pane in the window. */
const lendable = (house: House): Pane[] =>
  house.lent || house.heirloom.panes.length < 2 ? [] : house.heirloom.panes.filter((p) => PANES[p.id].kind !== "cursed");

/** The oldest glass in the window that a fallen heir set: the Shade who answers for it. */
export function shadeOf(house: House): Pane | undefined {
  return [...house.heirloom.panes]
    .filter((p) => p.generation < house.generation && p.tier < MAX_TIER)
    .sort((a, b) => a.generation - b.generation || a.floor - b.floor)[0];
}

/** Whether a room could ask anything of this window right now. */
function possible(house: House, id: EventId): boolean {
  if (id === "glazier") return deepenable(house).length > 0;
  if (id === "pilgrim") return lendable(house).length > 0;
  return Boolean(shadeOf(house));
}

/**
 * Turns one door into a room without a fight on some floors. Drawn from its own seed so the doors
 * and fights of a floor are the same with or without a room beside them.
 */
export function placeEvent(house: House, floor: number, doors: Door[]): Door[] {
  if (floor < 2 || isBossFloor(floor) || floor >= MAX_FLOOR) return doors;
  const rng = new SeededRng(((house.seed ^ Math.imul(floor, 0x9e3779b1)) + house.generation * 977 + house.age * 131) >>> 0 || 1);
  if (!rng.chance(EVENT_CHANCE)) return doors;
  const ids = (Object.keys(EVENTS) as EventId[]).filter((id) => possible(house, id));
  if (!ids.length) return doors;
  const event = rng.pick(ids);
  // A thief's door is never replaced: the stolen pane must always be reachable.
  const index = doors.findIndex((d) => d.role !== "thief" && d.role !== "boss");
  if (index < 0) return doors;
  const next = [...doors];
  next[index] = { role: "event", reward: "event", foes: [], event };
  return next;
}

/** What the room offers this window. */
export function eventOffer(house: House, event: EventId, run?: Run): Offer {
  let options: EventOption[] = [];
  if (event === "glazier") options = deepenable(house).map((p) => ({ act: "deepen", pane: p.id }));
  else if (event === "pilgrim") options = lendable(house).map((p) => ({ act: "lend", pane: p.id }));
  else {
    const pane = shadeOf(house);
    // Their blessing is only a choice for an heir who is hurt.
    const hurt = !run || run.hp < heroStats(run.heir.classId, house.heirloom).hp;
    options = [...(pane ? [{ act: "deepen", pane: pane.id } as EventOption] : []), ...(hurt ? [{ act: "heal" } as EventOption] : [])];
  }
  return { kind: "event", event, options, panes: [] };
}

const deeper = (tier: Tier): Tier => Math.min(MAX_TIER, tier + 1) as Tier;

/** Does what the chosen option says. Returns false if it no longer applies. */
export function resolveEvent(house: House, run: Run, offer: Extract<Offer, { kind: "event" }>, index: number): boolean {
  const option = offer.options[index];
  if (!option) return false;
  const max = heroStats(run.heir.classId, house.heirloom).hp;
  if (option.act === "heal") {
    run.hp = max;
    return true;
  }
  const slot = slotOf(house.heirloom, option.pane!);
  const pane = house.heirloom.panes[slot];
  if (!pane) return false;
  if (option.act === "deepen") {
    if (pane.tier >= MAX_TIER) return false;
    // The Shade's gift keeps the ancestor's name on the glass; the Glazier's is this heir's work.
    house.heirloom.panes[slot] = offer.event === "shade" ? { ...pane, tier: deeper(pane.tier) } : { ...pane, tier: deeper(pane.tier), by: run.heir.name, floor: run.floor, generation: house.generation };
    if (offer.event === "glazier") run.hp = Math.max(1, Math.round(run.hp - max * GLAZIER_COST));
    return true;
  }
  // Lend: the pane leaves a hole in the window until the pilgrim brings it home.
  if (PANES[pane.id].kind === "cursed" || house.lent) return false;
  house.heirloom.panes.splice(slot, 1);
  house.lent = { pane, floor: Math.min(MAX_FLOOR, run.floor + PILGRIM_FLOORS) };
  return true;
}

/**
 * The pilgrim comes home once an heir reaches the floor: a tier deeper, into its old place if it is free.
 * With the same pane set again meanwhile, the two deepen together. With the window full, it is offered to be set.
 */
export function homecoming(house: House, run: Run): void {
  const lent = house.lent;
  if (!lent || run.floor < lent.floor) return;
  house.lent = undefined;
  const pane: Pane = { ...lent.pane, tier: deeper(lent.pane.tier) };
  etch(pane, "wayfarer");
  const held = house.heirloom.panes.find((p) => p.id === pane.id);
  if (held) {
    held.tier = Math.min(MAX_TIER, held.tier + pane.tier) as Tier;
    held.titles = mergedTitles(held, pane);
    return;
  }
  if (house.heirloom.panes.length < WINDOW_SIZE) {
    const taken = new Set(house.heirloom.panes.map((p) => p.slot));
    let slot = pane.slot !== undefined && !taken.has(pane.slot) ? pane.slot : 0;
    while (taken.has(slot)) slot += 1;
    house.heirloom.panes.push({ ...pane, slot });
    return;
  }
  run.offers.unshift({ kind: "claim", from: "pilgrim", panes: [pane] });
}
