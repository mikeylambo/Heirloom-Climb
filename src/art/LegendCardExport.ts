import { AWAKENINGS, TITLES } from "../sim/data/cursesTitles";
import { EFFECT_LABELS } from "../sim/data/items";
import { computeHeirloomStats, describeCurseSummary, getHeirloomDisplayName, itemEffects } from "../sim/heirloom";
import type { HeirloomItem } from "../sim/types";
import { paintHeirloomWindow, paintItemGlyph } from "./glassArt";

const BODY = "'Archivo', system-ui, sans-serif";
const NAME = "'Grenze Gotisch', Georgia, serif";
const NUM = "'Big Shoulders', 'Archivo', sans-serif";

const count = (n: number, word: string, plural = "s"): string => `${n} ${n === 1 ? word : word + plural}`;

/** A shareable card: the heirloom's window beside everything that has happened to it. */
export function renderLegendCardCanvas(item: HeirloomItem, dynastyAge: number): HTMLCanvasElement {
  const w = 780;
  const h = 460;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#0b0a14";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#ff4d6d";
  ctx.beginPath();
  ctx.moveTo(244, 0);
  ctx.lineTo(262, 0);
  ctx.lineTo(214, h);
  ctx.lineTo(196, h);
  ctx.fill();
  paintHeirloomWindow(ctx, 26, 56, 180, 340, item);
  paintItemGlyph(ctx, item, 116, 236, 270);

  const left = 280;
  const width = w - left - 28;
  let y = 56;
  const line = (text: string, font: string, color: string, gap: number) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, left, y, width);
    y += gap;
  };

  line(getHeirloomDisplayName(item), `700 38px ${NAME}`, item.awakening ? "#ffd23f" : "#f6f3ea", 28);
  line(
    [count(item.kills, "kill"), count(item.bearers.length, "bearer"), count(item.bossKills, "boss", "es")].join(", "),
    `700 15px ${BODY}`,
    "#b9b4d6",
    42
  );

  const stats = computeHeirloomStats(item);
  const pairs: [string, number][] = [["Power", stats.pow], ["Vitality", stats.vit], ["Speed", stats.spd], ["Defence", stats.def], ["Crit", stats.crit], ["Resist", stats.res]];
  pairs.forEach(([label, value], i) => {
    const x = left + i * 78;
    ctx.fillStyle = "#f6f3ea";
    ctx.font = `900 34px ${NUM}`;
    ctx.fillText(`${value}`, x, y);
    ctx.fillStyle = "#b9b4d6";
    ctx.font = `500 12px ${BODY}`;
    ctx.fillText(label, x, y + 16);
  });
  y += 46;

  if (item.awakening) line(AWAKENINGS[item.awakening].name, `700 20px ${NAME}`, "#ffd23f", 24);
  const effects = itemEffects(item);
  if (effects.length) line(effects.map((t) => EFFECT_LABELS[t.id](t.value)).join(", "), `700 14px ${BODY}`, "#9be8cf", 22);
  const forgings = item.forgings ?? [];
  if (forgings.length) line(`Forged from ${forgings.slice(-4).map((f) => f.material).join(", ")}`, `500 14px ${BODY}`, "#f6f3ea", 22);
  if (item.titles.length) line(item.titles.map((t) => TITLES[t]?.label ?? t).join(", "), `700 14px ${BODY}`, "#ffd23f", 22);
  const curses = describeCurseSummary(item);
  if (curses.length) line(curses.join(", "), `700 14px ${BODY}`, "#ff8da1", 22);

  y += 12;
  const bearers = item.bearers.slice(-5);
  if (bearers.length === 0) line("Not yet carried.", `500 14px ${BODY}`, "#b9b4d6", 20);
  for (const b of bearers) {
    if (y > h - 46) break;
    line(
      b.fellTo ? `${b.name} fell on floor ${b.deepestFloor} to ${b.fellTo}` : `${b.name} broke the curse on floor ${b.deepestFloor}`,
      `500 14px ${BODY}`,
      "#f6f3ea",
      21
    );
  }

  ctx.fillStyle = "#6d6890";
  ctx.font = `700 13px ${BODY}`;
  ctx.textAlign = "right";
  ctx.fillText(`Heirloom Climb, dynasty age ${dynastyAge}`, w - 28, h - 22);
  return canvas;
}
