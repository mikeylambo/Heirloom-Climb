import { figureFor, type FigureEntry } from "./roster";
import { poseFigure, type Figure, type Pane, type Part, type PartId, type Pose, type Role } from "./rig";

export type Material = "ink" | "glass";
export type Tint = NonNullable<FigureEntry["tint"]>;

/* ── Cut ink: five flat colours ─────────────────────────────────────────── */

export const INK = {
  black: "#0b0a14",
  night: "#1a1730",
  bone: "#f6f3ea",
  coral: "#ff4d6d",
  wine: "#a3123f",
  gold: "#ffd23f",
  blue: "#2b34c4",
  peri: "#9aa4ff"
} as const;

const INK_BASE: Record<Role, string> = {
  metalHi: INK.bone, metal: INK.night, metalLo: INK.black,
  cloth: INK.coral, clothLo: INK.wine,
  accent: INK.gold, accentLo: INK.gold,
  bone: INK.bone, boneLo: INK.peri,
  flesh: INK.bone, fleshLo: INK.peri,
  leather: INK.night, dark: INK.black, glow: INK.gold, bladeHi: INK.bone, bladeLo: INK.peri
};

// Yellow belongs to the hero; enemies read black, wine and coral.
const INK_TINT: Record<Tint, Partial<Record<Role, string>>> = {
  hero: {},
  bone: { cloth: INK.wine, clothLo: INK.night, accent: INK.coral, accentLo: INK.wine, glow: INK.coral },
  rot: { flesh: INK.peri, fleshLo: "#5a60b8", cloth: INK.wine, clothLo: INK.night, glow: INK.coral, accent: INK.coral },
  drowned: { cloth: "#15a39a", clothLo: "#0c5e63", flesh: "#8fe0d2", fleshLo: "#3d9a96", bone: INK.bone, boneLo: "#8fe0d2", accent: INK.coral, glow: INK.coral },
  spectral: { cloth: INK.night, clothLo: INK.black, accent: INK.peri, accentLo: INK.peri, glow: INK.coral },
  royal: { cloth: INK.wine, clothLo: "#6b0a2a", accent: INK.coral, accentLo: INK.wine, glow: INK.gold },
  rival: { metalHi: INK.coral, metal: INK.wine, cloth: INK.night, clothLo: INK.black, accent: INK.bone, glow: INK.bone }
};

/* ── Leaded glass: deep, restrained jewel tones ─────────────────────────── */

type Grad = [string, string];

const GLASS_BASE: Record<Role, Grad> = {
  metalHi: ["#c9d4dc", "#6d8296"], metal: ["#7a8fa3", "#38485f"], metalLo: ["#465469", "#1d2536"],
  cloth: ["#8e1f2f", "#47080f"], clothLo: ["#5b0f1d", "#240409"],
  accent: ["#e2b356", "#7c4f10"], accentLo: ["#a87c2b", "#4b300a"],
  bone: ["#e4dcc4", "#9a8c68"], boneLo: ["#a99c7c", "#58503c"],
  flesh: ["#c6a58c", "#7c5a4a"], fleshLo: ["#8a6a5c", "#43302c"],
  leather: ["#5a4234", "#241812"], dark: ["#14131a", "#07070b"],
  glow: ["#fff2c0", "#ffa21f"], bladeHi: ["#eef6fa", "#8fb2c6"], bladeLo: ["#9dbccd", "#456478"]
};

const GLASS_TINT: Record<Tint, Partial<Record<Role, Grad>>> = {
  hero: {},
  bone: { cloth: ["#3d3a63", "#171529"], clothLo: ["#25233f", "#0d0c18"], glow: ["#ffd0c4", "#ff3b2f"] },
  rot: { flesh: ["#93a07a", "#4c5a3c"], fleshLo: ["#5f6b4b", "#29331f"], cloth: ["#4d3a2a", "#1e150d"], glow: ["#eaffb0", "#9bd11f"] },
  drowned: { cloth: ["#17606a", "#062b33"], clothLo: ["#0d434d", "#03181e"], flesh: ["#8fb8ac", "#406a66"], fleshLo: ["#5a8680", "#21433f"], bone: ["#cfe0d0", "#6f9084"], boneLo: ["#8fab9c", "#3c554f"], glow: ["#d6fff6", "#22d8c0"] },
  spectral: { cloth: ["#3b2c66", "#150e2c"], clothLo: ["#251a45", "#0a0716"], accent: ["#a893d8", "#4a3880"], accentLo: ["#7a66ad", "#2c2050"], glow: ["#f0dcff", "#a950ff"] },
  royal: { cloth: ["#7a1630", "#33030f"], clothLo: ["#4d0a20", "#1c0208"], glow: ["#ffe9b0", "#ff7a18"] },
  rival: { metalHi: ["#8b6a72", "#43232c"], metal: ["#512a34", "#1f0c12"], metalLo: ["#2c141b", "#0e0508"], cloth: ["#201d2c", "#0a0910"], accent: ["#c9c3d6", "#645e78"], glow: ["#ffd0c4", "#ff3b2f"] }
};

export function inkColor(role: Role, tint: Tint): string {
  return INK_TINT[tint][role] ?? INK_BASE[role];
}

export function glassGrad(role: Role, tint: Tint): [string, string] {
  return GLASS_TINT[tint][role] ?? GLASS_BASE[role];
}

/* ── drawing ────────────────────────────────────────────────────────────── */

export function tracePane(ctx: CanvasRenderingContext2D, pane: Pane): void {
  const p = pane.p;
  ctx.beginPath();
  ctx.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
  ctx.closePath();
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function boundsOf(panes: Pane[]): Bounds {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const pane of panes) {
    for (let i = 0; i < pane.p.length; i += 2) {
      b.x0 = Math.min(b.x0, pane.p[i]!);
      b.x1 = Math.max(b.x1, pane.p[i]!);
      b.y0 = Math.min(b.y0, pane.p[i + 1]!);
      b.y1 = Math.max(b.y1, pane.p[i + 1]!);
    }
  }
  return b;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** One pane of glass: graded colour, a streak, interior leading on big pieces, then the came. */
function paintGlassPane(ctx: CanvasRenderingContext2D, pane: Pane, tint: Tint, seed: number): void {
  const b = boundsOf([pane]);
  const [hi, lo] = glassGrad(pane.r, tint);
  const grad = ctx.createLinearGradient(b.x0, b.y0, b.x0 + (b.x1 - b.x0) * 0.7, b.y1);
  grad.addColorStop(0, hi);
  grad.addColorStop(1, lo);
  tracePane(ctx, pane);
  ctx.fillStyle = grad;
  ctx.fill();

  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  if (pane.r !== "glow" && pane.r !== "dark" && w * h > 900) {
    ctx.save();
    tracePane(ctx, pane);
    ctx.clip();
    // painted streaks so no piece reads as a flat sticker
    for (let i = 0; i < 5; i++) {
      const x = b.x0 + hash(seed + i) * w;
      ctx.strokeStyle = i % 2 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.16)";
      ctx.lineWidth = 2 + hash(seed + i + 9) * 7;
      ctx.beginPath();
      ctx.moveTo(x, b.y0);
      ctx.lineTo(x - w * 0.3, b.y1);
      ctx.stroke();
    }
    if (h > 70 || w > 60) {
      const cuts = Math.min(3, Math.floor(Math.max(h, w) / 55));
      ctx.strokeStyle = "#08070d";
      ctx.lineWidth = 2;
      for (let i = 1; i <= cuts; i++) {
        const y = b.y0 + (h * i) / (cuts + 1) + (hash(seed + i * 3) - 0.5) * 14;
        ctx.beginPath();
        ctx.moveTo(b.x0 - 4, y);
        ctx.lineTo(b.x1 + 4, y + (hash(seed + i * 7) - 0.5) * 30);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  tracePane(ctx, pane);
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#08070d";
  ctx.lineWidth = pane.r === "glow" ? 1 : 2.8;
  ctx.stroke();
}

/** Draw one part in figure space. `silhouette` draws only the heavy backing outline. */
export function paintPart(
  ctx: CanvasRenderingContext2D,
  part: Part,
  material: Material,
  tint: Tint,
  silhouette: boolean
): void {
  if (silhouette) {
    ctx.strokeStyle = INK.black;
    ctx.fillStyle = INK.black;
    ctx.lineWidth = material === "ink" ? 15 : 8;
    ctx.lineJoin = "miter";
    ctx.miterLimit = 3;
    for (const pane of part.panes) {
      tracePane(ctx, pane);
      ctx.fill();
      ctx.stroke();
    }
    return;
  }
  part.panes.forEach((pane, i) => {
    if (material === "glass") {
      paintGlassPane(ctx, pane, tint, i * 17 + part.panes.length);
      return;
    }
    tracePane(ctx, pane);
    ctx.fillStyle = inkColor(pane.r, tint);
    ctx.fill();
    ctx.strokeStyle = INK.black;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  });
}

function applyChain(ctx: CanvasRenderingContext2D, byId: Map<PartId, Part>, part: Part, pose: Pose): void {
  if (part.parent) applyChain(ctx, byId, byId.get(part.parent)!, pose);
  const pp = pose[part.id];
  if (!pp) return;
  ctx.translate(part.pivot[0] + pp.dx, part.pivot[1] + pp.dy);
  ctx.rotate(pp.rot);
  ctx.translate(-part.pivot[0], -part.pivot[1]);
}

const partMaps = new WeakMap<Figure, Map<PartId, Part>>();

export function partMap(figure: Figure): Map<PartId, Part> {
  let m = partMaps.get(figure);
  if (!m) {
    m = new Map(figure.parts.map((p) => [p.id, p]));
    partMaps.set(figure, m);
  }
  return m;
}

/** Draw a posed figure with its feet at the current origin. */
export function paintFigure(
  ctx: CanvasRenderingContext2D,
  figure: Figure,
  material: Material,
  tint: Tint,
  pose: Pose,
  options: { flat?: string } = {}
): void {
  const map = partMap(figure);
  for (const silhouette of [true, false]) {
    for (const part of figure.parts) {
      ctx.save();
      applyChain(ctx, map, part, pose);
      if (options.flat) {
        ctx.fillStyle = options.flat;
        ctx.strokeStyle = options.flat;
        ctx.lineWidth = 15;
        for (const pane of part.panes) {
          tracePane(ctx, pane);
          ctx.fill();
          if (silhouette) ctx.stroke();
        }
      } else {
        paintPart(ctx, part, material, tint, silhouette);
      }
      ctx.restore();
    }
    if (options.flat) break;
  }
}

/* ── portraits ──────────────────────────────────────────────────────────── */

const portraits = new Map<string, string>();

export function portraitUrl(spriteKey: string, material: Material): string {
  const key = `${material}:${spriteKey}`;
  let url = portraits.get(key);
  if (!url) {
    const { figure, tint } = figureFor(spriteKey);
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 240;
    const ctx = canvas.getContext("2d")!;
    // Head and shoulders: fit the crown of the head to the top and put the neck a little above the middle.
    const head = figure.parts.find((p) => p.id === "head");
    const neck = head?.pivot ?? [6, -302];
    const crown = head && head.panes.length ? boundsOf(head.panes).y0 : neck[1] - 100;
    const k = Math.min(1.7, Math.max(0.9, 124 / (neck[1] - crown)));
    ctx.translate(96 - neck[0] * k - 6, 142 - neck[1] * k);
    ctx.scale(k, k);
    paintFigure(ctx, figure, material, tint ?? "hero", poseFigure(figure, "idle", 0, 0, true));
    url = canvas.toDataURL("image/png");
    portraits.set(key, url);
  }
  return url;
}
