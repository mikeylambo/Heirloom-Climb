import type { PaneId } from "../sim/types";

/**
 * How each pane shows itself when it fires. Every pane differs in where its mark appears, how it moves and how hard
 * the screen kicks, so a fight read with the sound off still says which pane acted. Colour is a third cue, never the only one.
 */
export interface PaneFx {
  /** Whose head the pane's mark pops over: the heir, or the foe it acted on. */
  at: "hero" | "foe";
  /** CSS motion for the mark and the window pane: one per pane. */
  motion: string;
  color: string;
  /** Screen-shake trauma, 0 to 1. */
  trauma: number;
  hitstopMs: number;
}

const fx = (at: PaneFx["at"], motion: string, color: string, trauma: number, hitstopMs: number): PaneFx => ({ at, motion, color, trauma, hitstopMs });

export const PANE_FX: Record<PaneId, PaneFx> = {
  keen: fx("foe", "fx-slash", "#e8f4ff", 0.18, 45),
  barbed: fx("foe", "fx-spike", "#ff8a5c", 0.22, 30),
  leech: fx("hero", "fx-drip", "#c03050", 0, 0),
  ward: fx("hero", "fx-ring", "#6cb6ff", 0.1, 35),
  cleave: fx("foe", "fx-sweep", "#ffd166", 0.3, 40),
  firstblood: fx("foe", "fx-bolt", "#ff3d3d", 0.25, 60),
  headsman: fx("foe", "fx-drop", "#b8b8b8", 0.4, 80),
  flurry: fx("foe", "fx-twin", "#9df5ff", 0.08, 0),
  young: fx("hero", "fx-gap", "#c9d6e8", 0.04, 0),
  kindred: fx("hero", "fx-stack", "#f0c060", 0.06, 0),
  saint: fx("hero", "fx-halo", "#fff3c4", 0.1, 60),
  crown: fx("hero", "fx-rise", "#f2e6c8", 0.12, 0),
  tear: fx("hero", "fx-fall", "#7fd0ff", 0, 120),
  hollow: fx("foe", "fx-blink", "#9a7bff", 0.05, 0),
  heart: fx("hero", "fx-beat", "#ff5c72", 0.06, 0),
  thirst: fx("hero", "fx-gulp", "#8b0016", 0.15, 0),
  frenzy: fx("hero", "fx-shiver", "#ffb000", 0.12, 0),
  pyre: fx("foe", "fx-flare", "#ff9f5a", 0.08, 0),
  deathless: fx("hero", "fx-rise-slow", "#d8ffe0", 0.5, 200)
};
