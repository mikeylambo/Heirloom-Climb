import { PANES } from "../sim/panes";
import type { BiomeId, Heirloom } from "../sim/types";
import { iconPath } from "../ui/icons";
import { KIND_COLORS, OUTLINE, PANE_SHAPES } from "../ui/windowShape";

/**
 * Cathedral windows. Designed tracery in a narrow palette (field, border, accent) so the glass
 * reads as architecture rather than confetti.
 */

export interface GlassPalette {
  field: string[];
  border: string[];
  jewel: string[];
}

export const BIOME_GLASS: Record<BiomeId, GlassPalette> = {
  crypt: {
    field: ["#101a4a", "#152260", "#0d143a", "#1b2a6c", "#231a52"],
    border: ["#5a0f22", "#731328", "#45091a"],
    jewel: ["#c98d2c", "#e0ad48", "#9c2032"]
  },
  catacombs: {
    field: ["#06303a", "#0a404a", "#04242e", "#0d4a52", "#10324a"],
    border: ["#14264f", "#1b3366", "#0e1b39"],
    jewel: ["#4fb8a4", "#9fd8c0", "#b8893a"]
  },
  belfry: {
    field: ["#2a1240", "#3a1a58", "#21103a", "#4a2266", "#30163e"],
    border: ["#6b4a16", "#8a6020", "#4e340e"],
    jewel: ["#e8c060", "#f0dca0", "#a06ad0"]
  }
};

const LEAD = "#07070c";

function seeded(seed: number): () => number {
  let s = seed * 2654435761 + 17;
  return () => {
    s = (s * 16807) % 2147483647;
    if (s <= 0) s += 2147483646;
    return s / 2147483647;
  };
}

export function lancetPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const spring = y + w * 0.82;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, spring);
  ctx.quadraticCurveTo(x, y + w * 0.28, x + w / 2, y);
  ctx.quadraticCurveTo(x + w, y + w * 0.28, x + w, spring);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function pane(ctx: CanvasRenderingContext2D, pts: number[], color: string, rnd: () => number, lead: number): void {
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  // uneven hand-blown glass: a soft bright spot and a darker edge
  const cx = (pts[0]! + pts[4 % pts.length]!) / 2 + (rnd() - 0.5) * 10;
  const cy = (pts[1]! + pts[5 % pts.length]!) / 2 + (rnd() - 0.5) * 10;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 36);
  const lift = rnd();
  glow.addColorStop(0, `rgba(255,255,255,${0.04 + lift * 0.14})`);
  glow.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.strokeStyle = LEAD;
  ctx.lineWidth = lead;
  ctx.lineJoin = "round";
  ctx.stroke();
}

/** One lancet: jewelled border, diamond-quarry field, and a rose in the arch. */
export function paintWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palette: GlassPalette,
  seed: number
): void {
  const rnd = seeded(seed);
  const pick = (list: string[]) => list[Math.floor(rnd() * list.length)]!;
  const lead = Math.max(2, w / 70);
  const band = w * 0.13;

  ctx.save();
  lancetPath(ctx, x, y, w, h);
  ctx.clip();
  ctx.fillStyle = LEAD;
  ctx.fillRect(x, y, w, h);

  // diamond quarries
  const dw = w / 4.4;
  const dh = dw * 1.55;
  for (let row = -1; row < h / (dh / 2) + 1; row++) {
    for (let col = -1; col < w / dw + 1; col++) {
      const cx = x + col * dw + (row % 2 ? dw / 2 : 0);
      const cy = y + (row * dh) / 2;
      pane(ctx, [cx, cy - dh / 2, cx + dw / 2, cy, cx, cy + dh / 2, cx - dw / 2, cy], pick(palette.field), rnd, lead);
    }
  }

  // central medallions
  for (let i = 0; i < 2; i++) {
    const cx = x + w / 2;
    const cy = y + h * (0.52 + i * 0.27);
    const r = w * 0.22;
    pane(ctx, [cx, cy - r * 1.5, cx + r, cy, cx, cy + r * 1.5, cx - r, cy], pick(palette.border), rnd, lead * 1.6);
    pane(ctx, [cx, cy - r * 0.7, cx + r * 0.46, cy, cx, cy + r * 0.7, cx - r * 0.46, cy], pick(palette.jewel), rnd, lead);
  }

  // rose in the arch
  const cx = x + w / 2;
  const cy = y + w * 0.56;
  const outer = w * 0.34;
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    pane(
      ctx,
      [cx, cy, cx + Math.cos(a0) * outer * 0.74, cy + Math.sin(a0) * outer * 0.74, cx + Math.cos(am) * outer, cy + Math.sin(am) * outer, cx + Math.cos(a1) * outer * 0.74, cy + Math.sin(a1) * outer * 0.74],
      i % 2 ? pick(palette.border) : pick(palette.field),
      rnd,
      lead * 1.3
    );
  }
  ctx.beginPath();
  ctx.arc(cx, cy, outer * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = pick(palette.jewel);
  ctx.fill();
  ctx.strokeStyle = LEAD;
  ctx.lineWidth = lead * 1.4;
  ctx.stroke();

  // side borders
  for (const bx of [x, x + w - band]) {
    for (let by = y; by < y + h; by += band * 1.9) {
      pane(ctx, [bx, by, bx + band, by, bx + band, by + band * 1.9, bx, by + band * 1.9], pick(palette.border), rnd, lead);
      pane(ctx, [bx, by, bx + band, by, bx + band, by + band * 0.5, bx, by + band * 0.5], pick(palette.jewel), rnd, lead);
    }
  }
  ctx.restore();

  lancetPath(ctx, x, y, w, h);
  ctx.strokeStyle = LEAD;
  ctx.lineWidth = lead * 3.4;
  ctx.stroke();
  ctx.strokeStyle = "#4b4458";
  ctx.lineWidth = lead;
  ctx.stroke();
}

export function windowCanvas(w: number, h: number, palette: GlassPalette, seed: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paintWindow(canvas.getContext("2d")!, 10, 10, w - 20, h - 20, palette, seed);
  return canvas;
}

/* ── the heirloom's own window, for the legend card ─────────────────────── */

export function paintHeirloomWindow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, heirloom: Heirloom): void {
  const sx = w / 100;
  const sy = h / 150;
  const rnd = seeded(41);
  const flat = (points: [number, number][]) => points.flatMap(([px, py]) => [x + px * sx, y + py * sy]);
  PANE_SHAPES.forEach((shape, slot) => {
    const held = heirloom.panes.find((p, i) => (p.slot ?? i) === slot);
    pane(ctx, flat(shape.points), held ? KIND_COLORS[PANES[held.id].kind] : "#1a172c", rnd, Math.max(2, sx * 1.6));
    if (!held) return;
    const size = 20 * sx;
    ctx.save();
    ctx.translate(x + shape.centre[0] * sx - size / 2, y + shape.centre[1] * sy - size / 2);
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = PANES[held.id].kind === "cursed" ? "#f6f3ea" : LEAD;
    ctx.fill(new Path2D(iconPath(held.id)), "evenodd");
    ctx.restore();
  });
  ctx.beginPath();
  OUTLINE.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * sx, y + py * sy) : ctx.moveTo(x + px * sx, y + py * sy)));
  ctx.closePath();
  ctx.strokeStyle = LEAD;
  ctx.lineWidth = sx * 5;
  ctx.stroke();
  ctx.strokeStyle = "#6d6353";
  ctx.lineWidth = sx * 1.4;
  ctx.stroke();
}
