import { describe, expect, it } from "vitest";
import { createBattle, stepBattle } from "../src/sim/combat";
import { playDynasty } from "../src/sim/bot";
import { critChance, critMult, curseOdds, heroStats } from "../src/sim/heroes";
import { MAX_THEFTS, createHeirloom, nextLost, placement, setPane, stealable } from "../src/sim/heirloom";
import { PANES, POWER, WINDOW_SIZE } from "../src/sim/panes";
import { FOES, biomeForFloor, bossAt, floorScale } from "../src/sim/foes";
import { advance, breakCurse, choose, createHouse, die, generateDoors, stakePane, startChoices, startFloor, startRun, winFight } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { deserializeHouse, serializeHouse } from "../src/sim/save";
import type { Pane, PaneId } from "../src/sim/types";

const pane = (id: PaneId, extra: Partial<Pane> = {}): Pane => ({ id, tier: 1, by: "Wren", floor: 1, generation: 1, ...extra });

describe("the window", () => {
  it("never offers a rest to an heir who is certainly at full health", () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const floor of [1, 5, 9]) {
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
    run.floor = 2;
    die(house, run, { foe: "bone_knight", name: "Bone Knight" });
    expect(house.heirloom.panes).toHaveLength(0);
    expect(house.run).toBeUndefined();
    expect(generateDoors(house, 1, rng).some((d) => d.role === "thief")).toBe(false);
    const door = generateDoors(house, 2, rng).find((d) => d.role === "thief")!;
    expect(door.theft!.pane.id).toBe("keen");

    run = startRun(house, { name: "Odile", classId: "oathknight" }, rng);
    run.floor = 2;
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

describe("bosses", () => {
  it("fires the staked pane deeper, and the boss takes that pane, not the newest", () => {
    const rng = new SeededRng(5);
    const house = createHouse(5);
    setPane(house.heirloom, pane("ward"));
    setPane(house.heirloom, pane("crown", { floor: 5 }));
    const run = startRun(house, { name: "Wren", classId: "reaver" }, rng);
    expect(stakePane(house, run, "ward")).toBe(false);
    run.floor = 4;
    run.doors = generateDoors(house, 4, rng);
    expect(stakePane(house, run, "ward")).toBe(true);
    expect(createBattle(house, run, run.doors[0]!, rng).battle.wardLeft).toBe(POWER.ward(2, "reaver"));
    const { theft, lost } = die(house, run, { foe: "ossuary_king", name: "The Ossuary King" });
    expect(theft!.pane.id).toBe("ward");
    expect(lost).toEqual([]);
    expect(house.heirloom.panes.map((p) => p.id)).toEqual(["crown"]);
  });

  it("fears one stakeable pane: set it blunts the special, staked it breaks it", () => {
    const rng = new SeededRng(11);
    const hit = (stake: boolean, set: boolean) => {
      const house = createHouse(11);
      setPane(house.heirloom, pane("keen"));
      if (set) setPane(house.heirloom, pane("ward"));
      const run = startRun(house, { name: "Wren", classId: "reaver" }, rng);
      run.floor = 4;
      run.doors = generateDoors(house, 4, rng);
      if (stake) stakePane(house, run, "ward");
      const { battle } = createBattle(house, run, run.doors[0]!, rng);
      let damage = -1;
      while (!battle.finished && damage < 0) {
        for (const e of stepBattle(battle, house, run, rng)) if (e.type === "boss.special") damage = e.damage;
      }
      return damage;
    };
    expect(FOES.ossuary_king.special!.fears).toEqual(["ward"]);
    expect(hit(true, true)).toBe(0);
  });

  it("lets a curse be staked only on the boss that fears curses, and that boss takes it", () => {
    const house = createHouse(13);
    setPane(house.heirloom, pane("thirst"));
    setPane(house.heirloom, pane("keen"));
    const run = startRun(house, { name: "Wren", classId: "hexblade" }, new SeededRng(13));
    run.floor = 4;
    expect(stakePane(house, run, "thirst")).toBe(false);
    run.floor = 12;
    expect(stakePane(house, run, "thirst")).toBe(true);
    expect(die(house, run, { foe: "heart_of_crypt", name: "Heart of the Crypt" }).theft!.pane.id).toBe("thirst");
  });

  it("cannot be staked a curse", () => {
    const house = createHouse(6);
    setPane(house.heirloom, pane("thirst"));
    const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(6));
    run.floor = 4;
    expect(stakePane(house, run, "thirst")).toBe(false);
  });

  it("gives back every pane it holds, each one deeper", () => {
    const rng = new SeededRng(7);
    const house = createHouse(7);
    const held = (id: PaneId) => ({ pane: pane(id), floor: 4, foe: "ossuary_king" as const, foeName: "The Ossuary King", from: "Wren" });
    house.thefts = [held("keen"), held("ward")];
    const run = startRun(house, { name: "Odile", classId: "oathknight" }, rng);
    run.floor = 4;
    run.doors = generateDoors(house, 4, rng);
    const { battle } = createBattle(house, run, run.doors[0]!, rng);
    battle.won = true;
    winFight(house, run, battle, rng);
    expect(house.thefts).toEqual([]);
    const claims = run.offers.filter((o) => o.kind === "claim" && o.from === "boss");
    expect(claims.flatMap((o) => o.panes).filter((p) => p.id !== "crown").map((p) => [p.id, p.tier])).toEqual([["keen", 2], ["ward", 2]]);
  });

  it("tells every boss door what its special does, in eight words or fewer", () => {
    for (const def of Object.values(FOES).filter((f) => f.special)) {
      expect(def.special!.line.split(" ").length, def.name).toBeLessThanOrEqual(8);
    }
  });

  it("warns which stolen pane is next to go, and reports it when it goes", () => {
    const house = createHouse(8);
    for (const id of ["keen", "ward", "leech", "cleave"] as const) setPane(house.heirloom, pane(id));
    for (let i = 0; i < MAX_THEFTS; i++) {
      expect(nextLost(house)).toBeUndefined();
      const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(i));
      run.floor = 3;
      expect(die(house, run, { foe: "ghoul", name: "Crypt Ghoul" }).lost).toEqual([]);
    }
    const cracked = nextLost(house)!;
    expect(cracked).toBe(house.thefts[0]);
    const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(9));
    run.floor = 3;
    expect(die(house, run, { foe: "ghoul", name: "Crypt Ghoul" }).lost).toEqual([cracked]);
    expect(house.thefts).toHaveLength(MAX_THEFTS);
  });
});

describe("deathless", () => {
  it("collects its price only in the fight after it saves someone", () => {
    const house = createHouse(12);
    setPane(house.heirloom, pane("deathless"));
    const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(12));
    run.floor = 3;
    const door = generateDoors(house, 3, new SeededRng(12))[0]!;
    for (let i = 0; i < 20; i++) expect(createBattle(house, run, door, new SeededRng(i)).events.some((e) => e.type === "pane")).toBe(false);
    run.debt = true;
    const bit = Array.from({ length: 20 }, (_, i) => {
      run.debt = true;
      return createBattle(house, run, door, new SeededRng(i)).events.some((e) => e.type === "pane");
    });
    expect(bit).toContain(true);
    expect(run.debt).toBe(false);
  });
});

describe("ages", () => {
  it("changes what is on the floors, not how hard the numbers hit", () => {
    for (const floor of [1, 7, 15, 20]) expect(floorScale(floor, 2)).toEqual(floorScale(floor, 1));
    expect(biomeForFloor(12, 1)).toBe("catacombs");
    expect(biomeForFloor(12, 2)).toBe("belfry");
    expect(biomeForFloor(4, 2)).toBe("crypt");
  });

  it("puts a new boss on floor 8 from the second age, which fears a pane and says what it does", () => {
    expect(bossAt(8, 1)).toBe("drowned_abbess");
    expect(bossAt(8, 2)).toBe("bellwright");
    expect(bossAt(12, 2)).toBe("hollow_father");
    const special = FOES.bellwright.special!;
    expect(special.fears.length).toBeGreaterThan(0);
    expect(special.line.split(" ").length).toBeLessThanOrEqual(8);
    const house = createHouse(21);
    house.age = 2;
    const door = generateDoors(house, 8, new SeededRng(21))[0]!;
    expect(door.foes[0]).toBe("bellwright");
    const belfry = generateDoors(house, 9, new SeededRng(21)).filter((d) => !d.event);
    expect(belfry.every((d) => d.foes.length >= 2)).toBe(true);
  });

  it("starts the next age when the Heart falls, and the boss it holds a pane for still gives it back", () => {
    const rng = new SeededRng(22);
    const house = createHouse(22);
    house.age = 2;
    house.thefts = [{ pane: pane("keen"), floor: 8, foe: "bellwright", foeName: "The Bellwright", from: "Wren" }];
    const run = startRun(house, { name: "Odile", classId: "oathknight" }, rng);
    run.floor = 8;
    run.doors = generateDoors(house, 8, rng);
    expect(run.doors[0]!.theft?.pane.id).toBe("keen");
    const { battle } = createBattle(house, run, run.doors[0]!, rng);
    battle.won = true;
    winFight(house, run, battle, rng);
    expect(run.offers.flatMap((o) => o.panes).map((p) => p.id)).toEqual(["keen", "hollow"]);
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

describe("the heirloom remembers the way", () => {
  const heir = { name: "Wren", classId: "oathknight" as const };

  it("starts a new heir past the deepest boss killed this age, with that much temper and a forge per boss", () => {
    const house = createHouse(7);
    expect(startFloor(house)).toBe(1);
    expect(startRun(house, heir, new SeededRng(1)).offers).toHaveLength(0);
    house.waypoint = 8;
    const kills = house.heirloom.bossKills;
    const run = startRun(house, heir, new SeededRng(1));
    expect(run.floor).toBe(9);
    expect(house.heirloom.bossKills).toBe(kills + 2);
    expect(run.offers).toHaveLength(2);
    expect(run.offers.flatMap((o) => o.panes.map((p) => p.id))).toContain("crown");
  });

  it("lets the player climb from floor 1 instead, with nothing skipped and nothing credited", () => {
    const house = createHouse(7);
    expect(startChoices(house)).toEqual([]);
    house.waypoint = 8;
    expect(startChoices(house)).toEqual([1, 9]);
    house.fromFloorOne = true;
    const kills = house.heirloom.bossKills;
    const run = startRun(house, heir, new SeededRng(1));
    expect(run.floor).toBe(1);
    expect(run.offers).toHaveLength(0);
    expect(house.heirloom.bossKills).toBe(kills);
  });

  it("forgets the way when a new age begins", () => {
    const house = createHouse(7);
    house.waypoint = 8;
    const run = startRun(house, heir, new SeededRng(1));
    breakCurse(house, run);
    expect(startFloor(house)).toBe(1);
  });
});
