/**
 * M1 boss pass numbers. Run: npx vite-node tuning/boss.ts [houses=300] [seed=9000]
 * Same seeds every run, so a change can be compared before and after.
 */
import { playDynasty, type DynastyResult, type Policy } from "../src/sim/bot";
import { isBossFloor } from "../src/sim/foes";

const houses = Number(process.argv[2] ?? 300);
const base = Number(process.argv[3] ?? 9000);

function measure(policy: Policy) {
  const results: DynastyResult[] = Array.from({ length: houses }, (_, i) => playDynasty(base + i * 37, { policy }));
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
}

for (const policy of (process.argv[4]?.split(",") ?? ["smart", "first", "random"]) as Policy[]) measure(policy);
