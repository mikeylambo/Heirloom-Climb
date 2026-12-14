import { describe, expect, it } from "vitest";
import { WORN_CAP, addBossKills, dulled, wearOut, wornCount } from "../src/sim/ages";
import { createBattle, stepBattle } from "../src/sim/combat";
import { createHeirloom, setPane } from "../src/sim/heirloom";
import { temper } from "../src/sim/heroes";
import { breakCurse, createHouse, generateDoors, startRun } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { deserializeHouse, serializeHouse } from "../src/sim/save";
import type { House, Pane, PaneId, Tier } from "../src/sim/types";

const pane = (id: PaneId, tier: Tier, generation: number): Pane => ({ id, tier, by: "Wren", floor: 3, generation });

function houseWith(panes: [PaneId, Tier, number][]): House {
  const house = createHouse(11);
  house.heirloom = createHeirloom();
  for (const [id, tier, gen] of panes) setPane(house.heirloom, pane(id, tier, gen));
  return house;
}

const FULL: [PaneId, Tier, number][] = [["keen", 3, 4], ["barbed", 3, 2], ["leech", 2, 1], ["cleave", 3, 3], ["headsman", 1, 1]];

describe("ages", () => {
  it("dulls more panes each age, up to a cap, and none in the first", () => {
    expect([1, 2, 3, 4, 5, 9].map(wornCount)).toEqual([0, 2, 3, 4, 4, 4]);
    expect(WORN_CAP).toBeLessThan(5);
  });

  it("dulls the deepest panes, and among equals the oldest", () => {
    const house = houseWith(FULL);
    expect(wearOut(house.heirloom, 2)).toEqual(["barbed", "cleave"]);
    expect(wearOut(house.heirloom, 4)).toEqual(["barbed", "cleave", "keen", "leech"]);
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
    expect(house.worn).toEqual(["barbed", "cleave"]);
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
    expect(house.worn).toEqual(["barbed", "cleave", "keen"]);
    const { house: fresh } = deserializeHouse(serializeHouse(houseWith(FULL)));
    expect(fresh.worn).toBeUndefined();
  });
});
