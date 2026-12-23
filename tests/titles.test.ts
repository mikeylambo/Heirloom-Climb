import { describe, expect, it } from "vitest";
import { setPane, createHeirloom } from "../src/sim/heirloom";
import { breakCurse, choose, createHouse, die, startRun, winFight } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { BLOODIED, OLD_GLASS, STORIED, noteFire, titleKeys } from "../src/sim/titles";
import type { Battle } from "../src/sim/combat";
import type { House, Pane, PaneId } from "../src/sim/types";

const pane = (id: PaneId, slot: number, extra: Partial<Pane> = {}): Pane => ({ id, tier: 1, slot, by: "Wren", floor: 2, generation: 1, ...extra });

function climbing(ids: PaneId[]): House {
  const house = createHouse(5);
  house.heirloom.panes = ids.map((id, i) => pane(id, i));
  startRun(house, { name: "Maud", classId: "reaver" }, new SeededRng(5));
  return house;
}

describe("titles etched on the glass", () => {
  it("etches Avenger on a pane won back from the thief who took it", () => {
    const house = climbing(["ward"]);
    const run = house.run!;
    const theft = { pane: pane("keen", 1), floor: 2, foe: "ghoul" as const, foeName: "Ghoul", from: "Wren" };
    house.thefts = [theft];
    const door = { role: "thief" as const, reward: "claim" as const, foes: ["ghoul" as const], theft };
    winFight(house, run, { door, hero: { hp: run.hp } } as unknown as Battle, new SeededRng(1));
    expect(choose(house, run, { take: 0 })).toBe(true);
    expect(house.heirloom.panes.find((p) => p.id === "keen")?.titles).toEqual(["avenger"]);
  });

  it("etches Witness on every pane in the window when an age falls", () => {
    const house = climbing(["ward", "keen"]);
    breakCurse(house, house.run!);
    expect(titleKeys(house)).toEqual(["ward:witness", "keen:witness"]);
  });

  it("etches Old Glass on a pane that has outlasted five heirs", () => {
    // A curse clings, so no killer takes it and it outlasts every heir.
    const house = climbing(["thirst"]);
    for (let i = 0; i < OLD_GLASS; i++) {
      if (!house.run) startRun(house, { name: `Heir ${i}`, classId: "reaver" }, new SeededRng(i));
      expect(house.heirloom.panes[0]!.titles ?? []).not.toContain("old");
      die(house, house.run!, { foe: "skeleton", name: "Skeleton" });
    }
    expect(house.heirloom.panes[0]!.titles).toContain("old");
  });

  it("etches Bloodied and Storied by fires over the pane's life", () => {
    const p = pane("ward", 0);
    for (let i = 0; i < BLOODIED - 1; i++) noteFire(p);
    expect(p.titles).toBeUndefined();
    noteFire(p);
    expect(p.titles).toEqual(["bloodied"]);
    for (let i = BLOODIED; i < STORIED; i++) noteFire(p);
    expect(p.titles).toEqual(["bloodied", "storied"]);
  });

  it("keeps both copies' titles when a pane deepens", () => {
    const heirloom = createHeirloom();
    setPane(heirloom, pane("ward", 0, { titles: ["witness"] }));
    setPane(heirloom, pane("ward", 0, { titles: ["avenger"] }));
    expect(heirloom.panes[0]).toMatchObject({ tier: 2, titles: ["witness", "avenger"] });
  });

  it("notes the heir's name and where each pane sat, for the gallery", () => {
    const house = climbing(["ward", "keen"]);
    house.heirloom.panes[1]!.slot = 4;
    die(house, house.run!, { foe: "skeleton", name: "Skeleton" });
    const note = house.log!.at(-1)!;
    expect(note.name).toBe("Maud");
    expect(note.slots?.length).toBe(note.panes.length);
  });
});
