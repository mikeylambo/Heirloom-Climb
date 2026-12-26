import { describe, expect, it } from "vitest";
import { createHouse } from "../src/sim/run";
import { setPane } from "../src/sim/heirloom";
import { crestSvg, epithet } from "../src/ui/lineage";
import { chronicle, galleryModal, provenance } from "../src/ui/screens";
import type { RunNote } from "../src/sim/types";

const note = (over: Partial<RunNote>): RunNote => ({ generation: 1, age: 1, classId: "reaver", floor: 3, fellTo: "Skeleton", won: false, panes: [], temper: 0, ...over });

describe("provenance", () => {
  it("reads like a museum label", () => {
    const lines = provenance({ id: "keen", tier: 2, by: "Wren", floor: 7, generation: 3, carried: 4, fires: 212, slain: ["ossuary_king"] });
    expect(lines).toEqual(["Set by Wren, the third heir, on floor 7.", "Outlasted 4 heirs, fired 212 times.", "Stood at the fall of the Ossuary King."]);
    expect(provenance({ id: "keen", tier: 1, by: "Ada", floor: 2, generation: 23 })).toEqual(["Set by Ada, the 23rd heir, on floor 2."]);
  });
});

describe("lineage", () => {
  it("gives epithets only for what is worth naming", () => {
    expect(epithet(note({ won: true, floor: 12 }))).toBe("the Curse-breaker");
    expect(epithet(note({ floor: 12 }))).toBe("the Undaunted");
    expect(epithet(note({ floor: 9, from: 1 }))).toBe("the Long-climber");
    expect(epithet(note({ floor: 9, from: 9 }))).toBeUndefined();
    expect(epithet(note({ floor: 2 }))).toBeUndefined();
  });

  it("grows the crest as ages fall and vows are kept", () => {
    const house = createHouse(77);
    setPane(house.heirloom, { id: "keen", tier: 1, by: "Wren", floor: 2, generation: 1 });
    const parts = () => (crestSvg(house).match(/<(path|rect|circle)/g) ?? []).length;
    const plain = parts();
    house.log = [note({ won: true })];
    const one = parts();
    house.log.push(note({ won: true, age: 2 }), note({ won: true, age: 3 }), note({ won: true, age: 4 }), note({ won: true, age: 5 }));
    house.vowsKept = 2;
    expect(one).toBeGreaterThan(plain);
    expect(parts()).toBeGreaterThan(one + 3);
  });

  it("writes out the line of an age when it falls, and the gallery as branches", () => {
    const house = createHouse(5);
    house.log = [note({ name: "Ada", generation: 1 }), note({ name: "Bram", generation: 2 }), note({ name: "Cass", generation: 3, won: true, floor: 12 }), note({ name: "Dov", generation: 4, age: 2 })];
    house.generation = 5;
    expect(chronicle({ ...house, log: house.log.slice(0, 3) })).toContain("Ada · Bram · <b>Cass the Curse-breaker</b>");
    const html = galleryModal(house);
    expect(html.match(/class="branch"/g)?.length).toBe(2);
    expect(html.indexOf("second age")).toBeLessThan(html.indexOf("first age"));
    expect(html).toContain("broken by Cass the Curse-breaker");
  });
});
