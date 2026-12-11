import { AWAKENINGS, TITLES } from "../sim/data/cursesTitles";
import { EFFECT_LABELS } from "../sim/data/items";
import { computeHeirloomStats, describeCurseSummary, getHeirloomDisplayName, itemEffects } from "../sim/heirloom";
import type { HeirloomItem } from "../sim/types";

/**
 * Generates a shareable FF/Gothic "Legend Card" PNG of a storied heirloom
 * with its stats, titles, awakening, curses, and bearer lineage.
 */
export function renderLegendCardCanvas(item: HeirloomItem, dynastyAge: number): HTMLCanvasElement {
  const w = 780;
  const h = 440;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Classic FF/PSO royal blue-to-obsidian gradient background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#10205c");
  bg.addColorStop(0.55, "#0a1238");
  bg.addColorStop(1, "#06081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle gothic corner glow
  const glow = ctx.createRadialGradient(w * 0.84, h * 0.25, 10, w * 0.84, h * 0.25, 220);
  glow.addColorStop(0, item.awakening ? "rgba(245, 208, 97, 0.35)" : item.curses.length > 0 ? "rgba(182, 102, 255, 0.32)" : "rgba(108, 182, 255, 0.22)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Outer double FF border
  ctx.strokeStyle = item.awakening ? "#f5d061" : item.curses.length > 0 ? "#c678ff" : "#dce9ff";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Header
  ctx.fillStyle = "#9fc3ff";
  ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`HEIRLOOM CLIMB · HOUSE VANE · DYNASTY AGE ${dynastyAge}`, 36, 48);

  const displayName = getHeirloomDisplayName(item);
  ctx.fillStyle = item.awakening ? "#ffe07d" : item.rarity === "legendary" ? "#ffd269" : "#ffffff";
  ctx.font = "700 30px Georgia, 'Times New Roman', serif";
  ctx.fillText(displayName, 36, 86, w - 72);

  // Rarity / Slot / Kills pill line
  ctx.fillStyle = "#b8d0ff";
  ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `${item.rarity.toUpperCase()} ${item.slot.toUpperCase()}  ·  ${item.kills} KILLS  ·  ${item.bearers.length} BEARER${item.bearers.length === 1 ? "" : "S"}  ·  ${item.bossKills} BOSSES SLAIN`,
    36,
    114
  );

  // Divider
  ctx.fillStyle = "rgba(176, 206, 255, 0.28)";
  ctx.fillRect(36, 128, w - 72, 1.5);

  // Stats grid
  const stats = computeHeirloomStats(item);
  const statPairs: [string, number][] = [
    ["POW", stats.pow],
    ["VIT", stats.vit],
    ["SPD", stats.spd],
    ["DEF", stats.def],
    ["CRIT", stats.crit],
    ["RES", stats.res]
  ];
  let sx = 36;
  for (const [label, val] of statPairs) {
    ctx.fillStyle = "rgba(8, 16, 48, 0.85)";
    ctx.fillRect(sx, 144, 110, 52);
    ctx.strokeStyle = "rgba(160, 198, 255, 0.4)";
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, 144, 110, 52);
    ctx.fillStyle = "#8cb4f5";
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(label, sx + 12, 164);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(val >= 0 ? `+${val}` : `${val}`, sx + 12, 188);
    sx += 118;
  }

  // Left column: Awakening, Effect, Titles, Curses
  let y = 224;
  if (item.awakening) {
    const aw = AWAKENINGS[item.awakening];
    ctx.fillStyle = "#ffe07d";
    ctx.font = "700 16px Georgia, serif";
    ctx.fillText(`★ AWAKENING: ${aw.name}`, 36, y);
    ctx.fillStyle = "#e8e3d5";
    ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(aw.summary, 36, y + 19, 360);
    y += 46;
  }

  const effects = itemEffects(item);
  if (effects.length > 0) {
    ctx.fillStyle = "#6ef5ed";
    ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`◆ ${effects.map((t) => EFFECT_LABELS[t.id](t.value)).join(" · ")}`, 36, y, 360);
    y += 24;
  }

  const forgings = item.forgings ?? [];
  if (forgings.length > 0) {
    ctx.fillStyle = "#e8e3d5";
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    const recent = forgings.slice(-3).map((f) => f.material).join(" · ");
    ctx.fillText(`FORGED FROM ${forgings.length}: ${recent}`, 36, y, 360);
    y += 24;
  }

  if (item.titles.length > 0) {
    ctx.fillStyle = "#f2cf66";
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    const titleNames = item.titles.map((t) => TITLES[t]?.label ?? t).join(" · ");
    ctx.fillText(`TITLES: ${titleNames}`, 36, y, 360);
    y += 24;
  }

  const curses = describeCurseSummary(item);
  if (curses.length > 0) {
    ctx.fillStyle = "#d99cff";
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`CURSES: ${curses.join(" · ")}`, 36, y, 360);
    y += 24;
  }

  if (item.sanctifiedCount > 0) {
    ctx.fillStyle = "#fff0a8";
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`SANCTIFIED: +${item.sanctifiedCount} Purified Rites`, 36, y);
  }

  // Right column: Lineage of Bearers
  ctx.fillStyle = "rgba(5, 10, 32, 0.72)";
  ctx.fillRect(420, 212, 324, 190);
  ctx.strokeStyle = "rgba(160, 198, 255, 0.35)";
  ctx.strokeRect(420, 212, 324, 190);

  ctx.fillStyle = "#f5d061";
  ctx.font = "700 14px Georgia, serif";
  ctx.fillText("LINEAGE OF BEARERS", 436, 236);

  const recentBearers = item.bearers.slice(-6);
  if (recentBearers.length === 0) {
    ctx.fillStyle = "#8ea6d1";
    ctx.font = "italic 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Unblooded — awaits its first Vane heir.", 436, 264);
  } else {
    let by = 262;
    for (const b of recentBearers) {
      ctx.fillStyle = "#e8f1ff";
      ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`Gen ${b.generation} · ${b.name} (${b.classId})`, 436, by, 294);
      ctx.fillStyle = "#9ab4de";
      ctx.font = "11px 'Segoe UI', system-ui, sans-serif";
      const fate = b.fellTo ? `Fell Fl.${b.deepestFloor} to ${b.fellTo}` : `Broke Curse on Fl.${b.deepestFloor}`;
      ctx.fillText(fate, 446, by + 14, 284);
      by += 26;
    }
  }

  return canvas;
}

export function downloadLegendCardPng(item: HeirloomItem, dynastyAge: number): void {
  const canvas = renderLegendCardCanvas(item, dynastyAge);
  const link = document.createElement("a");
  const slug = item.baseName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.download = `heirloom-legend-${slug}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
