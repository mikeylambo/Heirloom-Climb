/**
 * M2 build variety. Run: npx vite-node tuning/variety.ts [houses=120] [seed=9000]
 * Share of winning windows holding each pane, overall and per class.
 */
import { CLASS_IDS } from "../src/sim/heroes";
import { playDynasty } from "../src/sim/bot";
import { PANES } from "../src/sim/panes";
import type { ClassId, PaneId } from "../src/sim/types";

const houses = Number(process.argv[2] ?? 120);
const base = Number(process.argv[3] ?? 9000);
/** Third argument "one": every heir climbs from floor 1 (the choice on the heir screen); default is past the last boss. */
const fromOne = process.argv[4] === "one";
const results = Array.from({ length: houses }, (_, i) => playDynasty(base + i * 37, { prepare: (h) => void (h.fromFloorOne = fromOne) }));
const wins = results.filter((r) => r.window);
const ids = Object.keys(PANES) as PaneId[];
const share = (list: typeof wins, id: PaneId) => list.filter((r) => r.window!.panes.includes(id)).length / Math.max(1, list.length);
console.log(`win ${((100 * wins.length) / houses).toFixed(1)}%  median heirs ${results.map((r) => r.generations).sort((a, b) => a - b)[houses >> 1]}`);
const classes: ClassId[] = CLASS_IDS;
console.log(`${"pane".padEnd(14)} all   ${classes.map((c) => c.slice(0, 6).padEnd(7)).join("")}`);
for (const id of ids) {
  const row = classes.map((c) => `${Math.round(100 * share(wins.filter((r) => r.window!.classId === c), id))}%`.padEnd(7)).join("");
  console.log(`${PANES[id].name.padEnd(14)} ${`${Math.round(100 * share(wins, id))}%`.padEnd(6)}${row}`);
}
const all = ids.map((id) => share(wins, id));
console.log(`max ${Math.round(100 * Math.max(...all))}%  min ${Math.round(100 * Math.min(...all))}%  (goal: max <= 50%, min >= 8%)`);
console.log(`class wins: ${classes.map((c) => `${c} ${wins.filter((r) => r.window!.classId === c).length}`).join(", ")}`);
