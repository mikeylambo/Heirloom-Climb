import { describe, expect, it } from "vitest";
import { createBattle, stepBattle } from "../src/sim/combat";
import { playDynasty } from "../src/sim/bot";
import { critChance, critMult, curseOdds, heroStats } from "../src/sim/heroes";
import { createHeirloom, placement, setPane, stealable } from "../src/sim/heirloom";
import { PANES, WINDOW_SIZE } from "../src/sim/panes";
import { advance, choose, createHouse, die, generateDoors, startRun, winFight } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { deserializeHouse, serializeHouse } from "../src/sim/save";
import type { Pane, PaneId } from "../src/sim/types";

const pane = (id: PaneId, extra: Partial<Pane> = {}): Pane => ({ id, tier: 1, by: "Wren", floor: 1, generation: 1, ...extra });

describe("the window", () => {
  it("never offers a rest to an heir who is certainly at full health", () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const floor of [1, 6, 11, 16]) {
        expect(generateDoors(createHouse(seed), floor, new SeededRng(seed)).map((d) => d.reward)).not.toContain("rest");
      }
    }
  });

  it("holds five panes, then demands that one be broken", () => {
    const heirloom = createHeirloom();
    for (const id of ["keen", "ward", "leech", "cleave", "flurry"] as const) expect(setPane(heirloom, pane(id))).toBe(true);
    expect(placement(heirloom, pane("barbed"))).toBe("break");
    expect(setPane(heirloom, pane("barbed"))).toBe(false);
    expect(setPane(heirloom, pane("barbed"), 1)).toBe(true);
    expect(heirloom.panes.map((p) => p.id)).toEqual(["keen", "barbed", "leech", "cleave", "flurry"]);
    expect(heirloom.panes).toHaveLength(WINDOW_SIZE);
  });

  it("keeps every pane in its place when one is lost, and fills the hole next", () => {
    const heirloom = createHeirloom();
    for (const id of ["keen", "ward", "leech"] as const) setPane(heirloom, pane(id));
    heirloom.panes.splice(1, 1);
    expect(heirloom.panes.map((p) => p.slot)).toEqual([0, 2]);
    setPane(heirloom, pane("cleave"));
    expect(heirloom.panes.find((p) => p.id === "cleave")!.slot).toBe(1);
  });

  it("deepens a repeated pane up to three", () => {
    const heirloom = createHeirloom();
    setPane(heirloom, pane("keen"));
    setPane(heirloom, pane("keen"));
    setPane(heirloom, pane("keen"));
    expect(heirloom.panes).toHaveLength(1);
    expect(heirloom.panes[0]!.tier).toBe(3);
    expect(placement(heirloom, pane("keen"))).toBe("full");
    expect(setPane(heirloom, pane("keen"))).toBe(false);
  });

  it("gets its stats only from what is set and its temper", () => {
    const heirloom = createHeirloom();
    const bare = heroStats("reaver", heirloom);
    setPane(heirloom, pane("keen", { bonus: { stat: "atk", amount: 3 } }));
    expect(heroStats("reaver", heirloom).atk).toBe(bare.atk + 3);
    heirloom.panes.length = 0;
    expect(heroStats("reaver", heirloom)).toEqual(bare);
  });
});

describe("luck", () => {
  it("makes crits better and curses kinder", () => {
    expect(critChance(20)).toBeGreaterThan(critChance(6));
    expect(critMult(20)).toBeGreaterThan(critMult(6));
    expect(curseOdds(20, "reaver")).toBeLessThan(curseOdds(6, "reaver"));
    expect(curseOdds(10, "hexblade")).toBeCloseTo(curseOdds(10, "reaver") / 2);
  });
});

describe("theft", () => {
  it("takes the newest earned pane first and never a curse", () => {
    const heirloom = createHeirloom();
    setPane(heirloom, pane("thirst", { floor: 9 }));
    setPane(heirloom, pane("keen", { floor: 8 }));
    setPane(heirloom, pane("crown", { floor: 5 }));
    expect(heirloom.panes[stealable(heirloom)]!.id).toBe("crown");
    heirloom.panes.splice(1);
    expect(stealable(heirloom)).toBe(-1);
  });

  it("puts the thief in the way, and winning brings the pane home deeper", () => {
    const rng = new SeededRng(4);
    const house = createHouse(4);
    setPane(house.heirloom, pane("keen"));
    let run = startRun(house, { name: "Wren", classId: "oathknight" }, rng);
    run.floor = 3;
    die(house, run, { foe: "bone_knight", name: "Bone Knight" });
    expect(house.heirloom.panes).toHaveLength(0);
    expect(house.run).toBeUndefined();
    expect(generateDoors(house, 2, rng).some((d) => d.role === "thief")).toBe(false);
    const door = generateDoors(house, 3, rng).find((d) => d.role === "thief")!;
    expect(door.theft!.pane.id).toBe("keen");

    run = startRun(house, { name: "Odile", classId: "oathknight" }, rng);
    run.floor = 3;
    house.heirloom.bossKills = 10;
    const { battle } = createBattle(house, run, door, rng);
    while (!battle.finished) stepBattle(battle, house, run, rng);
    expect(battle.won).toBe(true);
    winFight(house, run, battle, rng);
    expect(house.thefts).toHaveLength(0);
    expect(choose(house, run, { take: 0 })).toBe(true);
    expect(house.heirloom.panes[0]).toMatchObject({ id: "keen", tier: 2 });
  });
});

describe("altars", () => {
  it("can strip a curse but not another kind of pane", () => {
    const house = createHouse(2);
    const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(2));
    setPane(house.heirloom, pane("keen"));
    setPane(house.heirloom, pane("frenzy"));
    run.offers = [{ kind: "altar", panes: [pane("pyre")] }];
    expect(choose(house, run, { cleanse: 0 })).toBe(false);
    expect(choose(house, run, { cleanse: 1 })).toBe(true);
    expect(house.heirloom.panes.map((p) => p.id)).toEqual(["keen"]);
    expect(advance(house, run, new SeededRng(3))).toBe(false);
    expect(run.floor).toBe(2);
  });
});

describe("determinism and saves", () => {
  it("plays the same dynasty from the same seed", () => {
    expect(playDynasty(77, { policy: "first" })).toEqual(playDynasty(77, { policy: "first" }));
  });

  it("round-trips a run in progress", () => {
    const house = createHouse(9);
    startRun(house, { name: "Wren", classId: "hexblade" }, new SeededRng(9));
    expect(deserializeHouse(serializeHouse(house)).house).toEqual(house);
  });

  it("starts clean from junk or an old save", () => {
    expect(deserializeHouse("{nope", 1).recovered).toBe(true);
    expect(deserializeHouse(JSON.stringify({ schemaVersion: 1, vault: [] }), 1).house.schema).toBe(2);
  });

  it("describes every pane in eight words or fewer", () => {
    for (const def of Object.values(PANES)) {
      expect(def.line.split(" ").length, def.name).toBeLessThanOrEqual(8);
      expect((def.price ?? "").split(" ").length, def.name).toBeLessThanOrEqual(8);
    }
  });
});
