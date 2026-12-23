/**
 * Jointed cut-out figures. Geometry is authored in rest pose: origin on the ground between the
 * feet, y negative upward, facing right. Both visual styles draw and animate the same parts.
 */

export type Role =
  | "metalHi" | "metal" | "metalLo"
  | "cloth" | "clothLo"
  | "accent" | "accentLo"
  | "bone" | "boneLo"
  | "flesh" | "fleshLo"
  | "leather" | "dark" | "glow" | "bladeHi" | "bladeLo";

export interface Pane {
  r: Role;
  /** Flat [x, y, x, y, ...] polygon. */
  p: number[];
}

export type PartId =
  | "cape" | "armBU" | "armBF" | "legBT" | "legBS" | "pelvis" | "torso" | "head"
  | "legFT" | "legFS" | "weapon" | "armFU" | "armFF" | "offhand";

export interface Part {
  id: PartId;
  parent: PartId | null;
  pivot: [number, number];
  panes: Pane[];
}

export interface Figure {
  /** Draw order, back to front. */
  parts: Part[];
  /** Height of the crown of the figure above the ground, in figure units. */
  height: number;
  /** Hovers instead of standing. */
  floats: boolean;
  /** Which attack motion suits the silhouette. */
  swing: "chop" | "thrust" | "claw" | "cast" | "shoot";
  /** What it holds, so a blow can land the way that weapon lands. */
  weapon?: string;
  /** How it stands between blows. */
  idle?: IdleStyle;
  /** How it dies. */
  death?: DeathStyle;
  /** An heir's own attack; foes use `swing`. */
  signature?: Signature;
  /** Scales how far a part turns: a long painted cape swings less than the short code one. */
  damp?: Partial<Record<PartId, number>>;
  /** How much of its parent's lean a hanging part takes back (1: it hangs plumb whatever the torso does). */
  hang?: Partial<Record<PartId, number>>;
}

/** cleave: a great two-handed arc. combo: axe, then dagger. hex: the charm first, then the blade.
 * lunge: a deep fencer's lunge. smite: shield forward, mace down. */
export type Signature = "cleave" | "combo" | "hex" | "lunge" | "smite";

export type IdleStyle = "stately" | "nimble" | "feral" | "rattle" | "heavy" | "drift" | "regal" | "caster";
/** topple: knees go, falls back. crumble: bones drop apart. dissolve: rises and thins. kneel: drops to a knee and
 * bows (bosses, who are spared the floor). fall: an heir's death, to a knee and then down onto the heirloom. */
export type DeathStyle = "topple" | "crumble" | "dissolve" | "kneel" | "fall";

export type Clip = "idle" | "attack" | "special" | "hit" | "stagger" | "knockdown" | "entrance" | "windup" | "victory" | "death";

export interface PartPose {
  rot: number;
  dx: number;
  dy: number;
}

export type Pose = Partial<Record<PartId, PartPose>>;

const ZERO: PartPose = { rot: 0, dx: 0, dy: 0 };

function ease(a: number, b: number, t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return a + (b - a) * (u * u * (3 - 2 * u));
}

/** Piecewise ease through [time, value] keys. */
function keys(t: number, frames: [number, number][]): number {
  if (t <= frames[0]![0]) return frames[0]![1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, v1] = frames[i]!;
    const [t0, v0] = frames[i - 1]!;
    if (t <= t1) return ease(v0, v1, (t - t0) / (t1 - t0));
  }
  return frames[frames.length - 1]![1];
}

export const CLIP_SECONDS: Record<Clip, number> = {
  idle: 0,
  attack: 0.56,
  special: 0.8,
  hit: 0.34,
  stagger: 0.5,
  knockdown: 0.9,
  entrance: 1.0,
  windup: 0,
  victory: 0,
  death: 0
};

/** How a blow lands, read from the weapon that dealt it. */
export type HitKind = "slash" | "crush" | "pierce" | "claw" | "arrow" | "bolt";

const CRUSHERS = new Set(["mace", "bellhammer", "anchor", "spade", "sceptre", "bone", "censer"]);

export function hitKind(figure: Figure): HitKind {
  if (figure.swing === "shoot") return "arrow";
  if (figure.swing === "cast") return "bolt";
  if (figure.swing === "claw" || figure.weapon === "claws") return "claw";
  if (figure.swing === "thrust" || figure.signature === "lunge" || figure.weapon === "rapier") return "pierce";
  if (figure.weapon && CRUSHERS.has(figure.weapon)) return "crush";
  return "slash";
}

/** Bows loose arrows and casters throw bolts; they stand their ground instead of lunging. */
export function rangedKind(figure: Figure): "arrow" | "bolt" | null {
  return figure.swing === "shoot" ? "arrow" : figure.swing === "cast" ? "bolt" : null;
}

/** Seconds into an attack when the blow lands: the lunge arrives and the target reacts. */
export const CONTACT = 0.14;
/** Seconds into a boss entrance when it lands on its mark. */
export const LANDING = 0.32;

/** Seconds a fallen foe stays on the floor before it goes (an heir stays). */
export const DEATH_HOLD = 1.15;

/** A whole-figure turn about the feet, plus a slide, for falls and idles that move the body. */
export interface RootPose {
  rot: number;
  dx: number;
  dy: number;
}

/** Turn by `rot` about a point `py` units above the feet (after the slide), expressed as a turn about the feet. */
function about(rot: number, dx: number, dy: number, py: number): RootPose {
  return { rot, dx: dx + py * Math.sin(rot), dy: dy + py * (1 - Math.cos(rot)) };
}

const hasLegs = (figure: Figure): boolean => (figure.parts.find((p) => p.id === "legFS")?.panes.length ?? 0) > 0;

export function rootPose(figure: Figure, clip: Clip, t: number, wall: number, still = false): RootPose {
  if (clip === "death") {
    switch (figure.death ?? "topple") {
      case "topple":
        return { rot: keys(t, [[0, 0], [0.18, 0.06], [0.55, -1.42], [0.66, -1.32], [0.75, -1.4]]), dx: keys(t, [[0, 0], [0.55, -30]]), dy: keys(t, [[0, 0], [0.18, 14], [0.55, 18]]) };
      case "crumble":
        return { rot: 0, dx: 0, dy: 0 };
      case "dissolve":
        return { rot: keys(t, [[0, 0], [0.9, -0.12]]), dx: keys(t, [[0, 0], [0.9, -18]]), dy: keys(t, [[0, 0], [0.12, 12], [0.9, -60]]) };
      case "kneel": {
        // robed bosses have no knees to drop to, so they sink less
        const d = hasLegs(figure) ? 70 : 30;
        return { rot: 0, dx: 0, dy: keys(t, [[0, 0], [0.3, d], [0.38, d - 8], [0.45, d - 4]]) };
      }
      case "fall": {
        // down to the knee, a breath, then the legs give and the heir falls face down over the heirloom
        const dy = keys(t, [[0, 0], [0.28, 74], [0.36, 66], [0.75, 70], [1.05, -22], [1.12, -14], [1.2, -18]]);
        const rot = keys(t, [[0, 0], [0.75, 0.08], [1.05, 1.42], [1.12, 1.34], [1.2, 1.4]]);
        return about(rot, keys(t, [[0, 0], [1.05, -30]]), dy, 0);
      }
    }
  }
  switch (clip) {
    case "attack": {
      if (rangedKind(figure)) return { rot: keys(t, [[0, 0], [0.05, -0.05], [CONTACT, 0.03], [0.56, 0]]), dx: 0, dy: 0 };
      // a hop into the step, a squash as the blow lands, a lean that follows the swing
      const deep = figure.signature === "lunge" ? 18 : 0;
      return {
        rot: keys(t, [[0, 0], [0.05, -0.04], [CONTACT, 0.07], [0.3, 0.05], [0.56, 0]]),
        dx: 0,
        dy: keys(t, [[0, 0], [0.05, 4], [0.1, -10], [CONTACT, 6 + deep], [0.22, 2 + deep], [0.56, 0]])
      };
    }
    case "special":
      return {
        rot: keys(t, [[0, 0], [0.07, -0.08], [CONTACT, 0.12], [0.45, 0.06], [0.8, 0]]),
        dx: 0,
        dy: figure.swing === "cast" || figure.floats ? keys(t, [[0, 0], [0.07, -18], [CONTACT, 4], [0.8, 0]]) : keys(t, [[0, 0], [0.07, -52], [CONTACT, 12], [0.22, 0], [0.8, 0]])
      };
    case "stagger":
      return { rot: keys(t, [[0, 0], [0.08, -0.12], [0.5, 0]]), dx: keys(t, [[0, 0], [0.1, -16], [0.5, -4]]), dy: 0 };
    case "knockdown":
      return about(keys(t, [[0, 0], [0.12, -0.55], [0.2, -0.48], [0.55, -0.5], [0.9, 0]]), keys(t, [[0, 0], [0.12, -26], [0.9, 0]]), keys(t, [[0, 0], [0.12, 34], [0.55, 30], [0.9, 0]]), 0);
    case "entrance":
      // drops onto its mark from above and takes the landing in its knees
      return { rot: 0, dx: 0, dy: keys(t, [[0, -560], [LANDING, 0], [0.38, 14], [0.5, 0]]) };
    default:
      break;
  }
  if (still || clip !== "idle") return { rot: 0, dx: 0, dy: 0 };
  switch (figure.idle) {
    case "nimble":
      return { rot: 0, dx: 0, dy: Math.abs(Math.sin(wall * 3.4)) * -5 };
    case "heavy":
      return { rot: Math.sin(wall * 1.1) * 0.015, dx: 0, dy: (Math.sin(wall * 2.2) + 1) * 2.4 };
    case "feral":
      return { rot: Math.sin(wall * 2.6) * 0.03, dx: Math.sin(wall * 1.3) * 4, dy: (Math.sin(wall * 5.2) + 1) * 2 };
    default:
      return { rot: 0, dx: 0, dy: 0 };
  }
}

/** Pose for a clip at time t (seconds into the clip; idle/windup/victory loop on wall time). */
export function poseFigure(figure: Figure, clip: Clip, t: number, wall: number, still = false): Pose {
  const pose = rawPose(figure, clip, t, wall, still);
  for (const [id, k] of Object.entries(figure.damp ?? {}) as [PartId, number][]) {
    const p = pose[id];
    if (p) pose[id] = { ...p, rot: p.rot * k };
  }
  // A hanging part keeps falling straight down while its parent leans: it takes back that share of the lean.
  for (const [id, k] of Object.entries(figure.hang ?? {}) as [PartId, number][]) {
    let lean = 0;
    for (let up = figure.parts.find((q) => q.id === id)?.parent; up; up = figure.parts.find((q) => q.id === up)?.parent) lean += pose[up]?.rot ?? 0;
    const p = pose[id] ?? ZERO;
    pose[id] = { ...p, rot: p.rot - lean * k };
  }
  return pose;
}

function rawPose(figure: Figure, clip: Clip, t: number, wall: number, still: boolean): Pose {
  const breathe = still ? 0 : Math.sin(wall * 2.1);
  const sway = still ? 0 : Math.sin(wall * 1.4 + 0.7);
  const pose: Pose = {
    torso: { rot: breathe * 0.012, dx: 0, dy: breathe * 1.6 },
    head: { rot: -breathe * 0.01, dx: 0, dy: 0 },
    armFU: { rot: breathe * 0.025, dx: 0, dy: 0 },
    armBU: { rot: -breathe * 0.03, dx: 0, dy: 0 },
    cape: { rot: 0.025 + sway * 0.035, dx: 0, dy: 0 }
  };
  const add = (id: PartId, rot: number, dx = 0, dy = 0) => {
    const base = pose[id] ?? ZERO;
    pose[id] = { rot: base.rot + rot, dx: base.dx + dx, dy: base.dy + dy };
  };

  idleLayer(figure, clip, wall, still, add);

  if (clip === "death") {
    deathPose(figure, t, add);
    return pose;
  }

  if (clip === "attack") {
    attackPose(figure, t, add);
  } else if (clip === "special") {
    specialPose(figure, t, add);
  } else if (clip === "hit") {
    add("torso", keys(t, [[0, 0], [0.07, -0.3], [0.34, 0]]));
    add("head", keys(t, [[0, 0], [0.09, -0.35], [0.34, 0]]));
    add("armFU", keys(t, [[0, 0], [0.09, 0.55], [0.34, 0]]));
    add("armBU", keys(t, [[0, 0], [0.09, 0.6], [0.34, 0]]));
    add("cape", keys(t, [[0, 0], [0.1, -0.2], [0.34, 0]]));
  } else if (clip === "stagger") {
    // a heavy blow: the body folds back and a foot steps back to catch it
    add("torso", keys(t, [[0, 0], [0.08, -0.45], [0.5, 0]]));
    add("head", keys(t, [[0, 0], [0.1, -0.5], [0.5, 0]]));
    add("armFU", keys(t, [[0, 0], [0.1, 0.8], [0.5, 0]]));
    add("armBU", keys(t, [[0, 0], [0.1, -0.9], [0.5, 0]]));
    add("legFT", keys(t, [[0, 0], [0.1, 0.35], [0.5, 0]]));
    add("legBT", keys(t, [[0, 0], [0.1, -0.25], [0.5, 0]]));
    add("legBS", keys(t, [[0, 0], [0.1, 0.3], [0.5, 0]]));
    add("cape", keys(t, [[0, 0], [0.1, -0.35], [0.5, 0]]));
  } else if (clip === "knockdown") {
    // a critical blow takes the legs out; down on the seat, then back up
    add("legFT", keys(t, [[0, 0], [0.12, -1.3], [0.55, -1.3], [0.9, 0]]));
    add("legFS", keys(t, [[0, 0], [0.12, 1.4], [0.55, 1.4], [0.9, 0]]));
    add("legBT", keys(t, [[0, 0], [0.12, -0.9], [0.55, -0.9], [0.9, 0]]));
    add("legBS", keys(t, [[0, 0], [0.12, 1.5], [0.55, 1.5], [0.9, 0]]));
    add("torso", keys(t, [[0, 0], [0.12, 0.35], [0.55, 0.3], [0.9, 0]]));
    add("head", keys(t, [[0, 0], [0.1, -0.5], [0.3, 0.2], [0.9, 0]]));
    add("armFU", keys(t, [[0, 0], [0.12, -1.2], [0.55, -0.4], [0.9, 0]]));
    add("armBU", keys(t, [[0, 0], [0.12, 0.6], [0.55, 0.9], [0.9, 0]]));
    add("cape", keys(t, [[0, 0], [0.15, 0.6], [0.9, 0]]));
  } else if (clip === "entrance") {
    // arms flung out on the way down, knees take the landing, then it rises to full height
    add("armFU", keys(t, [[0, -1.4], [LANDING, -0.6], [0.45, 0.2], [1.0, 0]]));
    add("armBU", keys(t, [[0, -1.2], [LANDING, -0.5], [0.45, 0.3], [1.0, 0]]));
    add("legFT", keys(t, [[0, -0.3], [LANDING, -0.2], [0.4, -0.7], [1.0, 0]]));
    add("legFS", keys(t, [[0, 0.4], [LANDING, 0.2], [0.4, 1.0], [1.0, 0]]));
    add("legBT", keys(t, [[0, 0.2], [LANDING, 0.1], [0.4, -0.4], [1.0, 0]]));
    add("legBS", keys(t, [[0, 0.2], [LANDING, 0.2], [0.4, 0.9], [1.0, 0]]));
    add("torso", keys(t, [[0, -0.1], [LANDING, 0], [0.4, 0.35], [0.7, 0.1], [1.0, 0]]));
    add("head", keys(t, [[0, -0.3], [0.4, 0.25], [0.75, -0.15], [1.0, 0]]));
    add("cape", keys(t, [[0, -0.9], [LANDING, -0.4], [0.5, 0.4], [1.0, 0]]));
  } else if (clip === "windup") {
    const shake = still ? 0 : Math.sin(wall * 38) * 0.035;
    add("armFU", -2.2 + shake);
    add("armBU", -1.7 - shake);
    add("torso", -0.14 + shake * 0.5);
    add("head", -0.12);
    add("cape", 0.35 + shake * 2);
  } else if (clip === "victory") {
    add("armFU", -2.55 + breathe * 0.04);
    add("head", -0.08);
    add("cape", 0.18);
  }
  return pose;
}

type Add = (id: PartId, rot: number, dx?: number, dy?: number) => void;

/** Each kind of figure carries its weight its own way between blows. */
function idleLayer(figure: Figure, clip: Clip, wall: number, still: boolean, add: Add): void {
  if (still || clip === "death") return;
  const s = (f: number, o = 0) => Math.sin(wall * f + o);
  // the idle layer is strongest at rest and fades under the bigger clips
  const k = clip === "idle" ? 1 : 0.35;
  switch (figure.idle ?? "stately") {
    case "stately":
      add("armFU", s(1.05) * 0.04 * k);
      add("weapon", s(1.05, 0.6) * 0.03 * k);
      add("head", s(0.7) * 0.03 * k);
      break;
    case "nimble":
      add("armFU", (-0.25 + s(3.4) * 0.12) * k);
      add("armFF", (-0.35 + s(3.4, 0.5) * 0.18) * k);
      add("weapon", s(6.8) * 0.08 * k);
      add("legFT", s(3.4) * 0.05 * k);
      add("legBT", -s(3.4) * 0.05 * k);
      break;
    case "feral": {
      const twitch = Math.max(0, s(7.3) * s(2.9)) * 0.22;
      add("head", (0.1 + twitch + s(4.1) * 0.05) * k);
      add("torso", (0.12 + s(2.6) * 0.05) * k);
      add("armFU", (-0.3 + s(3.1) * 0.18) * k);
      add("armFF", (-0.4 + s(3.7, 1) * 0.22) * k);
      add("armBU", (0.25 + s(2.8, 2) * 0.16) * k);
      add("legFT", -0.12 * k);
      add("legFS", 0.22 * k);
      break;
    }
    case "rattle": {
      const chatter = Math.sign(s(23)) * Math.max(0, s(1.6)) * 0.035;
      add("head", (chatter + s(1.2) * 0.06) * k);
      add("armFU", s(1.3) * 0.08 * k);
      add("armBU", s(1.3, 2.1) * 0.1 * k);
      add("torso", s(1.3, 1) * 0.03 * k);
      break;
    }
    case "heavy":
      add("armFU", (0.05 + s(1.1) * 0.06) * k, 0, s(2.2) * 3 * k);
      add("armBU", (s(1.1, 1) * 0.06) * k, 0, s(2.2) * 3 * k);
      add("head", (0.06 + s(1.1, 2) * 0.03) * k);
      break;
    case "drift":
      add("armFU", (-0.35 + s(1.2) * 0.2) * k);
      add("armFF", (-0.3 + s(1.2, 0.8) * 0.25) * k);
      add("armBU", (-0.25 + s(1.2, 2) * 0.2) * k);
      add("cape", s(1.6) * 0.12 * k);
      add("pelvis", s(1.6, 1) * 0.05 * k);
      break;
    case "regal":
      add("armFU", (-0.12 + s(0.6) * 0.05) * k);
      add("head", (-0.06 + s(0.45) * 0.04) * k);
      add("cape", s(0.9) * 0.06 * k);
      break;
    case "caster":
      add("armBU", (-0.55 + s(1.4) * 0.15) * k);
      add("armBF", (-0.9 + s(1.4, 0.7) * 0.2) * k);
      add("head", s(0.8) * 0.04 * k);
      break;
  }
}

function deathPose(figure: Figure, t: number, add: Add): void {
  const style = figure.death ?? "topple";
  if (style === "topple") {
    add("legFT", keys(t, [[0, 0], [0.18, -0.5], [0.55, -0.2]]));
    add("legFS", keys(t, [[0, 0], [0.18, 0.8], [0.55, 0.3]]));
    add("legBT", keys(t, [[0, 0], [0.18, -0.3]]));
    add("legBS", keys(t, [[0, 0], [0.18, 0.6]]));
    add("torso", keys(t, [[0, 0], [0.18, 0.35], [0.55, -0.1]]));
    add("head", keys(t, [[0, 0], [0.2, 0.3], [0.6, -0.4], [0.7, -0.25]]));
    add("armFU", keys(t, [[0, 0], [0.2, -0.9], [0.6, -2.2]]));
    add("armBU", keys(t, [[0, 0], [0.2, -0.6], [0.6, -1.8]]));
    add("weapon", keys(t, [[0, 0], [0.3, 0.6], [0.6, 1.4]]));
    add("cape", keys(t, [[0, 0], [0.55, 0.8]]));
    return;
  }
  if (style === "crumble") {
    // the bones lose what held them: each part drops to the floor in turn and settles at its own angle
    const drop = (id: PartId, start: number, dy: number, rot: number, dx = 0) => {
      const u = Math.min(1, Math.max(0, (t - start) / 0.32));
      const fall = u * u;
      const settle = u >= 1 ? Math.max(0, 1 - (t - start - 0.32) / 0.12) * Math.sin((t - start - 0.32) * 40) * 6 : 0;
      add(id, rot * Math.min(1, u * 1.3), dx * u, dy * fall - settle);
    };
    drop("head", 0, 268, 1.9, 34);
    drop("armFU", 0.04, 170, 1.6, 20);
    drop("armBU", 0.06, 170, -1.4, -10);
    drop("weapon", 0, 40, 1.2, 10);
    drop("torso", 0.12, 150, -1.35, -6);
    drop("pelvis", 0.12, 150, 0, 0);
    drop("cape", 0.1, 40, 0.5);
    drop("legFT", 0.16, 150, -1.45, 14);
    drop("legFS", 0.16, 0, 0.25);
    drop("legBT", 0.2, 150, 1.45, -10);
    drop("legBS", 0.2, 0, -0.25);
    return;
  }
  if (style === "dissolve") {
    add("armFU", keys(t, [[0, 0], [0.25, -2.4]]));
    add("armBU", keys(t, [[0, 0], [0.25, -2]]));
    add("head", keys(t, [[0, 0], [0.25, -0.5]]));
    add("torso", keys(t, [[0, 0], [0.25, -0.15]]));
    add("cape", keys(t, [[0, 0], [0.9, 0.9]]));
    add("pelvis", keys(t, [[0, 0], [0.9, -0.3]]));
    return;
  }
  // kneel and fall begin the same way: the front knee goes down, the back knee folds under, the head bows.
  // A falling heir's legs straighten out behind as it goes down.
  const out = style === "fall" ? 1.05 : 99;
  add("legFT", keys(t, [[0, 0], [0.28, -1.4], [0.75, -1.4], [out, 0.05]]));
  add("legFS", keys(t, [[0, 0], [0.28, 1.55], [0.75, 1.55], [out, 0.05]]));
  add("legBT", keys(t, [[0, 0], [0.28, 0.25], [0.75, 0.25], [out, 0.12]]));
  add("legBS", keys(t, [[0, 0], [0.28, 1.6], [0.75, 1.6], [out, 0.2]]));
  add("torso", keys(t, [[0, 0], [0.28, 0.32], [0.6, 0.42], [0.75, 0.42], [out, 0.06]]));
  add("head", keys(t, [[0, 0], [0.3, 0.45], [0.7, 0.55], [0.75, 0.55], [out, -0.25]]));
  add("cape", keys(t, [[0, 0], [0.3, 0.3]]));
  if (style === "kneel") {
    // the weapon is planted, the boss leans on it
    add("armFU", keys(t, [[0, 0], [0.3, -0.35]]));
    add("armFF", keys(t, [[0, 0], [0.3, 0.2]]));
    add("armBU", keys(t, [[0, 0], [0.3, 0.5]]));
    return;
  }
  // fall: the blade slips from the hand, the free hand goes to the heirloom on the chest, then the heir goes down
  add("armFU", keys(t, [[0, 0], [0.3, 0.55], [1.05, 0.9]]));
  add("armFF", keys(t, [[0, 0], [0.3, 0.3]]));
  // the blade ends flat on the floor beside the heir
  add("weapon", keys(t, [[0, 0], [0.22, 0.2], [0.4, 1.3], [0.75, 1.3], [1.05, 2.3]]), keys(t, [[0, 0], [0.4, 60]]), keys(t, [[0, 0], [0.4, 80], [0.75, 80], [1.05, 20]]));
  add("armBU", keys(t, [[0, 0], [0.35, -1.0], [1.05, -0.9]]));
  add("armBF", keys(t, [[0, 0], [0.35, -1.75], [1.05, -1.6]]));
}

/**
 * One blow in four beats: a snap of anticipation, the strike landing at CONTACT, a held follow-through,
 * and the recovery. The legs step in with the lunge and plant on contact.
 */
function attackPose(figure: Figure, t: number, add: Add): void {
  const C = CONTACT;
  const style = figure.signature ?? figure.swing;
  if (style === "shoot") {
    // the bow comes up and the string hand draws back to the jaw, then lets go
    add("armFU", keys(t, [[0, 0], [0.04, -1.55], [0.4, -1.5], [0.56, 0]]));
    add("armFF", keys(t, [[0, 0], [0.04, -0.1], [0.56, 0]]));
    add("armBU", keys(t, [[0, 0], [0.04, -1.4], [0.05, -1.1], [0.3, -1.0], [0.56, 0]]));
    add("armBF", keys(t, [[0, 0], [0.04, -2.2], [0.05, -0.6], [0.56, 0]]));
    add("torso", keys(t, [[0, 0], [0.04, -0.1], [0.06, -0.04], [0.56, 0]]));
    add("head", keys(t, [[0, 0], [0.04, 0.1], [0.56, 0]]));
    add("legFT", keys(t, [[0, 0], [0.04, -0.2], [0.56, 0]]));
    add("legBT", keys(t, [[0, 0], [0.04, 0.2], [0.56, 0]]));
    return;
  }
  if (style === "cast") {
    // stand and throw: the free hand thrusts out as the bolt leaves
    add("armFU", keys(t, [[0, 0], [0.05, -2.3], [0.09, -1.4], [0.3, -1.45], [0.56, 0]]));
    add("armFF", keys(t, [[0, 0], [0.05, -0.6], [0.09, 0.1], [0.56, 0]]));
    add("armBU", keys(t, [[0, 0], [0.05, -1.8], [0.09, -1.5], [0.3, -1.3], [0.56, 0]]));
    add("torso", keys(t, [[0, 0], [0.05, -0.2], [0.09, 0.2], [0.56, 0]]));
    add("head", keys(t, [[0, 0], [0.05, -0.15], [0.09, 0.1], [0.56, 0]]));
    add("cape", keys(t, [[0, 0], [0.09, 0.4], [0.56, 0]]));
    return;
  }
  // footwork shared by every attack: step in, plant, step back
  add("legFT", keys(t, [[0, 0], [0.05, 0.15], [0.1, -0.6], [C, -0.45], [0.3, -0.4], [0.56, 0]]));
  add("legFS", keys(t, [[0, 0], [0.1, 0.6], [C, 0.35], [0.56, 0]]));
  add("legBT", keys(t, [[0, 0], [0.05, -0.15], [C, 0.35], [0.3, 0.3], [0.56, 0]]));
  add("legBS", keys(t, [[0, 0], [0.1, 0.4], [C, 0.15], [0.56, 0]]));
  add("cape", keys(t, [[0, 0], [0.06, -0.15], [C, 0.4], [0.35, 0.25], [0.56, 0]]));
  add("head", keys(t, [[0, 0], [0.05, -0.08], [C, 0.06], [0.56, 0]]));
  switch (style) {
    case "cleave":
      add("armFU", keys(t, [[0, 0], [0.06, -2.9], [C, -1.25], [0.3, -0.25], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.06, -0.5], [C, 0.1], [0.56, 0]]));
      add("armBU", keys(t, [[0, 0], [0.06, -2.4], [C, -1.1], [0.3, -0.1], [0.56, 0]]));
      add("armBF", keys(t, [[0, 0], [0.06, -0.8], [C, -0.2], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.06, -0.25], [C, 0.38], [0.3, 0.32], [0.56, 0]]));
      break;
    case "combo":
      add("armFU", keys(t, [[0, 0], [0.06, -2.6], [C, -1.3], [0.3, -0.45], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.06, -0.4], [C, 0.1], [0.56, 0]]));
      // the dagger follows a beat later
      add("armBU", keys(t, [[0, 0], [C, 0.6], [0.22, -1.5], [0.3, -1.3], [0.56, 0]]));
      add("armBF", keys(t, [[0, 0], [C, -0.6], [0.22, 0.2], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.06, -0.15], [C, 0.3], [0.22, 0.12], [0.56, 0]]));
      break;
    case "hex":
      // the charm is thrust out first and the blade follows through it
      add("armBU", keys(t, [[0, 0], [0.05, -1.7], [C, -1.5], [0.3, -0.8], [0.56, 0]]));
      add("armBF", keys(t, [[0, 0], [0.05, -0.9], [C, -0.6], [0.56, 0]]));
      add("armFU", keys(t, [[0, 0], [0.06, -2.2], [C, -1.6], [0.2, -0.3], [0.32, -0.25], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.06, -0.6], [0.2, 0.2], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.06, -0.1], [0.2, 0.28], [0.56, 0]]));
      break;
    case "lunge":
      add("armFU", keys(t, [[0, 0], [0.05, 0.5], [C, -1.45], [0.3, -1.35], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.05, -1.0], [C, 0.25], [0.56, 0]]));
      add("armBU", keys(t, [[0, 0], [0.05, -0.5], [C, 1.0], [0.3, 0.9], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.05, -0.1], [C, 0.32], [0.3, 0.3], [0.56, 0]]));
      // a deep front knee and a long back leg
      add("legFT", keys(t, [[0, 0], [C, -0.55], [0.3, -0.55], [0.56, 0]]));
      add("legFS", keys(t, [[0, 0], [C, 0.45], [0.3, 0.45], [0.56, 0]]));
      add("legBT", keys(t, [[0, 0], [C, 0.4], [0.3, 0.4], [0.56, 0]]));
      add("legBS", keys(t, [[0, 0], [C, -0.1], [0.56, 0]]));
      break;
    case "smite":
      add("armFU", keys(t, [[0, 0], [0.06, -2.8], [C, -1.25], [0.3, -0.4], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.06, -0.6], [C, 0.15], [0.56, 0]]));
      // the shield drives forward to meet the blow
      add("armBU", keys(t, [[0, 0], [0.06, -0.3], [C, -1.1], [0.3, -1.0], [0.56, 0]]));
      add("armBF", keys(t, [[0, 0], [C, -0.5], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.06, -0.2], [C, 0.3], [0.56, 0]]));
      break;
    case "thrust":
      add("armFU", keys(t, [[0, 0], [0.05, 0.55], [C, -1.25], [0.3, -1.1], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.05, -0.9], [C, 0.2], [0.56, 0]]));
      add("armBU", keys(t, [[0, 0], [C, 0.8], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.05, -0.12], [C, 0.24], [0.56, 0]]));
      break;
    case "claw":
      add("armFU", keys(t, [[0, 0], [0.05, -2.2], [C, -1.2], [0.3, -0.3], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.05, -0.5], [C, 0.2], [0.56, 0]]));
      add("armBU", keys(t, [[0, 0], [C, -1.6], [0.24, -0.2], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.05, -0.15], [C, 0.32], [0.56, 0]]));
      add("head", keys(t, [[0, 0], [C, 0.25], [0.56, 0]]));
      break;
    default:
      // chop
      add("armFU", keys(t, [[0, 0], [0.06, -2.5], [C, -1.3], [0.3, -0.45], [0.56, 0]]));
      add("armFF", keys(t, [[0, 0], [0.06, -0.5], [C, -0.1], [0.56, 0]]));
      add("armBU", keys(t, [[0, 0], [C, 0.9], [0.56, 0]]));
      add("torso", keys(t, [[0, 0], [0.06, -0.12], [C, 0.24], [0.56, 0]]));
      break;
  }
}

/** A boss special: it rises with the wind-up already held, then brings everything down at once. */
function specialPose(figure: Figure, t: number, add: Add): void {
  if (figure.swing === "cast" || figure.floats) {
    add("armFU", keys(t, [[0, -2.2], [0.07, -2.8], [CONTACT, -1.5], [0.45, -1.45], [0.8, 0]]));
    add("armBU", keys(t, [[0, -1.7], [0.07, -2.6], [CONTACT, -1.3], [0.45, -1.2], [0.8, 0]]));
    add("armFF", keys(t, [[0, 0], [0.07, -0.4], [CONTACT, 0.2], [0.8, 0]]));
    add("torso", keys(t, [[0, -0.14], [0.07, -0.3], [CONTACT, 0.3], [0.45, 0.22], [0.8, 0]]));
    add("head", keys(t, [[0, -0.12], [0.07, -0.35], [CONTACT, 0.2], [0.8, 0]]));
    add("cape", keys(t, [[0, 0.35], [0.07, -0.6], [CONTACT, 0.7], [0.8, 0]]));
    return;
  }
  // a leaping slam
  add("armFU", keys(t, [[0, -2.2], [0.07, -2.9], [CONTACT, -0.1], [0.45, -0.15], [0.8, 0]]));
  add("armFF", keys(t, [[0, 0], [0.07, -0.6], [CONTACT, 0.2], [0.8, 0]]));
  add("armBU", keys(t, [[0, -1.7], [0.07, -2.5], [CONTACT, 0.4], [0.8, 0]]));
  add("torso", keys(t, [[0, -0.14], [0.07, -0.28], [CONTACT, 0.45], [0.45, 0.35], [0.8, 0]]));
  add("head", keys(t, [[0, -0.12], [0.07, -0.3], [CONTACT, 0.25], [0.8, 0]]));
  add("legFT", keys(t, [[0, 0], [0.07, -0.2], [CONTACT, -0.8], [0.45, -0.6], [0.8, 0]]));
  add("legFS", keys(t, [[0, 0], [0.07, 0.3], [CONTACT, 1.0], [0.45, 0.8], [0.8, 0]]));
  add("legBT", keys(t, [[0, 0], [0.07, 0.4], [CONTACT, -0.3], [0.8, 0]]));
  add("legBS", keys(t, [[0, 0], [0.07, 0.5], [CONTACT, 0.8], [0.8, 0]]));
  add("cape", keys(t, [[0, 0.35], [0.07, -0.7], [CONTACT, 0.8], [0.8, 0]]));
}
