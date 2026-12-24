import { describe, expect, it } from "vitest";
import { WORN_CAP, addBossKills, dulled, wearOut, wornCount } from "../src/sim/ages";
import { createBattle, stepBattle } from "../src/sim/combat";
import { createHeirloom, setPane } from "../src/sim/heirloom";
import { temper } from "../src/sim/heroes";
import { breakCurse, createHouse, generateDoors, startRun, winFight } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { deserializeHouse, serializeHouse } from "../src/sim/save";
import type { FoeId, House, Pane, PaneId, Tier } from "../src/sim/types";

const pane = (id: PaneId, tier: Tier, generation: number): Pane => ({ id, tier, by: "Wren", floor: 3, generation });

function houseWith(panes: [PaneId, Tier, number][]): House {
  const house = createHouse(11);
  house.heirloom = createHeirloom();
  for (const [id, tier, gen] of panes) setPane(house.heirloom, pane(id, tier, gen));
  return house;
}

const FULL: [PaneId, Tier, number][] = [["keen", 3, 4], ["barbed", 3, 2], ["leech", 2, 1], ["cleave", 3, 3], ["headsman", 1, 1]];

describe("ages", () => {
  it("dulls one pane in the second age and two after, and none in the first", () => {
    expect([1, 2, 3, 4, 5, 9].map((age) => wornCount(age))).toEqual([0, 1, 2, 2, 2, 2]);
    expect(WORN_CAP).toBeLessThan(5);
  });

  it("dulls the deepest panes, and among equals the oldest", () => {
    const house = houseWith(FULL);
    expect(wearOut(house.heirloom, 2)).toEqual(["barbed"]);
    expect(wearOut(house.heirloom, 4)).toEqual(["barbed", "cleave"]);
    expect(wearOut(house.heirloom, 4, 1)).toEqual(["barbed", "cleave", "keen"]);
  });

  it("fires a dulled pane one tier lower, and a tier-one pane not at all", () => {
    const house = { worn: ["keen", "headsman"] as PaneId[] };
    expect(dulled(house, "keen", 3)).toBe(2);
    expect(dulled(house, "headsman", 1)).toBe(0);
    expect(dulled(house, "leech", 3)).toBe(3);
    expect(dulled(house, "keen", 0)).toBe(0);
  });

  it("makes the same fight weaker when its best pane is dulled", () => {
    const total = (worn: PaneId[] | undefined) => {
      let dealt = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const house = houseWith([["cleave", 3, 1], ["keen", 3, 1]]);
        house.age = 3;
        house.worn = worn;
        const rng = new SeededRng(seed);
        const run = startRun(house, { name: "Wren", classId: "oathknight" }, rng);
        const door = generateDoors(house, 4, rng).find((d) => d.role === "swarm") ?? run.doors[0]!;
        const { battle } = createBattle(house, run, door, rng);
        while (!battle.finished) {
          for (const ev of stepBattle(battle, house, run, rng)) if (ev.type === "attack" && ev.attackerId === "hero") dealt += ev.damage;
        }
      }
      return dealt;
    };
    expect(total(["cleave", "keen"])).toBeLessThan(total(undefined));
  });

  it("breaking the curse starts the next age tempered afresh, with the old window dulled", () => {
    const house = houseWith(FULL);
    addBossKills(house.heirloom, 12);
    expect(temper(house.heirloom)).toBe(10);
    const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(3));
    breakCurse(house, run);
    expect(house.age).toBe(2);
    expect(house.worn).toEqual(["barbed"]);
    expect(temper(house.heirloom)).toBe(0);
    expect(house.heirloom.bossKills).toBeGreaterThanOrEqual(12);
    addBossKills(house.heirloom, 3);
    expect(temper(house.heirloom)).toBe(3);
  });

  it("tempers an old save by its whole history, and gives a later-age save its dulling", () => {
    const old = houseWith(FULL);
    old.age = 3;
    old.heirloom.bossKills = 40;
    const saved = JSON.parse(serializeHouse(old)) as House;
    delete saved.worn;
    delete saved.heirloom.ageBossKills;
    const { house } = deserializeHouse(JSON.stringify(saved));
    expect(temper(house.heirloom)).toBe(10);
    expect(house.worn).toEqual(["barbed", "cleave"]);
    const { house: fresh } = deserializeHouse(serializeHouse(houseWith(FULL)));
    expect(fresh.worn).toBeUndefined();
  });
});

describe("pane memory", () => {
  const bossFight = (slain: FoeId[] | undefined) => {
    let dealt = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const house = houseWith([["keen", 3, 1], ["cleave", 3, 1]]);
      if (slain) house.heirloom.panes[0]!.slain = slain;
      const rng = new SeededRng(seed);
      const run = startRun(house, { name: "Wren", classId: "oathknight" }, rng);
      run.floor = 4;
      run.stake = "keen";
      const door = generateDoors(house, 4, rng)[0]!;
      const { battle } = createBattle(house, run, door, rng);
      while (!battle.finished) {
        for (const ev of stepBattle(battle, house, run, rng)) if (ev.type === "attack" && ev.attackerId === "hero") dealt += ev.damage;
      }
    }
    return dealt;
  };

  it("fires a tier deeper against a boss it slew, and not against another", () => {
    expect(bossFight(["ossuary_king"])).toBeGreaterThan(bossFight(undefined));
    expect(bossFight(["drowned_abbess"])).toBe(bossFight(undefined));
  });

  it("fires a tier deeper against any boss once it has met enough of them", () => {
    expect(bossFight(["drowned_abbess", "hollow_father", "heart_of_crypt"])).toBeGreaterThan(bossFight(["drowned_abbess", "hollow_father"]));
    expect(bossFight(["drowned_abbess", "hollow_father"])).toBe(bossFight(undefined));
  });

  it("etches the pane on the line when its boss falls, once", () => {
    const house = houseWith([["keen", 2, 1], ["ward", 1, 1]]);
    const rng = new SeededRng(5);
    const run = startRun(house, { name: "Wren", classId: "oathknight" }, rng);
    run.floor = 4;
    run.stake = "keen";
    const door = generateDoors(house, 4, rng)[0]!;
    const { battle } = createBattle(house, run, door, rng);
    winFight(house, run, battle, rng);
    expect(house.heirloom.panes.find((p) => p.id === "keen")!.slain).toEqual(["ossuary_king"]);
    expect(house.heirloom.panes.find((p) => p.id === "ward")!.slain).toBeUndefined();
    run.floor = 4;
    run.stake = "keen";
    winFight(house, run, battle, rng);
    expect(house.heirloom.panes.find((p) => p.id === "keen")!.slain).toEqual(["ossuary_king"]);
  });
});

describe("new bosses per age", () => {
  it("gives each age a tower of three bosses, bringing in one of its own", async () => {
    const { bossAt } = await import("../src/sim/foes");
    expect([1, 2, 3, 4, 5, 8].map((a) => [4, 8, 12].map((f) => bossAt(f, a)).join(" "))).toEqual([
      "ossuary_king drowned_abbess heart_of_crypt",
      "ossuary_king bellwright hollow_father",
      "ashen_cantor bellwright hollow_father",
      "gravedigger ashen_cantor heart_of_crypt",
      "gravedigger ashen_cantor first_bearer",
      "gravedigger ashen_cantor first_bearer"
    ]);
  });

  it("passes a pane held by a replaced boss to the one now on its floor", () => {
    const house = houseWith(FULL);
    house.age = 2;
    house.thefts = [{ pane: pane("leech", 2, 1), floor: 4, foe: "ossuary_king", foeName: "The Ossuary King", from: "Wren" }];
    const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(3));
    breakCurse(house, run);
    expect(house.age).toBe(3);
    expect(house.thefts[0]!.foe).toBe("ashen_cantor");
    expect(generateDoors(house, 4, new SeededRng(1))[0]!.theft).toBeDefined();
  });
});

describe("run log", () => {
  it("notes each finished heir with the window it carried, and keeps a bounded list", async () => {
    const { runLogText, LOG_CAP, noteRun } = await import("../src/sim/runlog");
    const { die } = await import("../src/sim/run");
    const house = houseWith(FULL);
    house.heirloom.panes[0]!.slain = ["ossuary_king"];
    house.age = 3;
    house.worn = ["barbed", "cleave"];
    for (let i = 0; i < LOG_CAP + 5; i++) {
      const run = startRun(house, { name: "Wren", classId: "reaver" }, new SeededRng(i + 1));
      run.floor = 7;
      die(house, run, { foe: "skeleton", name: "Skeleton" });
    }
    expect(house.log!.length).toBe(LOG_CAP);
    const text = runLogText(house, 2);
    expect(text.split("\n").length).toBe(4);
    expect(text).toMatch(/age3#\d+ reaver from1 floor7 Skeleton \|/);
    expect(text).toContain("dull barbed,cleave");
    const etched = houseWith([["keen", 3, 1]]);
    etched.heirloom.panes[0]!.slain = ["ossuary_king"];
    expect(noteRun(etched, { generation: 1, age: 1, classId: "reaver", floor: 3, fellTo: "x", won: false }).panes).toEqual(["keen3*1"]);
  });
});

describe("age bosses bring their reach", () => {
  it("scales a taken-over boss floor at the boss's reach, and leaves other floors alone", async () => {
    const { TOWER, depthOf, scaleFloorAt } = await import("../src/sim/foes");
    expect(scaleFloorAt(4, 1)).toBe(TOWER[1][0].depth);
    expect(scaleFloorAt(4, 4)).toBeGreaterThan(scaleFloorAt(4, 1));
    expect(scaleFloorAt(8, 4)).toBe(TOWER[4][1].depth);
    expect(scaleFloorAt(7, 5)).toBe(depthOf(7));
    expect(depthOf(1)).toBe(1);
    expect(depthOf(12)).toBe(20);
  });

  it("makes the Gravedigger hit harder than the Ossuary King it replaces", () => {
    const house = createHouse(9000);
    const rng = new SeededRng(1);
    const run = startRun(house, { name: "Wren", classId: "oathknight" }, rng);
    run.floor = 4;
    const boss = (age: number) => {
      house.age = age;
      const door = generateDoors(house, 4, rng)[0]!;
      return createBattle(house, run, door, new SeededRng(2)).battle.enemies[0]!;
    };
    const king = boss(1);
    const digger = boss(4);
    expect(digger.name).toBe("The Gravedigger");
    expect(digger.maxHp).toBeGreaterThan(king.maxHp);
    expect(digger.atk).toBeGreaterThan(king.atk);
  });
});
