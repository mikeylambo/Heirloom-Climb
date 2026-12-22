/**
 * Pre-playtest pace check. Run: npx vite-node tuning/pace.ts [houses=150] [seed=9000] [speed=2]
 * How long fights run on each band of floors, and how long one heir's climb takes in real time,
 * both for an heir who starts at the waypoint and for one who climbs again from floor 1.
 * Real time = sim seconds / fight speed + the end-of-fight beat. Menus (doors, forge) are not counted.
 */
import { playDynasty } from "../src/sim/bot";
import type { House } from "../src/sim/types";

const houses = Number(process.argv[2] ?? 150);
const base = Number(process.argv[3] ?? 9000);
const speed = Number(process.argv[4] ?? 2);
/** Matches GameController: the end beat counts down at fight speed; the contact beat is real time. */
const endBeat = (won: boolean) => (won ? Math.max(1.1, 0.8 * speed) : Math.max(1.25, 1.5 * speed)) / speed;
const CONTACT = 0.14;
const realSeconds = (sim: number, won: boolean) => sim / speed + endBeat(won) + CONTACT;

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : 0;
};
const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, "0")}s` : `${s.toFixed(1)}s`);

for (const mode of ["waypoint", "from floor 1"] as const) {
  const bands = new Map<string, number[]>();
  const heirs: { floors: number; seconds: number; start: number }[] = [];
  for (let i = 0; i < houses; i++) {
    let cur: { gen: number; floors: number; seconds: number; start: number } | null = null;
    const flush = () => cur && heirs.push({ floors: cur.floors, seconds: cur.seconds, start: cur.start });
    playDynasty(base + i * 37, {
      prepare: (house: House) => {
        if (mode === "from floor 1") house.fromFloorOne = true;
      },
      onFight: (f) => {
        if (!cur || cur.gen !== f.generation) {
          flush();
          cur = { gen: f.generation, floors: 0, seconds: 0, start: f.startFloor };
        }
        cur.floors += 1;
        cur.seconds += realSeconds(f.seconds, f.won);
        const band = f.boss ? "boss" : f.floor <= 4 ? "1-4" : f.floor <= 9 ? "6-9" : f.floor <= 14 ? "11-14" : "16-19";
        (bands.get(band) ?? bands.set(band, []).get(band)!).push(f.seconds);
      }
    });
    flush();
  }
  console.log(`\n${mode}  (${houses} houses, ${speed}x)`);
  for (const band of ["1-4", "6-9", "11-14", "16-19", "boss"]) {
    const xs = bands.get(band) ?? [];
    if (!xs.length) continue;
    console.log(`  floors ${band.padEnd(6)} fight median ${fmt(pct(xs, 0.5) / speed).padStart(6)}  p90 ${fmt(pct(xs, 0.9) / speed).padStart(6)}  (n=${xs.length})`);
  }
  const later = heirs.filter((h) => h.start > 1);
  const all = mode === "waypoint" ? later : heirs;
  console.log(`  one heir's climb: median ${pct(all.map((h) => h.floors), 0.5)} fights, ${fmt(pct(all.map((h) => h.seconds), 0.5))} in fights (p90 ${fmt(pct(all.map((h) => h.seconds), 0.9))})${mode === "waypoint" ? ` [heirs after the first, n=${all.length}]` : ` [n=${all.length}]`}`);
}
