/**
 * The vow ladder for thoughtful play: heirs to make the heirloom whole, then heirs to keep each vow.
 * Run: npx vite-node tuning/vows.ts [houses=30] [seed=9000] [vows=8] [overrides, e.g. highTower=1,vow.shortMemory=99]
 * A house gets at most 60 heirs per stage, so a wall shows as kept < reached.
 */
import { playDynasty } from "../src/sim/bot";
import { VOW, VOW_DIALS } from "../src/sim/vows";

const houses = Number(process.argv[2] ?? 30);
const base = Number(process.argv[3] ?? 9000);
const vows = Number(process.argv[4] ?? 8);
for (const kv of (process.argv[5] ?? "").split(",").filter(Boolean)) {
  const [k, v] = kv.split("=");
  // `vow.<rule>=n` moves a rule to another vow (99 takes it off); anything else is a dial.
  if (k!.startsWith("vow.")) (VOW as Record<string, number>)[k!.slice(4)] = Number(v);
  else (VOW_DIALS as Record<string, number>)[k!] = Number(v);
}
console.log(`dials ${JSON.stringify(VOW_DIALS)} vows ${JSON.stringify(VOW)}`);
const results = Array.from({ length: houses }, (_, i) => playDynasty(base + i * 37, { policy: "smart", vows, maxGenerations: 60 * (vows + 1) }));
for (let stage = 0; stage <= vows; stage++) {
  const reached = results.filter((r) => r.vowsKept.length >= stage);
  const heirs = reached.filter((r) => r.vowsKept.length > stage).map((r) => r.vowsKept[stage]! - (stage ? r.vowsKept[stage - 1]! : 0)).sort((a, b) => a - b);
  console.log(`${stage ? `vow ${stage}` : "whole "}  reached ${reached.length}  kept ${heirs.length}  median heirs ${heirs[heirs.length >> 1] ?? "-"}  p90 ${heirs[Math.floor(heirs.length * 0.9)] ?? "-"}`);
}
const lost = results.reduce((s, r) => s + r.lost, 0), thefts = results.reduce((s, r) => s + r.thefts, 0);
console.log(`lost for good ${((100 * lost) / Math.max(1, thefts)).toFixed(1)}%  total heirs median ${results.map((r) => r.generations).sort((a, b) => a - b)[houses >> 1]}`);
