import { describe, expect, it } from "vitest";
import { createStarterWeapon } from "../src/sim/data/items";
import {
  addOrDeepenCurse,
  computeHeirloomStats,
  embraceHeirloomCurse,
  evaluateHeirloomTitles,
  getHeirloomDisplayName,
  purifyHeirloomCurse,
  tryAwakenHeirloom
} from "../src/sim/heirloom";
import { SeededRng } from "../src/sim/rng";

describe("Heirloom History, Titles, Curses & Awakening", () => {
  it("scales stats meaningfully with bearers, kills, and titles", () => {
    const blade = createStarterWeapon("test-blade");
    const gen1 = computeHeirloomStats(blade);

    blade.kills = 45;
    blade.killsByFamily.skeleton = 22;
    blade.bearers.push(
      { heirId: "h1", name: "Roland Vane", generation: 1, classId: "oathknight", deepestFloor: 5 },
      { heirId: "h2", name: "Osric Vane", generation: 2, classId: "reaver", deepestFloor: 9 }
    );
    const titles = evaluateHeirloomTitles(blade);
    expect(titles).toContain("bloodied");
    expect(titles).toContain("bonebane");
    expect(titles).toContain("heirloom_of_vane");

    const gen3 = computeHeirloomStats(blade);
    expect(gen3.pow).toBeGreaterThan(gen1.pow + 10);
    expect(getHeirloomDisplayName(blade)).toContain("Bonebane");
  });

  it("supports Shrine Purification (with Templar bonus) and Altar Embrace Awakening", () => {
    const rng = new SeededRng(99);
    const blade = createStarterWeapon("cursed-blade");
    addOrDeepenCurse(blade, "bloodthirst");
    addOrDeepenCurse(blade, "bloodthirst");
    expect(blade.curses[0]?.tier).toBe(2);

    // Templar purifies 2 tiers at once and adds +2 Sanctified -> earns Sanctified title
    const pur = purifyHeirloomCurse(blade, true);
    expect(pur?.removedCurse).toBe("bloodthirst");
    expect(blade.curses.length).toBe(0);
    expect(blade.titles).toContain("sanctified");

    // Embracing a Tier II curse pushes it to Tier III and Awakens the blade
    addOrDeepenCurse(blade, "brittle");
    addOrDeepenCurse(blade, "brittle");
    const emb = embraceHeirloomCurse(blade, rng);
    expect(emb.awakening).toBeTruthy();
    expect(blade.rarity).toBe("awakened");
    expect(blade.awakenedName).toBeTruthy();
  });

  it("awards Avenger when avenging a Nemesis and qualifies for Awakening after 3 bearers", () => {
    const blade = createStarterWeapon("vengeance-blade");
    blade.bearers.push(
      { heirId: "h1", name: "A", generation: 1, classId: "oathknight", deepestFloor: 5 },
      { heirId: "h2", name: "B", generation: 2, classId: "reaver", deepestFloor: 10 },
      { heirId: "h3", name: "C", generation: 3, classId: "duelist", deepestFloor: 14 }
    );
    const gained = evaluateHeirloomTitles(blade, { avengedNemesis: true });
    expect(gained).toContain("avenger");
    const aw = tryAwakenHeirloom(blade);
    expect(aw).toBeTruthy();
  });
});
