/**
 * Why a class wins or doesn't. Run: npx vite-node tuning/classes.ts [houses=120] [seed=9000]
 * 1. Held to one class: win rate, heirs needed, where heirs die.
 * 2. Free choice: how often the thoughtful bot picks each class, and how those heirs end.
 */
import { playDynasty } from "../src/sim/bot";
import { CLASS_IDS } from "../src/sim/heroes";
import { isBossFloor } from "../src/sim/foes";
import type { ClassId } from "../src/sim/types";

const houses = Number(process.argv[2] ?? 120);
const base = Number(process.argv[3] ?? 9000);
const classes: ClassId[] = CLASS_IDS;

for (const only of classes) {
  const rs = Array.from({ length: houses }, (_, i) => playDynasty(base + i * 37, { only }));
  const deaths = rs.flatMap((r) => r.deaths);
  const gens = rs.map((r) => r.generations).sort((a, b) => a - b);
  const byFloor = new Map<number, number>();
  for (const d of deaths) byFloor.set(d.floor, (byFloor.get(d.floor) ?? 0) + 1);
  const top = [...byFloor].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([f, n]) => `${f}${isBossFloor(f) ? "B" : ""}:${n}`);
  console.log(
    `only ${only.padEnd(10)} win ${((100 * rs.filter((r) => r.won).length) / houses).toFixed(0)}%  median heirs ${gens[houses >> 1]}  deaths/house ${(deaths.length / houses).toFixed(2)}  boss share ${((100 * deaths.filter((d) => isBossFloor(d.floor)).length) / Math.max(1, deaths.length)).toFixed(0)}%  worst floors ${top.join(" ")}`
  );
}

const free = Array.from({ length: houses }, (_, i) => playDynasty(base + i * 37));
const picks = free.flatMap((r) => r.heirs);
console.log(`free choice picks: ${classes.map((c) => `${c} ${((100 * picks.filter((p) => p === c).length) / picks.length).toFixed(0)}%`).join(", ")}`);
console.log(`first heir picks:  ${classes.map((c) => `${c} ${free.filter((r) => r.heirs[0] === c).length}`).join(", ")}`);
