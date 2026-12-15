import { describe, expect, it } from "vitest";
import { createHeirloom, setPane } from "../src/sim/heirloom";
import { createHouse } from "../src/sim/run";
import { decodeSave, encodeSave } from "../src/sim/savecode";

describe("save code", () => {
  it("carries a house through text and back, whatever is in it", () => {
    const house = createHouse(77);
    house.heirloom = createHeirloom();
    setPane(house.heirloom, { id: "keen", tier: 3, by: "Ærin 🗡", floor: 4, generation: 9, slain: ["ossuary_king"] });
    house.age = 4;
    house.generation = 48;
    house.worn = ["keen"];
    const back = decodeSave(`\n ${encodeSave(house)} \n`)!;
    expect(back.age).toBe(4);
    expect(back.generation).toBe(48);
    expect(back.heirloom.panes[0]).toMatchObject({ id: "keen", tier: 3, by: "Ærin 🗡", slain: ["ossuary_king"] });
    expect(back.worn).toEqual(["keen"]);
  });

  it("refuses anything that is not a save code, instead of making a fresh house", () => {
    expect(decodeSave("")).toBeUndefined();
    expect(decodeSave("hello")).toBeUndefined();
    expect(decodeSave("HC1:!!!notbase64")).toBeUndefined();
    expect(decodeSave(`HC1:${btoa('{"schema":1}')}`)).toBeUndefined();
  });
});
