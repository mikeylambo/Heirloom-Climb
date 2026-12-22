import { CLASSES, temper } from "../sim/heroes";
import { PANES } from "../sim/panes";
import type { House } from "../sim/types";
import { paintHeirloomWindow } from "./glassArt";
import { NUMERAL, isHallowed, roseLit } from "../sim/vows";

/** The rose over the window's arch: eight petals, gold and violet when lit, slate when dark. */
function paintRose(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, lit: boolean): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#17152a";
  ctx.strokeStyle = "#05040a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.fillStyle = lit ? (i % 2 ? "#8a4ad0" : "#e0a53a") : "#3a3550";
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.5, r * 0.19, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = lit ? "#fffdf0" : "#4a4466";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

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
  if (house.rose) paintRose(ctx, 126, 50, 30, roseLit(house));
  if (house.vowsKept) {
    ctx.fillStyle = "#ffd23f";
    ctx.font = `700 18px ${NAME}`;
    ctx.textAlign = "center";
    ctx.fillText(NUMERAL.slice(1, house.vowsKept + 1).join("  "), 126, 392);
    ctx.textAlign = "left";
  }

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
    [
      count(heirloom.kills, "kill"),
      count(heirloom.bossKills, "boss", "es"),
      tempered ? `tempered ${tempered}` : "",
      house.rose ? "whole" : "",
      house.vowsKept ? `${count(house.vowsKept, "vow")} kept` : ""
    ]
      .filter(Boolean)
      .join(", "),
    `700 15px ${BODY}`,
    "#b9b4d6",
    36
  );

  for (const pane of [...heirloom.panes].reverse()) {
    line(`${isHallowed(house, pane.id) ? "✦ " : ""}${PANES[pane.id].name}${pane.tier > 1 ? ` ${"I".repeat(pane.tier)}` : ""}`, `700 22px ${NAME}`, "#ffd23f", 17);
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
