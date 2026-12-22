/**
 * Save codes that jump a playtest to the endgame, made by letting the thoughtful bot play a house until it is whole.
 * Run: npx vite-node tuning/playtest-saves.ts [seed=9000]
 * Prints two codes: a whole heirloom ready to swear Vow I, and the same house back in Age 5 with the way remembered
 * to floor 15, so the next heir climbs to the First Bearer and the fusion can be seen.
 */
import { wearOut } from "../src/sim/ages";
import { playDynasty } from "../src/sim/bot";
import { encodeSave } from "../src/sim/savecode";
import type { House } from "../src/sim/types";

const seed = Number(process.argv[2] ?? 9000);
let house: House | undefined;
const result = playDynasty(seed, { policy: "smart", vows: 0, maxGenerations: 120, prepare: (h) => (house = h) });
if (!result.won || !house?.rose) throw new Error(`seed ${seed} did not make the heirloom whole in 120 heirs`);
const trim = (h: House): House => ({ ...h, log: (h.log ?? []).slice(-12), fallen: h.fallen.slice(-12), run: undefined });

const whole = trim(house);
const before: House = structuredClone(trim(house));
delete before.rose;
delete before.vowsKept;
before.age = 5;
before.waypoint = 15;
before.fromFloorOne = false;
before.heirloom.ageBossKills = 3;
before.worn = wearOut(before.heirloom, 5);

console.log(`Whole after ${result.generations} heirs. Window: ${whole.heirloom.panes.map((p) => `${p.id} ${p.tier}`).join(", ")}`);
console.log(`\nWhole, ready to swear Vow I:\n${encodeSave(whole)}`);
console.log(`\nAge 5, the way remembered to floor 15:\n${encodeSave(before)}`);
