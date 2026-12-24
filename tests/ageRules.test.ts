import { describe, expect, it } from "vitest";
import { AGE_RULES, ageRule, ashOdds, foeAttackMult, underAge } from "../src/sim/ageRules";
import { createHeirloom, setPane } from "../src/sim/heirloom";
import { createHouse } from "../src/sim/run";
import { deserializeHouse, oldFloor, serializeHouse } from "../src/sim/save";
import type { House, PaneId, Tier } from "../src/sim/types";

function houseAt(age: number, panes: [PaneId, Tier][]): House {
  const house = createHouse(5);
  house.age = age;
  house.heirloom = createHeirloom();
  for (const [id, tier] of panes) setPane(house.heirloom, { id, tier, by: "Wren", floor: 2, generation: 1 });
  return house;
}

describe("age rules", () => {
  it("gives the first age no rule and each later age its own", () => {
    expect([1, 2, 3, 4, 5, 9].map((age) => ageRule({ age })?.id)).toEqual([undefined, "relics", "ash", "breadth", "whole", "whole"]);
    for (const rule of Object.values(AGE_RULES)) expect(rule.line.split(" ").length).toBeLessThanOrEqual(12);
  });

  it("each rule deepens only the panes it names", () => {
    const relics = houseAt(2, [["heart", 1], ["keen", 1]]);
    expect(underAge(relics, "heart", 1, 1)).toBe(2);
    expect(underAge(relics, "keen", 1, 1)).toBe(1);
    const breadth = houseAt(4, [["keen", 2]]);
    expect(underAge(breadth, "keen", 1, 1)).toBe(2);
    expect(underAge(breadth, "keen", 2, 2)).toBe(2);
    expect(underAge(breadth, "keen", 0, 1)).toBe(0);
  });

  it("the last age rewards a full window and punishes holes", () => {
    const five: [PaneId, Tier][] = [["keen", 1], ["barbed", 1], ["leech", 1], ["cleave", 1], ["headsman", 1]];
    const full = houseAt(5, five);
    const three = houseAt(5, five.slice(0, 3));
    expect(underAge(full, "keen", 1, 1)).toBe(2);
    expect(underAge(three, "keen", 1, 1)).toBe(1);
    expect(foeAttackMult(full)).toBe(1);
    expect(foeAttackMult(three)).toBeCloseTo(1.2);
    expect(foeAttackMult(houseAt(4, []))).toBe(1);
  });

  it("curses bite more often only in the age of ash", () => {
    expect(ashOdds({ age: 3 }, 0.5)).toBeGreaterThan(0.5);
    expect(ashOdds({ age: 2 }, 0.5)).toBe(0.5);
  });
});

describe("old saves", () => {
  it("moves a 20-floor save into the 12-floor tower, boss for boss", () => {
    expect([1, 3, 5, 9, 10, 15, 16, 20].map(oldFloor)).toEqual([1, 2, 4, 5, 8, 8, 10, 12]);
    const house = houseAt(3, [["keen", 2]]);
    house.waypoint = 15;
    house.deepestFloor = 20;
    const raw = JSON.parse(serializeHouse(house)) as House;
    delete raw.tower;
    raw.run = { floor: 17 } as House["run"];
    raw.worn = ["keen", "barbed", "leech", "cleave"];
    const { house: moved } = deserializeHouse(JSON.stringify(raw));
    expect(moved.waypoint).toBe(8);
    expect(moved.deepestFloor).toBe(12);
    expect(moved.run).toBeUndefined();
    expect(moved.worn).toEqual(["keen"]);
    expect(moved.heirloom.panes[0]!.floor).toBe(1);
    const again = deserializeHouse(serializeHouse(moved)).house;
    expect(again.waypoint).toBe(8);
  });
});
