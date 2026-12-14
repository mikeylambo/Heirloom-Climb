import { describe, expect, it } from "vitest";
import { guardGamepads } from "../src/platform/gamepadGuard";

describe("gamepad guard", () => {
  it("leaves a working Gamepad API alone", () => {
    const nav = { getGamepads: () => [null] };
    const original = nav.getGamepads;
    expect(guardGamepads(nav)).toBe(false);
    expect(nav.getGamepads).toBe(original);
  });

  it("replaces a Gamepad API that throws with one that reports no pads", () => {
    const nav = {
      getGamepads: (): unknown => {
        throw new Error('Access to the feature "gamepad" is disallowed by permissions policy.');
      }
    };
    expect(guardGamepads(nav)).toBe(true);
    expect(nav.getGamepads()).toEqual([]);
  });

  it("does nothing where there is no Gamepad API", () => {
    expect(guardGamepads({})).toBe(false);
    expect(guardGamepads(undefined)).toBe(false);
  });
});
