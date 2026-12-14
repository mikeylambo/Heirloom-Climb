import { PANES } from "./panes";
import { temper } from "./heroes";
import type { House, RunNote } from "./types";

/** The most runs a house keeps notes on. Old ones fall off the front. */
export const LOG_CAP = 120;

/** One line per finished heir, written when the heir falls or wins. */
export function noteRun(house: House, note: Omit<RunNote, "panes" | "temper" | "worn">): RunNote {
  const full: RunNote = {
    ...note,
    panes: house.heirloom.panes.map((p) => `${p.id}${p.tier}${p.slain?.length ? `*${p.slain.length}` : ""}`),
    temper: temper(house.heirloom),
    ...(house.worn?.length ? { worn: [...house.worn] } : {})
  };
  house.log = [...(house.log ?? []), full].slice(-LOG_CAP);
  return full;
}

/** Plain text a player can paste: the window each heir carried, where it ended, and what the age had dulled. */
export function runLogText(house: House, last = 40): string {
  const rows = (house.log ?? []).slice(-last).map(
    (n) =>
      `g${n.generation} age${n.age} ${n.classId} floor${n.floor}${n.won ? " WON" : ` ${n.fellTo}`} | ${n.panes.join(" ")} | t${n.temper}${n.worn ? ` | dull ${n.worn.join(",")}` : ""}`
  );
  const names = house.heirloom.panes.map((p) => `${PANES[p.id].name} ${p.tier}`).join(", ");
  return [`Heirloom Climb, age ${house.age}, generation ${house.generation}, deepest floor ${house.deepestFloor}`, `Window now: ${names || "empty"}`, ...rows].join("\n");
}
