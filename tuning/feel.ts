/**
 * M3 check: can each pane be told apart with the sound off? Lists the non-colour cues per pane and flags any pair that
 * shares both silhouette and motion. Run: npx vite-node tuning/feel.ts
 */
import { iconPath } from "../src/ui/icons";
import { PANE_FX } from "../src/ui/paneFx";
import { PANES } from "../src/sim/panes";
import type { PaneId } from "../src/sim/types";

const ids = Object.keys(PANES) as PaneId[];
for (const id of ids) {
  const f = PANE_FX[id];
  console.log(`${PANES[id].name.padEnd(14)} over ${f.at.padEnd(5)} ${f.motion.padEnd(13)} shake ${f.trauma.toFixed(2)} hold ${f.hitstopMs}ms`);
}
let clashes = 0;
for (const a of ids) for (const b of ids) if (a < b && (iconPath(a) === iconPath(b) || PANE_FX[a].motion === PANE_FX[b].motion)) clashes++;
console.log(`pairs sharing a silhouette or a motion: ${clashes} of ${(ids.length * (ids.length - 1)) / 2}`);
