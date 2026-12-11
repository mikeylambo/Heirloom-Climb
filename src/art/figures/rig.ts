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
  | "legFT" | "legFS" | "weapon" | "armFU" | "armFF";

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
  swing: "chop" | "thrust" | "claw" | "cast";
}

export type Clip = "idle" | "attack" | "hit" | "windup" | "victory";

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
  attack: 0.52,
  hit: 0.34,
  windup: 0,
  victory: 0
};

/** Pose for a clip at time t (seconds into the clip; idle/windup/victory loop on wall time). */
export function poseFigure(figure: Figure, clip: Clip, t: number, wall: number, still = false): Pose {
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

  if (clip === "attack") {
    const strikeArm = {
      chop: keys(t, [[0, 0], [0.16, -2.5], [0.27, -0.55], [0.4, -0.4], [0.52, 0]]),
      thrust: keys(t, [[0, 0], [0.16, 0.55], [0.26, -1.25], [0.4, -1.1], [0.52, 0]]),
      claw: keys(t, [[0, 0], [0.16, -2.1], [0.28, -0.3], [0.52, 0]]),
      cast: keys(t, [[0, 0], [0.2, -1.5], [0.3, -1.9], [0.52, 0]])
    }[figure.swing];
    add("armFU", strikeArm);
    add("armFF", figure.swing === "thrust" ? keys(t, [[0, 0], [0.16, -0.9], [0.26, 0.2], [0.52, 0]]) : strikeArm * 0.2);
    add("torso", keys(t, [[0, 0], [0.16, -0.12], [0.27, 0.24], [0.52, 0]]));
    add("head", keys(t, [[0, 0], [0.27, -0.12], [0.52, 0]]));
    add("armBU", keys(t, [[0, 0], [0.27, 0.9], [0.52, 0]]));
    add("legFT", keys(t, [[0, 0], [0.24, -0.45], [0.4, -0.35], [0.52, 0]]));
    add("legFS", keys(t, [[0, 0], [0.24, 0.35], [0.52, 0]]));
    add("legBT", keys(t, [[0, 0], [0.24, 0.3], [0.52, 0]]));
    add("cape", keys(t, [[0, 0], [0.24, 0.28], [0.52, 0]]));
  } else if (clip === "hit") {
    add("torso", keys(t, [[0, 0], [0.07, -0.3], [0.34, 0]]));
    add("head", keys(t, [[0, 0], [0.09, -0.35], [0.34, 0]]));
    add("armFU", keys(t, [[0, 0], [0.09, 0.55], [0.34, 0]]));
    add("armBU", keys(t, [[0, 0], [0.09, 0.6], [0.34, 0]]));
    add("cape", keys(t, [[0, 0], [0.1, -0.2], [0.34, 0]]));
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
