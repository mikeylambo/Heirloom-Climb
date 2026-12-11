import { CLASSES, temper } from "../sim/heroes";
import { PANES } from "../sim/panes";
import type { House } from "../sim/types";
import { paintHeirloomWindow } from "./glassArt";

const BODY = "'Archivo', system-ui, sans-serif";
const NAME = "'Grenze Gotisch', Georgia, serif";

const count = (n: number, word: string, plural = "s"): string => `${n} ${n === 1 ? word : word + plural}`;

/** A shareable card: the window beside who set each pane and who carried it. */
export function renderLegendCardCanvas(house: House): HTMLCanvasElement {
  const w = 780;
  const h = 460;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const heirloom = house.heirloom;

  ctx.fillStyle = "#0b0a14";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#ff4d6d";
  ctx.beginPath();
  ctx.moveTo(268, 0);
  ctx.lineTo(286, 0);
  ctx.lineTo(238, h);
  ctx.lineTo(220, h);
  ctx.fill();
  paintHeirloomWindow(ctx, 26, 56, 200, 300, heirloom);

  const left = 304;
  const width = w - left - 28;
  let y = 66;
  const line = (text: string, font: string, color: string, gap: number) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, left, y, width);
    y += gap;
  };

  line(heirloom.name, `700 44px ${NAME}`, "#f6f3ea", 28);
  const tempered = temper(heirloom);
  line(
    [count(heirloom.kills, "kill"), count(heirloom.bossKills, "boss", "es"), tempered ? `tempered ${tempered}` : ""].filter(Boolean).join(", "),
    `700 15px ${BODY}`,
    "#b9b4d6",
    36
  );

  for (const pane of [...heirloom.panes].reverse()) {
    line(`${PANES[pane.id].name}${pane.tier > 1 ? ` ${"I".repeat(pane.tier)}` : ""}`, `700 22px ${NAME}`, "#ffd23f", 17);
    line(`${pane.by}, floor ${pane.floor}`, `500 13px ${BODY}`, "#b9b4d6", 24);
  }
  if (!heirloom.panes.length) line("The window is empty.", `500 15px ${BODY}`, "#b9b4d6", 24);

  y += 8;
  for (const b of house.fallen.slice(-4).reverse()) {
    if (y > h - 44) break;
    line(
      b.won ? `${b.name} the ${CLASSES[b.classId].name} broke the curse` : `${b.name} the ${CLASSES[b.classId].name} fell on floor ${b.floor} to ${b.fellTo.replace(/^The /, "the ")}`,
      `500 14px ${BODY}`,
      "#f6f3ea",
      21
    );
  }

  ctx.fillStyle = "#6d6890";
  ctx.font = `700 13px ${BODY}`;
  ctx.textAlign = "right";
  ctx.fillText(`Heirloom Climb, generation ${house.generation}`, w - 28, h - 20);
  return canvas;
}
