import { describe, expect, it } from "vitest";
import { createBattleSession, stepBattle } from "../src/sim/combat";
import { createStarterRelic, createStarterWeapon } from "../src/sim/data/items";
import { generateHeirCandidates, startRun } from "../src/sim/dynasty";
import { addOrDeepenCurse } from "../src/sim/heirloom";
import { SeededRng } from "../src/sim/rng";
import { createFreshDynasty } from "../src/sim/save";
import type { RouteNode } from "../src/sim/types";

const floor1Node: RouteNode = {
  id: "f1-crypt",
  floor: 1,
  biome: "crypt",
  type: "crypt",
  label: "Crypt Hall",
  enemyPreview: ["Crypt Skeleton"],
  rewardHint: "Loot"
};

const boss5Node: RouteNode = {
  id: "f5-boss",
  floor: 5,
  biome: "crypt",
  type: "boss",
  label: "The Ossuary King",
  enemyPreview: ["The Ossuary King"],
  bossId: "ossuary_king",
  rewardHint: "Boss"
};

describe("ATB combat & class passives", () => {
  it("resolves Floor 1 combat cleanly and emits semantic events", () => {
    const rng = new SeededRng(42);
    const save = createFreshDynasty(42);
    const heir = generateHeirCandidates(save, rng)[0]!;
    const run = startRun(save, heir, save.vault[0]!.id, rng);
    const { session, events: startEvents } = createBattleSession(save, run, floor1Node, rng);

    expect(startEvents[0]?.type).toBe("battle.start");
    const allEvents = [...startEvents];
    let ticks = 0;
    while (!session.finished && ticks < 500) {
      allEvents.push(...stepBattle(session, save, run, 0.1, rng));
      ticks++;
    }

    expect(session.finished).toBe(true);
    expect(session.won).toBe(true);
    expect(allEvents.some((e) => e.type === "attack")).toBe(true);
    expect(allEvents.some((e) => e.type === "battle.won")).toBe(true);
  });

  it("triggers Bloodthirst DoT death cleanly without soft-locking", () => {
    const rng = new SeededRng(77);
    const save = createFreshDynasty(77);
    const heir = generateHeirCandidates(save, rng)[0]!;
    const run = startRun(save, heir, save.vault[0]!.id, rng);
    addOrDeepenCurse(run.weapon, "bloodthirst");
    addOrDeepenCurse(run.weapon, "bloodthirst");
    addOrDeepenCurse(run.weapon, "bloodthirst");
    run.hp = 4;

    const { session } = createBattleSession(save, run, boss5Node, rng);
    session.hero.hp = 3;
    const events = stepBattle(session, save, run, 1.05, rng);

    expect(session.finished).toBe(true);
    expect(session.won).toBe(false);
    expect(events.some((e) => e.type === "dot" && e.kind === "bloodthirst")).toBe(true);
    expect(events.some((e) => e.type === "battle.lost")).toBe(true);
  });

  it("activates Duelist Opening Gambit at 65%+ ATB and Hexblade Hex stacks", () => {
    const rng = new SeededRng(101);
    const save = createFreshDynasty(101);
    const candidates = generateHeirCandidates(save, rng);
    const duelist = { ...candidates[0]!, classId: "duelist" as const };
    const runDuelist = startRun(save, duelist, save.vault[0]!.id, rng);
    const { session: duelSess } = createBattleSession(save, runDuelist, floor1Node, rng);
    expect(duelSess.hero.atb).toBeGreaterThanOrEqual(0.65);

    const hexblade = { ...candidates[0]!, classId: "hexblade" as const };
    const runHex = startRun(save, hexblade, save.vault[0]!.id, rng);
    runHex.weapon = createStarterWeapon("hex-w");
    runHex.relic = createStarterRelic(false, "hex-r");
    addOrDeepenCurse(runHex.weapon, "hexed");
    const { session: hexSess } = createBattleSession(save, runHex, boss5Node, rng);
    const events = [];
    for (let i = 0; i < 40 && !hexSess.finished; i++) {
      events.push(...stepBattle(hexSess, save, runHex, 0.1, rng));
    }
    expect(events.some((e) => e.type === "status" && e.label === "HEX")).toBe(true);
  });

  it("triggers Oathknight Bulwark Counter on every 3rd hit taken", () => {
    const rng = new SeededRng(303);
    const save = createFreshDynasty(303);
    const heir = { ...generateHeirCandidates(save, rng)[0]!, classId: "oathknight" as const };
    const run = startRun(save, heir, save.vault[0]!.id, rng);
    const { session } = createBattleSession(save, run, boss5Node, rng);

    const events = [];
    for (let i = 0; i < 180 && !session.finished; i++) {
      events.push(...stepBattle(session, save, run, 0.1, rng));
    }
    expect(events.some((e) => e.type === "counter" && e.label === "BULWARK")).toBe(true);
  });
});
