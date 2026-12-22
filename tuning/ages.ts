/**
 * The age ladder for thoughtful play, with each age boss's reach overridable.
 * Run: npx vite-node tuning/ages.ts [houses=60] [seed=9000] [reach overrides, e.g. gravedigger=14,ashen_cantor=15]
 * Per age: median heirs to break it, the share of its deaths on boss floors, and who did the killing.
 */
import { playDynasty } from "../src/sim/bot";
import { AGE_REACH, isBossFloor } from "../src/sim/foes";

const houses = Number(process.argv[2] ?? 60);
const base = Number(process.argv[3] ?? 9000);
for (const kv of (process.argv[4] ?? "").split(",").filter(Boolean)) {
  const [k, v] = kv.split("=");
  (AGE_REACH as Record<string, number>)[k!] = Number(v);
}
const ages = 5;
const results = Array.from({ length: houses }, (_, i) => playDynasty(base + i * 37, { policy: "smart", ages, maxGenerations: 16 * ages }));
const line: string[] = [];
for (let age = 1; age <= ages; age++) {
  const heirs = results.filter((r) => r.agesBroken.length >= age).map((r) => r.agesBroken[age - 1]! - (age > 1 ? r.agesBroken[age - 2]! : 0)).sort((a, b) => a - b);
  const d = results.flatMap((r) => r.deaths.filter((x) => x.age === age));
  const killers = new Map<string, number>();
  for (const x of d.filter((y) => isBossFloor(y.floor))) killers.set(x.foe, (killers.get(x.foe) ?? 0) + 1);
  const top = [...killers].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}`).join(", ");
  line.push(`age ${age}: broken ${heirs.length}/${houses} median ${heirs[heirs.length >> 1] ?? "-"} p90 ${heirs[Math.floor(heirs.length * 0.9)] ?? "-"} deaths ${d.length}  ${top}`);
}
const lost = results.reduce((s, r) => s + r.lost, 0), thefts = results.reduce((s, r) => s + r.thefts, 0);
// Houses that lost three heirs in a row to the same boss (the M1 measure).
const streaky = results.filter((r) => {
  let run = 1;
  for (let i = 1; i < r.deaths.length; i++) {
    run = isBossFloor(r.deaths[i]!.floor) && r.deaths[i]!.foe === r.deaths[i - 1]!.foe ? run + 1 : 1;
    if (run >= 3) return true;
  }
  return false;
}).length;
const won = results.filter((r) => r.won).length;
console.log(`reach ${JSON.stringify(AGE_REACH)}  won ${won}/${houses}  lost ${((100 * lost) / Math.max(1, thefts)).toFixed(1)}%  3-straight ${((100 * streaky) / houses).toFixed(1)}%`);
console.log(line.join("\n"));
