import { describe, expect, it } from "vitest";
import { EVENTS, GLAZIER_COST, PILGRIM_FLOORS, eventOffer, shadeOf } from "../src/sim/events";
import { isBossFloor } from "../src/sim/foes";
import { heroStats } from "../src/sim/heroes";
import { advance, breakCurse, choose, createHouse, enterRoom, generateDoors, startRun } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { deserializeHouse, serializeHouse } from "../src/sim/save";
import { playDynasty } from "../src/sim/bot";
import type { Door, House, Pane, PaneId } from "../src/sim/types";

const pane = (id: PaneId, slot: number, extra: Partial<Pane> = {}): Pane => ({ id, tier: 1, slot, by: "Wren", floor: 2, generation: 1, ...extra });

function houseWith(ids: PaneId[]): House {
  const house = createHouse(11);
  house.generation = 3;
  house.heirloom.panes = ids.map((id, i) => pane(id, i, { by: i === 0 ? "Aldous" : "Wren", generation: i === 0 ? 1 : 2, floor: 3 + i }));
  startRun(house, { name: "Maud", classId: "oathknight" }, new SeededRng(3));
  return house;
}

/** Puts a room behind the first door of the current floor. */
function room(house: House, event: Door["event"]): void {
  house.run!.doors[0] = { role: "event", reward: "event", foes: [], event };
  expect(enterRoom(house, house.run!, 0)).toBe(true);
}

describe("rooms without a fight", () => {
  it("appear on some ordinary floors, never on the first, a boss floor, or over a thief", () => {
    let rooms = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const house = houseWith(["ward", "keen"]);
      house.seed = seed;
      house.thefts = [{ pane: pane("leech", 2), floor: 2, foe: "ghoul", foeName: "Ghoul", from: "Wren" }];
      for (let floor = 1; floor <= 20; floor++) {
        const doors = generateDoors(house, floor, new SeededRng(seed * 31 + floor));
        const events = doors.filter((d) => d.event);
        if (floor === 1 || isBossFloor(floor)) expect(events).toHaveLength(0);
        expect(events.length).toBeLessThanOrEqual(1);
        if (floor >= 2 && !isBossFloor(floor)) expect(doors.some((d) => d.role === "thief")).toBe(true);
        rooms += events.length;
      }
    }
    expect(rooms).toBeGreaterThan(60 * 15 * 0.15);
    expect(rooms).toBeLessThan(60 * 15 * 0.45);
  });

  it("the Glazier deepens a pane for a quarter of the heir's health, and never kills", () => {
    const house = houseWith(["ward", "keen"]);
    const run = house.run!;
    const max = heroStats(run.heir.classId, house.heirloom).hp;
    run.hp = max;
    room(house, "glazier");
    expect(choose(house, run, { take: 1 })).toBe(true);
    expect(house.heirloom.panes[1]).toMatchObject({ id: "keen", tier: 2, by: "Maud" });
    expect(run.hp).toBe(Math.round(max - max * GLAZIER_COST));
    run.hp = 3;
    run.offers = [eventOffer(house, "glazier")];
    expect(choose(house, run, { take: 0 })).toBe(true);
    expect(run.hp).toBe(1);
  });

  it("the Pilgrim leaves a hole, then brings the pane home a tier deeper to its old place", () => {
    const house = houseWith(["ward", "keen", "leech"]);
    const run = house.run!;
    const from = run.floor;
    room(house, "pilgrim");
    expect(choose(house, run, { take: 1 })).toBe(true);
    expect(house.heirloom.panes.map((p) => p.id)).toEqual(["ward", "leech"]);
    expect(house.lent).toMatchObject({ pane: { id: "keen" }, floor: from + PILGRIM_FLOORS });
    const rng = new SeededRng(5);
    for (let i = 0; i < PILGRIM_FLOORS - 1; i++) advance(house, run, rng);
    expect(house.lent).toBeDefined();
    advance(house, run, rng);
    expect(house.lent).toBeUndefined();
    expect(house.heirloom.panes.find((p) => p.id === "keen")).toMatchObject({ tier: 2, slot: 1 });
  });

  it("a pilgrim coming home to a full window is offered to be set", () => {
    const house = houseWith(["ward", "keen"]);
    const run = house.run!;
    room(house, "pilgrim");
    choose(house, run, { take: 0 });
    house.heirloom.panes.push(pane("leech", 0), pane("cleave", 2), pane("flurry", 3), pane("barbed", 4));
    const rng = new SeededRng(5);
    for (let i = 0; i < PILGRIM_FLOORS; i++) advance(house, run, rng);
    expect(run.offers[0]).toMatchObject({ kind: "claim", from: "pilgrim", panes: [{ id: "ward", tier: 2 }] });
  });

  it("a pane still lent when the age falls returns to the next heir's first floor", () => {
    const house = houseWith(["ward", "keen"]);
    room(house, "pilgrim");
    choose(house, house.run!, { take: 0 });
    breakCurse(house, house.run!);
    startRun(house, { name: "Ida", classId: "reaver" }, new SeededRng(9));
    expect(house.lent).toBeUndefined();
    expect(house.heirloom.panes.find((p) => p.id === "ward")?.tier).toBe(2);
  });

  it("the Shade answers for the oldest glass a fallen heir set, and keeps their name on it", () => {
    const house = houseWith(["ward", "keen"]);
    expect(shadeOf(house)).toMatchObject({ id: "ward", by: "Aldous" });
    room(house, "shade");
    expect(choose(house, house.run!, { take: 0 })).toBe(true);
    expect(house.heirloom.panes[0]).toMatchObject({ id: "ward", tier: 2, by: "Aldous" });
  });

  it("keeps a lent pane through a save", () => {
    const house = houseWith(["ward", "keen"]);
    room(house, "pilgrim");
    choose(house, house.run!, { take: 0 });
    expect(deserializeHouse(serializeHouse(house)).house.lent?.pane.id).toBe("ward");
  });

  it("every room fits the eight-word door line", () => {
    for (const def of Object.values(EVENTS)) expect(def.line.split(" ").length).toBeLessThanOrEqual(8);
  });

  it("thoughtful play still walks into rooms and breaks the curse", () => {
    const result = playDynasty(4242);
    expect(result.won).toBe(true);
  });
});
