import { describe, expect, it } from "vitest";
import { createBattle } from "../src/sim/combat";
import { createHeirloom, maxThefts, recovered, setPane, steal } from "../src/sim/heirloom";
import { breakCurse, createHouse, die, generateDoors, startRun } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { deserializeHouse, serializeHouse } from "../src/sim/save";
import { FINAL_AGE, LONG_DARK_VOW, dulled } from "../src/sim/ages";
import { SHORT_MEMORY_VOW } from "../src/sim/heirloom";
import { VOW, VOWS, bitter, isHallowed, nextVow, roseLit, swearVow } from "../src/sim/vows";
import type { House, Pane, PaneId, Tier } from "../src/sim/types";

const pane = (id: PaneId, tier: Tier): Pane => ({ id, tier, by: "Wren", floor: 3, generation: 1 });
const FIVE: [PaneId, Tier][] = [["keen", 3], ["barbed", 3], ["leech", 2], ["cleave", 3], ["headsman", 1]];

function wholeHouse(): House {
  const house = createHouse(21);
  house.heirloom = createHeirloom();
  for (const [id, tier] of FIVE) setPane(house.heirloom, pane(id, tier));
  house.age = FINAL_AGE;
  const run = startRun(house, { name: "Wren", classId: "oathknight" }, new SeededRng(1));
  run.floor = 20;
  breakCurse(house, run);
  return house;
}

describe("the rose window", () => {
  it("fuses the window as it stands when the fifth age falls, once", () => {
    const house = wholeHouse();
    expect(house.rose?.panes).toEqual(FIVE.map(([id]) => id));
    expect(roseLit(house)).toBe(true);
    expect(isHallowed(house, "keen")).toBe(true);
    // A later fifth age does not fuse it again.
    const before = house.rose;
    house.age = FINAL_AGE;
    breakCurse(house, startRun(house, { name: "Bram", classId: "reaver" }, new SeededRng(2)));
    expect(house.rose).toBe(before);
  });

  it("stays dark under the last vow", () => {
    const house = wholeHouse();
    house.vow = VOW.darkRose;
    expect(roseLit(house)).toBe(false);
  });

  it("goes dark when a hallowed pane leaves the window", () => {
    const house = wholeHouse();
    steal(house, "ossuary_king", "The Ossuary King", 5, "Wren", 0);
    expect(roseLit(house)).toBe(false);
  });

  it("is never there before the heirloom is whole", () => {
    expect(createHouse(3).rose).toBeUndefined();
    expect(nextVow(createHouse(3))).toBeUndefined();
  });
});

describe("vows", () => {
  it("swears in order, restarts the ages, and keeps the window", () => {
    const house = wholeHouse();
    expect(nextVow(house)).toBe(1);
    expect(swearVow(house)).toBe(true);
    expect(house).toMatchObject({ vow: 1, age: 1, waypoint: 0, worn: [] });
    expect(house.heirloom.panes).toHaveLength(5);
    // Not again until this one is kept.
    expect(nextVow(house)).toBeUndefined();
    house.age = FINAL_AGE;
    const kept = breakCurse(house, startRun(house, { name: "Bram", classId: "reaver" }, new SeededRng(2)));
    expect(kept).toEqual({ fused: false, kept: 1 });
    expect(nextVow(house)).toBe(2);
  });

  it("stops after the last vow", () => {
    const house = wholeHouse();
    house.vow = VOWS.length;
    house.vowsKept = VOWS.length;
    expect(nextVow(house)).toBeUndefined();
  });

  it("each rule bites from its vow on", () => {
    // Bitter Glass.
    expect(bitter({ vow: 1 }, 0.2)).toBe(0.2);
    expect(bitter({ vow: 2 }, 0.2)).toBeCloseTo(0.26);
    // Short Memory.
    expect(SHORT_MEMORY_VOW).toBe(VOW.shortMemory);
    expect(maxThefts({ vow: VOW.shortMemory - 1 })).toBe(3);
    expect(maxThefts({ vow: VOW.shortMemory })).toBe(2);
    // The Long Dark.
    expect(LONG_DARK_VOW).toBe(VOW.longDark);
    expect(dulled({ worn: ["keen"], vow: VOW.longDark - 1 }, "keen", 3)).toBe(2);
    expect(dulled({ worn: ["keen"], vow: VOW.longDark }, "keen", 3)).toBe(1);
    expect(dulled({ worn: ["keen"], vow: VOW.longDark }, "keen", 2)).toBe(0);
    // Plain Return.
    const theft = { pane: pane("keen", 2), floor: 5, foe: "ossuary_king" as const, foeName: "x", from: "Wren" };
    expect(recovered(theft, "Bram", 3).tier).toBe(3);
    expect(recovered(theft, "Bram", 3, false).tier).toBe(2);
  });

  it("the High Tower makes bosses hit harder", () => {
    const house = wholeHouse();
    house.age = 1;
    const run = startRun(house, { name: "Wren", classId: "oathknight" }, new SeededRng(1));
    run.floor = 5;
    const boss = (vow: number) => {
      house.vow = vow;
      return createBattle(house, run, generateDoors(house, 5, new SeededRng(3))[0]!, new SeededRng(2)).battle.enemies[0]!;
    };
    expect(boss(VOW.highTower).maxHp).toBeGreaterThan(boss(VOW.highTower - 1).maxHp);
  });

  it("the Grasp (on no vow for now) takes a second pane on a boss floor", () => {
    const house = wholeHouse();
    house.vow = VOW.grasp;
    house.age = 1;
    const run = startRun(house, { name: "Wren", classId: "oathknight" }, new SeededRng(1));
    run.floor = 5;
    const loss = die(house, run, { foe: "ossuary_king", name: "The Ossuary King" });
    expect(loss.theft).toBeDefined();
    expect(loss.also).toBeDefined();
    expect(house.heirloom.panes).toHaveLength(3);
  });

  it("the rose and vows survive a save", () => {
    const house = wholeHouse();
    swearVow(house);
    const back = deserializeHouse(serializeHouse(house)).house;
    expect(back.rose).toEqual(house.rose);
    expect(back.vow).toBe(1);
  });
});
