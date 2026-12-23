import { rehomeThefts, wearOut } from "./ages";
import { PANES, WINDOW_SIZE } from "./panes";
import { createHouse } from "./run";
import type { House } from "./types";

/** New key for the five-pane rules. Saves from the old rules are left untouched under their own key. */
export const SAVE_KEY = "heirloom_climb_house_v2";

export const serializeHouse = (house: House): string => JSON.stringify(house);

/** Always returns a playable house, whatever it is handed. */
export function deserializeHouse(raw: string | null | undefined, fallbackSeed = Date.now() >>> 0): { house: House; recovered: boolean } {
  const fresh = () => createHouse(fallbackSeed);
  if (!raw) return { house: fresh(), recovered: false };
  try {
    const parsed = JSON.parse(raw) as Partial<House> | null;
    const panes = parsed?.heirloom?.panes;
    if (parsed?.schema !== 2 || !Array.isArray(panes)) return { house: fresh(), recovered: true };
    const base = fresh();
    const valid = (p: unknown) => Boolean(p && typeof p === "object" && (p as { id: string }).id in PANES);
    const house: House = {
      ...base,
      ...parsed,
      schema: 2,
      heirloom: { ...base.heirloom, ...parsed.heirloom, panes: panes.filter(valid).slice(0, WINDOW_SIZE) },
      thefts: Array.isArray(parsed.thefts) ? parsed.thefts.filter((t) => valid(t?.pane)) : [],
      fallen: Array.isArray(parsed.fallen) ? parsed.fallen : [],
      lent: parsed.lent && valid(parsed.lent.pane) && typeof parsed.lent.floor === "number" ? parsed.lent : undefined
    };
    const taken = new Set<number>();
    for (const pane of house.heirloom.panes) {
      let slot = pane.slot ?? 0;
      while (taken.has(slot) || slot < 0 || slot >= WINDOW_SIZE) slot = (slot + 1) % WINDOW_SIZE;
      pane.slot = slot;
      taken.add(slot);
    }
    // A house saved in a later age before ages dulled anything gets the dulling it would have had.
    if (house.age >= 2 && !house.worn) house.worn = wearOut(house.heirloom, house.age);
    rehomeThefts(house);
    const run = house.run;
    if (run && (!run.heir || !Array.isArray(run.doors) || !run.doors.length || !Array.isArray(run.offers))) house.run = undefined;
    return { house, recovered: false };
  } catch {
    return { house: fresh(), recovered: true };
  }
}
