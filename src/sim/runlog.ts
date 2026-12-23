import { PANES } from "./panes";
import { temper } from "./heroes";
import type { House, RunNote } from "./types";

/** The most runs a house keeps notes on. Old ones fall off the front. */
export const LOG_CAP = 120;

/** One line per finished heir, written when the heir falls or wins. */
export function noteRun(house: House, note: Omit<RunNote, "panes" | "temper" | "worn" | "nth" | "vow" | "slots">): RunNote {
  const full: RunNote = {
    ...note,
    nth: (house.log ?? []).filter((n) => n.age === note.age && (n.vow ?? 0) === (house.vow ?? 0)).length + 1,
    ...(house.vow ? { vow: house.vow } : {}),
    panes: house.heirloom.panes.map((p) => `${p.id}${p.tier}${p.slain?.length ? `*${p.slain.length}` : ""}`),
    slots: house.heirloom.panes.map((p, i) => p.slot ?? i),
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
      `g${n.generation} ${n.vow ? `v${n.vow} ` : ""}age${n.age}${n.nth ? `#${n.nth}` : ""} ${n.classId} ${n.from ? `from${n.from} ` : ""}floor${n.floor}${n.won ? " WON" : ` ${n.fellTo}`}${n.stake ? ` stake ${n.stake}` : ""} | ${n.panes.join(" ")} | t${n.temper}${n.worn ? ` | dull ${n.worn.join(",")}` : ""}`
  );
  const names = house.heirloom.panes.map((p) => `${PANES[p.id].name} ${p.tier}`).join(", ");
  return [`Heirloom Climb, ${house.vow ? `vow ${house.vow}, ` : ""}${house.rose ? "whole, " : ""}age ${house.age}, generation ${house.generation}, deepest floor ${house.deepestFloor}`, `Window now: ${names || "empty"}`, ...rows].join("\n");
}
