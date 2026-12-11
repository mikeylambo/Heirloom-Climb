import { itemEffects } from "../sim/heirloom";
import type { BiomeId, HeirloomItem } from "../sim/types";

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

/* ── the heirloom's own window ──────────────────────────────────────────── */

export type MarkKind = "bearer" | "forged" | "title" | "curse" | "awakening";

const MARK_COLORS: Record<MarkKind, string> = {
  bearer: "#c42b45",
  forged: "#e0a53a",
  title: "#3f6fe0",
  curse: "#8a4ad0",
  awakening: "#fff1bd"
};

/** What has happened to this item, in the order the panes light. */
export function heirloomMarks(item: HeirloomItem): MarkKind[] {
  return [
    ...item.bearers.map((): MarkKind => "bearer"),
    ...(item.forgings ?? []).map((): MarkKind => "forged"),
    ...item.titles.map((): MarkKind => "title"),
    ...item.curses.map((): MarkKind => "curse"),
    ...(item.awakening ? (["awakening", "awakening", "awakening"] as MarkKind[]) : [])
  ];
}

const COLS = 4;
const ROWS = 7;
export const HEIRLOOM_PANES = COLS * ROWS;

/** Lit panes climb from the sill: an empty window is a young heirloom. */
export function paintHeirloomWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  item: HeirloomItem
): void {
  const marks = heirloomMarks(item);
  const rnd = seeded(item.baseName.length * 31 + 5);
  const lead = Math.max(1.5, w / 80);
  const cw = w / COLS;
  const ch = h / ROWS;
  const jitter: [number, number][][] = [];
  for (let r = 0; r <= ROWS; r++) {
    jitter[r] = [];
    for (let c = 0; c <= COLS; c++) {
      const edge = c === 0 || c === COLS || r === 0 || r === ROWS;
      jitter[r]![c] = [x + c * cw + (edge ? 0 : (rnd() - 0.5) * cw * 0.5), y + r * ch + (edge ? 0 : (rnd() - 0.5) * ch * 0.4)];
    }
  }
  ctx.save();
  lancetPath(ctx, x, y, w, h);
  ctx.clip();
  let index = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const a = jitter[r]![c]!;
      const b = jitter[r]![c + 1]!;
      const d = jitter[r + 1]![c + 1]!;
      const e = jitter[r + 1]![c]!;
      const mark = marks[index++];
      const color = mark ? MARK_COLORS[mark] : index % 2 ? "#161425" : "#1c1930";
      pane(ctx, [...a, ...b, ...d, ...e], color, rnd, lead);
    }
  }
  ctx.restore();
  lancetPath(ctx, x, y, w, h);
  ctx.strokeStyle = LEAD;
  ctx.lineWidth = lead * 4;
  ctx.stroke();
  ctx.strokeStyle = item.awakening ? "#ffd56a" : "#6d6353";
  ctx.lineWidth = lead * 1.2;
  ctx.stroke();
}

/** The item itself, set in the window. Centred on (cx, cy), `s` pixels tall. */
export function paintItemGlyph(ctx: CanvasRenderingContext2D, item: HeirloomItem, cx: number, cy: number, s: number): void {
  const k = s / 460;
  ctx.save();
  ctx.translate(cx - 180 * k, cy - 243 * k);
  ctx.scale(k, k);
  const shapes: [string, number[]][] =
    item.slot === "weapon"
      ? [
          ["#eef7fb", [180, 20, 208, 66, 204, 322, 180, 322]],
          ["#9fc4d8", [180, 20, 180, 322, 156, 322, 152, 66]],
          ["#e2b356", [96, 322, 180, 306, 264, 322, 252, 348, 180, 336, 108, 348]],
          ["#3a2a1c", [166, 346, 194, 346, 192, 420, 168, 420]],
          ["#e2b356", [180, 416, 204, 440, 180, 466, 156, 440]],
          ["#c42b45", [180, 312, 194, 326, 180, 342, 166, 326]]
        ]
      : [
          ["#e2b356", [180, 60, 266, 150, 250, 300, 180, 380, 110, 300, 94, 150]],
          ["#14122a", [180, 116, 222, 168, 216, 270, 180, 312, 144, 270, 138, 168]],
          ["#c42b45", [180, 152, 208, 214, 180, 276, 152, 214]],
          ["#eef7fb", [180, 380, 204, 416, 180, 462, 156, 416]]
        ];
  for (const pass of [0, 1]) {
    for (const [color, p] of shapes) {
      ctx.beginPath();
      ctx.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.strokeStyle = LEAD;
      if (pass === 0) {
        ctx.lineWidth = 20;
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

const windowUrls = new Map<string, string>();

/** Small image of an heirloom's window for the HUD and lists. */
export function heirloomWindowUrl(item: HeirloomItem): string {
  const key = `${item.id}:${item.slot}:${heirloomMarks(item).join("")}:${itemEffects(item).length}`;
  let url = windowUrls.get(key);
  if (!url) {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 240;
    const ctx = canvas.getContext("2d")!;
    paintHeirloomWindow(ctx, 10, 8, 140, 224, item);
    paintItemGlyph(ctx, item, 80, 128, 178);
    url = canvas.toDataURL("image/png");
    windowUrls.set(key, url);
  }
  return url;
}
