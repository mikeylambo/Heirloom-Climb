import { describe, expect, it } from "vitest";
import { createHouse, startRun } from "../src/sim/run";
import { SeededRng } from "../src/sim/rng";
import { lessonFor, teach } from "../src/ui/lessons";
import { emptyTally, tallyLines } from "../src/ui/readout";
import type { Pane, PaneId } from "../src/sim/types";

const pane = (id: PaneId, slot: number, extra: Partial<Pane> = {}): Pane => ({ id, tier: 1, slot, by: "Wren", floor: 1, generation: 1, ...extra });

describe("first-time lessons", () => {
  it("teaches the heirloom on a new house's first heir screen, and only once", () => {
    const house = createHouse(7);
    const first = lessonFor(house, { screen: "heir" });
    expect(first?.id).toBe("heirloom");
    teach(house, first!.id);
    expect(lessonFor(house, { screen: "heir" })).toBeUndefined();
  });

  it("teaches each moment at most once, in one short line", () => {
    const house = createHouse(7);
    startRun(house, { name: "Wren", classId: "oathknight" }, new SeededRng(7));
    const seen = new Set<string>();
    for (const screen of ["door", "fight", "door", "fight"] as const) {
      const lesson = lessonFor(house, { screen });
      if (!lesson) continue;
      expect(seen.has(lesson.id)).toBe(false);
      expect(lesson.text.split(" ").length).toBeLessThanOrEqual(16);
      seen.add(lesson.id);
      teach(house, lesson.id);
    }
    expect([...seen]).toEqual(["doors", "fight"]);
  });

  it("spares a house that already knows the basics", () => {
    const house = createHouse(7);
    house.generation = 6;
    startRun(house, { name: "Wren", classId: "oathknight" }, new SeededRng(7));
    expect(lessonFor(house, { screen: "fight" })).toBeUndefined();
    expect(lessonFor(house, { screen: "forge", mode: "break" })?.id).toBe("break");
  });
});

describe("the last fight's readout", () => {
  it("says what each pane did in its own words, in window order", () => {
    const house = createHouse(7);
    house.heirloom.panes = [pane("ward", 1), pane("keen", 0), pane("heart", 2), pane("thirst", 3), pane("flurry", 4)];
    const tally = emptyTally(house.heirloom.panes.map((p) => p.id));
    tally.fired.ward = 3;
    tally.fired.keen = 1;
    tally.bit.thirst = 2;
    const lines = tallyLines(house.heirloom, tally);
    expect(lines.map((l) => l.id)).toEqual(["keen", "ward", "heart", "thirst", "flurry"]);
    expect(lines[0]!.text).toBe("struck again once");
    expect(lines[1]!.text).toBe("blocked 3 hits");
    expect(lines[2]!.text).toBe("beat in every blow");
    expect(lines[3]!.text).toBe("thirsted all fight, bit twice");
    expect(lines[4]).toMatchObject({ text: "did nothing", idle: true });
  });

  it("leaves out a pane set after the fight", () => {
    const house = createHouse(7);
    house.heirloom.panes = [pane("ward", 0), pane("keen", 1)];
    expect(tallyLines(house.heirloom, emptyTally(["ward"])).map((l) => l.id)).toEqual(["ward"]);
    expect(tallyLines(house.heirloom, emptyTally(["ward", "heart"])).at(-1)).toMatchObject({ id: "heart", text: "was taken" });
  });

  it("names the boss special a feared pane blunted", () => {
    const house = createHouse(7);
    house.heirloom.panes = [pane("crown", 0)];
    const tally = emptyTally(["crown"]);
    tally.feared.crown = 1;
    tally.special = "Bone Storm";
    expect(tallyLines(house.heirloom, tally)[0]!.text).toBe("blunted Bone Storm");
  });
});
