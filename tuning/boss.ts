/**
 * M1 boss pass numbers. Run: npx vite-node tuning/boss.ts [houses=300] [seed=9000]
 * Same seeds every run, so a change can be compared before and after.
 */
import { playDynasty, type DynastyResult, type Policy } from "../src/sim/bot";
import { isBossFloor } from "../src/sim/foes";

const houses = Number(process.argv[2] ?? 300);
/** Fifth argument: how many ages to play; with 2, a second line reports Age 2 alone. */
const ages = Number(process.argv[5] ?? 1);
const base = Number(process.argv[3] ?? 9000);

function measure(policy: Policy) {
  const results: DynastyResult[] = Array.from({ length: houses }, (_, i) => playDynasty(base + i * 37, { policy, ages, maxGenerations: 16 * ages }));
  const deaths = results.flatMap((r) => r.deaths);
  const bossDeaths = deaths.filter((d) => isBossFloor(d.floor)).length;
  const streaky = results.filter((r) => {
    let run = 1;
    for (let i = 1; i < r.deaths.length; i++) {
      const same = isBossFloor(r.deaths[i]!.floor) && r.deaths[i]!.foe === r.deaths[i - 1]!.foe;
      run = same ? run + 1 : 1;
      if (run >= 3) return true;
    }
    return false;
  }).length;
  const thefts = results.reduce((s, r) => s + r.thefts, 0);
  const lost = results.reduce((s, r) => s + r.lost, 0);
  const bossKills = results.reduce((s, r) => s + r.bossKills, 0);
  const wins = results.filter((r) => r.won).length;
  const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(1)}%`;
  console.log(
    `${policy.padEnd(10)} win ${pct(wins, houses)}  boss-floor deaths ${pct(bossDeaths, deaths.length)}  3-straight ${pct(streaky, houses)}  lost for good ${pct(lost, thefts)} (${lost}/${thefts})  heirs per boss kill ${(bossDeaths / Math.max(1, bossKills)).toFixed(2)}`
  );
  if (ages < 2) return;
  // Age 2 alone: only houses that reached it, only deaths in it.
  const reached = results.filter((r) => r.agesBroken.length >= 1);
  const streak2 = reached.filter((r) => {
    const d = r.deaths.filter((x) => x.age === 2);
    let run = 1;
    for (let i = 1; i < d.length; i++) {
      run = isBossFloor(d[i]!.floor) && d[i]!.foe === d[i - 1]!.foe ? run + 1 : 1;
      if (run >= 3) return true;
    }
    return false;
  }).length;
  const d2 = reached.flatMap((r) => r.deaths.filter((x) => x.age === 2));
  const heirs2 = reached.filter((r) => r.agesBroken.length >= 2).map((r) => r.agesBroken[1]! - r.agesBroken[0]!).sort((a, b) => a - b);
  const killers = new Map<string, number>();
  for (const d of d2.filter((x) => isBossFloor(x.floor))) killers.set(d.foe, (killers.get(d.foe) ?? 0) + 1);
  console.log(
    `  age 2   reached ${reached.length}  broken ${pct(heirs2.length, reached.length)}  3-straight ${pct(streak2, reached.length)}  boss-floor deaths ${pct(d2.filter((x) => isBossFloor(x.floor)).length, d2.length)}  median heirs ${heirs2[heirs2.length >> 1] ?? "-"}  boss killers ${[...killers].map(([k, n]) => `${k} ${n}`).join(", ")}`
  );
}

for (const policy of (process.argv[4]?.split(",") ?? ["smart", "first", "random"]) as Policy[]) measure(policy);
