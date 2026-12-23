import { figureFor, type FigureEntry } from "./roster";
import { paintedFor, type PaintedImage } from "./painted";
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

/** Shift a #rrggbb colour toward white (k > 0) or black (k < 0). */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

function centroid(pane: Pane): [number, number] {
  let x = 0;
  let y = 0;
  const n = pane.p.length / 2;
  for (let i = 0; i < pane.p.length; i += 2) {
    x += pane.p[i]!;
    y += pane.p[i + 1]!;
  }
  return [x / n, y / n];
}

const METAL: ReadonlySet<Role> = new Set<Role>(["metal", "metalHi", "metalLo"]);
const CLOTH: ReadonlySet<Role> = new Set<Role>(["cloth", "clothLo"]);
const TRIM: ReadonlySet<Role> = new Set<Role>(["accent", "accentLo"]);
const SKIN: ReadonlySet<Role> = new Set<Role>(["flesh", "fleshLo"]);
const BONE: ReadonlySet<Role> = new Set<Role>(["bone", "boneLo"]);

/** Grisaille: the brown-black vitreous paint a glazier traces and mattes onto glass before firing. */
const TRACE = "rgba(34,20,12,0.82)";
const TRACE_SOFT = "rgba(34,20,12,0.42)";

function line(ctx: CanvasRenderingContext2D, pts: number[], width: number, color = TRACE): void {
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  if (pts.length === 6) ctx.quadraticCurveTo(pts[2]!, pts[3]!, pts[4]!, pts[5]!);
  else for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

/** The pane drawn again, drawn in toward its middle: the inset line a glazier paints along a plate's edge. */
function inset(ctx: CanvasRenderingContext2D, pane: Pane, k: number, cx: number, cy: number): void {
  ctx.beginPath();
  for (let i = 0; i < pane.p.length; i += 2) {
    const x = cx + (pane.p[i]! - cx) * k;
    const y = cy + (pane.p[i + 1]! - cy) * k;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** The pane's lowest edge, where a hem or a border runs. */
function lowEdge(pane: Pane): [number, number, number, number] {
  const n = pane.p.length / 2;
  let best = 0;
  let bestY = -Infinity;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const y = (pane.p[i * 2 + 1]! + pane.p[j * 2 + 1]!) / 2;
    const len = Math.abs(pane.p[i * 2]! - pane.p[j * 2]!);
    if (len > 8 && y > bestY) {
      bestY = y;
      best = i;
    }
  }
  const j = (best + 1) % n;
  return [pane.p[best * 2]!, pane.p[best * 2 + 1]!, pane.p[j * 2]!, pane.p[j * 2 + 1]!];
}

/** A diaper: a lattice of small painted motifs, the way a glazier dresses a robe or a field of colour. */
function diaper(ctx: CanvasRenderingContext2D, b: Bounds, step: number, seed: number, motif: "quatrefoil" | "dot" | "scale"): void {
  const off = hash(seed) * step;
  for (let y = b.y0 - step + off; y < b.y1 + step; y += step) {
    const row = Math.round((y - b.y0) / step);
    for (let x = b.x0 - step + (row % 2 ? step / 2 : 0); x < b.x1 + step; x += step) {
      if (motif === "dot") {
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fillStyle = TRACE_SOFT;
        ctx.fill();
      } else if (motif === "scale") {
        ctx.beginPath();
        ctx.arc(x, y, step * 0.55, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.strokeStyle = TRACE_SOFT;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      } else {
        ctx.fillStyle = TRACE_SOFT;
        for (const [dx, dy] of [[0, -2.6], [2.6, 0], [0, 2.6], [-2.6, 0]] as const) {
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,240,210,0.22)";
        ctx.fill();
      }
    }
  }
}

/** A face in profile, looking right: brow, an almond eye, the line of the nose, a mouth and the jaw's shadow. */
function face(ctx: CanvasRenderingContext2D, b: Bounds): void {
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const ex = b.x1 - w * 0.34;
  const ey = b.y0 + h * 0.36;
  const s = Math.min(w, h);
  // the brow's shadow, matted over the eye
  ctx.beginPath();
  ctx.ellipse(ex, ey - s * 0.06, s * 0.26, s * 0.12, 0.1, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(60,30,18,0.35)";
  ctx.fill();
  line(ctx, [ex - s * 0.22, ey - s * 0.12, ex, ey - s * 0.22, ex + s * 0.22, ey - s * 0.13], 2.2);
  ctx.beginPath();
  ctx.moveTo(ex - s * 0.12, ey);
  ctx.quadraticCurveTo(ex, ey - s * 0.08, ex + s * 0.12, ey);
  ctx.quadraticCurveTo(ex, ey + s * 0.06, ex - s * 0.12, ey);
  ctx.strokeStyle = TRACE;
  ctx.fillStyle = "rgba(245,235,215,0.85)";
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ex + s * 0.04, ey - s * 0.005, s * 0.045, 0, Math.PI * 2);
  ctx.fillStyle = TRACE;
  ctx.fill();
  line(ctx, [ex + s * 0.2, ey - s * 0.1, ex + s * 0.3, ey + s * 0.18, ex + s * 0.2, ey + s * 0.26], 1.5);
  line(ctx, [ex + s * 0.02, ey + s * 0.42, ex + s * 0.12, ey + s * 0.44, ex + s * 0.22, ey + s * 0.41], 1.4);
  line(ctx, [b.x0 + w * 0.3, b.y1 - h * 0.1, ex, b.y1 - h * 0.02, b.x1 - w * 0.08, b.y1 - h * 0.12], 3, TRACE_SOFT);
}

/**
 * One pane of lit, painted glass. Light comes through from the upper left: the glass glows just off its middle and
 * is matted darker toward its came; the near edges catch a bevel and the far edges fall into shadow. Over that, the
 * glazier's trace: folds and a hem on cloth, a diaper on gilt and big fields, inset edging and rivets on plate, a face
 * on skin, cracks on bone, a glint where the light first strikes.
 */
function paintGlassPane(ctx: CanvasRenderingContext2D, pane: Pane, tint: Tint, seed: number, partId: PartId): void {
  const b = boundsOf([pane]);
  const [hi, lo] = glassGrad(pane.r, tint);
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const size = Math.max(w, h);
  const [cx, cy] = centroid(pane);
  const glow = pane.r === "glow";

  const grad = ctx.createRadialGradient(cx - w * 0.18, cy - h * 0.22, size * 0.04, cx, cy, size * 0.78);
  grad.addColorStop(0, glow ? "#ffffff" : shade(hi, 0.12));
  grad.addColorStop(0.35, hi);
  grad.addColorStop(1, lo);
  tracePane(ctx, pane);
  ctx.fillStyle = grad;
  ctx.fill();

  if (!glow && pane.r !== "dark" && size > 10) {
    ctx.save();
    tracePane(ctx, pane);
    ctx.clip();
    const area = w * h;

    // matting: a smoky wash, scraped back where the light comes through
    const mat = ctx.createRadialGradient(cx - w * 0.2, cy - h * 0.25, size * 0.08, cx, cy, size * 0.85);
    mat.addColorStop(0, "rgba(40,24,14,0)");
    mat.addColorStop(1, "rgba(40,24,14,0.5)");
    ctx.fillStyle = mat;
    ctx.fillRect(b.x0 - 2, b.y0 - 2, w + 4, h + 4);

    if (area > 500) {
      if (CLOTH.has(pane.r)) {
        if (area > 2200) diaper(ctx, b, 15, seed, "quatrefoil");
        const folds = 2 + Math.floor(hash(seed) * 3);
        for (let i = 0; i < folds; i++) {
          const x = b.x0 + w * (0.15 + 0.7 * hash(seed + i * 5));
          const bend = (hash(seed + i * 11) - 0.5) * w * 0.35;
          line(ctx, [x + 2, b.y0 - 2, x + 2 + bend, b.y0 + h * 0.5, x + 2 + bend * 1.6, b.y1 + 2], 5, "rgba(34,20,12,0.22)");
          line(ctx, [x, b.y0 - 2, x + bend, b.y0 + h * 0.5, x + bend * 1.6, b.y1 + 2], 1.6);
        }
        if (h > 40) {
          const [x0, y0, x1, y1] = lowEdge(pane);
          const k = 6 / Math.max(1, Math.hypot(cx - (x0 + x1) / 2, cy - (y0 + y1) / 2));
          const ox = (cx - (x0 + x1) / 2) * k;
          const oy = (cy - (y0 + y1) / 2) * k;
          line(ctx, [x0 + ox, y0 + oy, x1 + ox, y1 + oy], 1.4);
          line(ctx, [x0 + ox * 2.2, y0 + oy * 2.2, x1 + ox * 2.2, y1 + oy * 2.2], 1.4);
          const n = Math.max(2, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 9));
          for (let i = 0; i <= n; i++) {
            ctx.beginPath();
            ctx.arc(x0 + ((x1 - x0) * i) / n + ox * 1.6, y0 + ((y1 - y0) * i) / n + oy * 1.6, 1.4, 0, Math.PI * 2);
            ctx.fillStyle = TRACE;
            ctx.fill();
          }
        }
      } else if (METAL.has(pane.r)) {
        inset(ctx, pane, 0.8, cx, cy);
        ctx.strokeStyle = TRACE_SOFT;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        line(ctx, [b.x0 + w * 0.22, b.y0, b.x0 + w * 0.05, b.y1], 6, "rgba(255,255,255,0.12)");
        if (area > 1400) {
          const [x0, y0, x1, y1] = [pane.p[0]!, pane.p[1]!, pane.p[2]!, pane.p[3]!];
          for (const t of [0.22, 0.5, 0.78]) {
            const px = x0 + (x1 - x0) * t;
            const py = y0 + (y1 - y0) * t;
            const k = 7 / Math.max(1, Math.hypot(cx - px, cy - py));
            const rx = px + (cx - px) * k;
            const ry = py + (cy - py) * k;
            ctx.beginPath();
            ctx.arc(rx, ry, 2.1, 0, Math.PI * 2);
            ctx.fillStyle = TRACE;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(rx - 0.6, ry - 0.6, 0.9, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255,255,255,0.5)";
            ctx.fill();
          }
        }
      } else if (TRIM.has(pane.r)) {
        diaper(ctx, b, 9, seed, "dot");
        inset(ctx, pane, 0.72, cx, cy);
        ctx.strokeStyle = TRACE_SOFT;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (SKIN.has(pane.r) && partId === "head") {
        face(ctx, b);
      } else if (BONE.has(pane.r)) {
        line(ctx, [cx - w * 0.2, b.y0 + h * 0.2, cx + w * 0.05, cy, cx - w * 0.05, b.y1 - h * 0.2], 1.2, TRACE_SOFT);
        for (let i = 0; i < 4; i++) {
          const y = b.y0 + h * (0.3 + i * 0.15);
          line(ctx, [b.x1 - w * 0.25, y, b.x1, y - 3], 1, TRACE_SOFT);
        }
      } else if (pane.r === "leather") {
        inset(ctx, pane, 0.78, cx, cy);
        ctx.setLineDash([2.2, 3.2]);
        ctx.strokeStyle = "rgba(230,200,160,0.35)";
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // a glint where the light first strikes
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.2, cy - h * 0.24, Math.max(2, w * 0.12), Math.max(1.2, h * 0.035), -0.7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fill();
    }

    // bevel: the far edges in shadow, the near ones lit
    const bevel = Math.min(5, 1.2 + size * 0.05);
    ctx.lineJoin = "round";
    ctx.save();
    ctx.translate(-bevel * 0.8, -bevel * 0.8);
    tracePane(ctx, pane);
    ctx.strokeStyle = "rgba(4,3,10,0.45)";
    ctx.lineWidth = bevel * 2.2;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(bevel * 0.7, bevel * 0.7);
    tracePane(ctx, pane);
    ctx.strokeStyle = "rgba(255,248,230,0.15)";
    ctx.lineWidth = bevel * 1.3;
    ctx.stroke();
    ctx.restore();

    // big pieces are cut smaller, as a glazier would: leading across, and down on the widest
    if (size > 46 && (CLOTH.has(pane.r) || (METAL.has(pane.r) && w * h > 3000))) {
      ctx.strokeStyle = "#0b0908";
      ctx.lineWidth = 1.6;
      const cuts = Math.min(4, Math.floor(h / 38));
      for (let i = 1; i <= cuts; i++) {
        const y = b.y0 + (h * i) / (cuts + 1) + (hash(seed + i * 3) - 0.5) * 12;
        ctx.beginPath();
        ctx.moveTo(b.x0 - 4, y);
        ctx.lineTo(b.x1 + 4, y + (hash(seed + i * 7) - 0.5) * 26);
        ctx.stroke();
      }
      if (w > 52) {
        const x = b.x0 + w * (0.4 + hash(seed + 21) * 0.2);
        ctx.beginPath();
        ctx.moveTo(x, b.y0 - 4);
        ctx.lineTo(x + (hash(seed + 23) - 0.5) * 20, b.y1 + 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // the came: a dark lead line with a dull sheen along its top
  tracePane(ctx, pane);
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0b0908";
  ctx.lineWidth = glow ? 1 : size < 30 ? 1.6 : 2.1;
  ctx.stroke();
  if (!glow && size > 24) {
    ctx.save();
    ctx.translate(-0.6, -0.6);
    tracePane(ctx, pane);
    ctx.strokeStyle = "rgba(150,140,130,0.25)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }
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
    ctx.lineWidth = material === "ink" ? 15 : 5;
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
      paintGlassPane(ctx, pane, tint, i * 17 + part.panes.length, part.id);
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
  options: { flat?: string; painted?: Map<PartId, PaintedImage> } = {}
): void {
  const map = partMap(figure);
  if (options.painted) {
    // painted parts: each image turns about its joint; parts the set leaves out are not drawn
    for (const part of figure.parts) {
      const img = options.painted.get(part.id);
      if (!img?.image) continue;
      ctx.save();
      applyChain(ctx, map, part, pose);
      if (options.flat) ctx.filter = "brightness(0)";
      drawPainted(ctx, part, img);
      ctx.restore();
    }
    return;
  }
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

/** One painted part, its pivot pixel on the part's joint. */
export function drawPainted(ctx: CanvasRenderingContext2D, part: Part, img: PaintedImage): void {
  const k = img.unitsPerPx;
  const im = img.image!;
  ctx.drawImage(im, part.pivot[0] - img.pivot[0] * k, part.pivot[1] - img.pivot[1] * k, im.naturalWidth * k, im.naturalHeight * k);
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
    paintFigure(ctx, figure, material, tint ?? "hero", poseFigure(figure, "idle", 0, 0, true), { painted: paintedFor(spriteKey) });
    url = canvas.toDataURL("image/png");
    portraits.set(key, url);
  }
  return url;
}
