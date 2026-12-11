import { describe, expect, it } from "vitest";
import { PANE_TONES } from "../src/audio/SemanticAudio";
import { iconPath } from "../src/ui/icons";
import { PANE_FX } from "../src/ui/paneFx";
import { PANES } from "../src/sim/panes";
import type { PaneId } from "../src/sim/types";

const ids = Object.keys(PANES) as PaneId[];
const unique = (values: string[]) => new Set(values).size === values.length;

describe("each pane fires its own way", () => {
  it("has its own silhouette, motion and voice", () => {
    expect(unique(ids.map((id) => iconPath(id)))).toBe(true);
    expect(unique(ids.map((id) => PANE_FX[id].motion))).toBe(true);
    expect(unique(ids.map((id) => JSON.stringify(PANE_TONES[id])))).toBe(true);
  });
});
