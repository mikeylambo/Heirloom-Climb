/**
 * High-craft HD-2D Dark-Fantasy Pixel-Painted Art Forge.
 * Renders richly shaded, anatomically composed gothic characters (160x160) & bosses (224x224)
 * with metallic specular gradients, draped fabric folds, weapons, ordered Bayer dithering,
 * crisp dark-ink outlines, and auto-derived Tangent-Space Normal Maps so 3D candle lights
 * dynamically illuminate every armor plate, cloak fold, and rib!
 */

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

/**
 * Quantizes a richly painted high-res canvas down onto a crisp HD-2D pixel grid with
 * subtle ordered Bayer dithering and a clean dark-ink gothic contour outline.
 */
function pixelizeAndOutline(src: HTMLCanvasElement, gridW: number, gridH: number): HTMLCanvasElement {
  const [low, lctx] = createCanvas(gridW, gridH);
  lctx.imageSmoothingEnabled = true;
  lctx.imageSmoothingQuality = "high";
  lctx.drawImage(src, 0, 0, gridW, gridH);

  const img = lctx.getImageData(0, 0, gridW, gridH);
  const d = img.data;

  // Ordered Bayer 4x4 subtle quantization for authentic 32-bit HD-2D pixel clusters
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const i = (y * gridW + x) * 4;
      const a = d[i + 3]!;
      if (a < 88) {
        d[i + 3] = 0;
        continue;
      }
      d[i + 3] = 255;
      const b = (BAYER4[y & 3]![x & 3]! / 16 - 0.5) * 14;
      d[i] = Math.max(0, Math.min(255, Math.round((d[i]! + b) / 14) * 14));
      d[i + 1] = Math.max(0, Math.min(255, Math.round((d[i + 1]! + b) / 14) * 14));
      d[i + 2] = Math.max(0, Math.min(255, Math.round((d[i + 2]! + b) / 14) * 14));
    }
  }

  // Add crisp 1px dark-ink outline around opaque silhouette
  const out = lctx.createImageData(gridW, gridH);
  const o = out.data;
  const opaque = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < gridW && y < gridH && d[(y * gridW + x) * 4 + 3]! > 128;

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const i = (y * gridW + x) * 4;
      if (d[i + 3]! > 128) {
        o[i] = d[i]!;
        o[i + 1] = d[i + 1]!;
        o[i + 2] = d[i + 2]!;
        o[i + 3] = 255;
      } else if (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) {
        o[i] = 11;
        o[i + 1] = 8;
        o[i + 2] = 18;
        o[i + 3] = 255;
      }
    }
  }
  lctx.putImageData(out, 0, 0);
  return low;
}

/**
 * Generates a Tangent-Space Normal Map from any sprite/texture canvas using luminance + alpha bevels.
 * Allows Three.js flickering PointLights to wrap realistically around 2D pixel art!
 */
export function generateNormalMapCanvas(src: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const sctx = src.getContext("2d")!;
  const sdata = sctx.getImageData(0, 0, w, h).data;

  const [out, octx] = createCanvas(w, h);
  const oimg = octx.createImageData(w, h);
  const od = oimg.data;

  const sampleHeight = (x: number, y: number): number => {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    const idx = (cy * w + cx) * 4;
    const a = sdata[idx + 3]! / 255;
    if (a < 0.2) return 0;
    const lum = (sdata[idx]! * 0.299 + sdata[idx + 1]! * 0.587 + sdata[idx + 2]! * 0.114) / 255;
    return 0.35 + lum * 0.65;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const tl = sampleHeight(x - 1, y - 1);
      const t = sampleHeight(x, y - 1);
      const tr = sampleHeight(x + 1, y - 1);
      const l = sampleHeight(x - 1, y);
      const r = sampleHeight(x + 1, y);
      const bl = sampleHeight(x - 1, y + 1);
      const b = sampleHeight(x, y + 1);
      const br = sampleHeight(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      od[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      od[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      od[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      od[idx + 3] = 255;
    }
  }
  octx.putImageData(oimg, 0, 0);
  return out;
}

// ─── SHADING HELPERS ────────────────────────────────────────────────────────

function metalGrad(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, hi: string, mid: string, dark: string) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, hi);
  g.addColorStop(0.48, mid);
  g.addColorStop(1, dark);
  return g;
}

function drawCloak(ctx: CanvasRenderingContext2D, pts: [number, number][], hi: string, dark: string) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, pts[0]![0], pts[0]![1], pts[pts.length - 1]![0], 175, hi, dark, "#0c0916");
  ctx.fill();
  // Fabric fold highlights
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pts[0]![0] + 6, pts[0]![1] + 10);
  ctx.quadraticCurveTo(pts[0]![0] - 8, 120, pts[pts.length - 1]![0] + 10, 165);
  ctx.stroke();
}

function drawArmorBoots(ctx: CanvasRenderingContext2D, lx: number, rx: number, hi: string, mid: string, dark: string) {
  for (const bx of [lx, rx]) {
    ctx.fillStyle = metalGrad(ctx, bx - 10, 128, bx + 12, 180, hi, mid, dark);
    ctx.beginPath();
    ctx.moveTo(bx - 10, 130);
    ctx.lineTo(bx + 10, 130);
    ctx.lineTo(bx + 12, 174);
    ctx.lineTo(bx + 20, 182);
    ctx.lineTo(bx - 10, 182);
    ctx.closePath();
    ctx.fill();
    // Knee guard
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.ellipse(bx + 2, 146, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ─── HERO CLASSES (Painted at 192x192 -> quantized to crisp 96x96 HD-2D) ────

function paintOathknight(ctx: CanvasRenderingContext2D) {
  // Billowing royal-blue house cloak
  drawCloak(ctx, [[74, 68], [46, 102], [28, 168], [76, 162], [96, 118]], "#2d4c8a", "#131f42");
  drawArmorBoots(ctx, 74, 108, "#b2c8eb", "#607ca8", "#222c45");

  // Plate cuirass with gothic gold filigree
  ctx.fillStyle = metalGrad(ctx, 62, 66, 122, 136, "#c2d7f7", "#6782ad", "#253352");
  ctx.beginPath();
  ctx.moveTo(64, 68);
  ctx.lineTo(120, 68);
  ctx.lineTo(116, 132);
  ctx.lineTo(68, 132);
  ctx.closePath();
  ctx.fill();

  // Tabard + gold belt
  ctx.fillStyle = "#1f3a6e";
  ctx.fillRect(82, 122, 22, 34);
  ctx.fillStyle = "#f0c85a";
  ctx.fillRect(66, 122, 52, 8);
  ctx.fillRect(90, 74, 7, 48);

  // Sculpted shoulder pauldrons
  for (const [px, py] of [[66, 76], [116, 76]] as const) {
    ctx.fillStyle = metalGrad(ctx, px - 16, py - 14, px + 16, py + 16, "#dceaff", "#6d88b5", "#293859");
    ctx.beginPath();
    ctx.arc(px, py, 18, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(px + 14, py + 12);
    ctx.lineTo(px - 14, py + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f2c85b";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Plumed Greathelm
  ctx.fillStyle = metalGrad(ctx, 52, 16, 86, 52, "#75c6ff", "#2e74d1", "#153673");
  ctx.beginPath();
  ctx.moveTo(86, 30);
  ctx.quadraticCurveTo(54, 10, 38, 42);
  ctx.quadraticCurveTo(60, 48, 86, 44);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = metalGrad(ctx, 74, 30, 114, 70, "#e3f0ff", "#7b97c4", "#2b3b5c");
  ctx.beginPath();
  ctx.moveTo(76, 46);
  ctx.quadraticCurveTo(92, 22, 114, 42);
  ctx.lineTo(116, 66);
  ctx.lineTo(78, 68);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0e1424";
  ctx.fillRect(96, 48, 18, 6);
  ctx.fillStyle = "#f5d061";
  ctx.fillRect(90, 32, 6, 32);

  // Gleaming Broadsword raised behind shield
  ctx.save();
  ctx.translate(124, 96);
  ctx.rotate(0.24);
  ctx.fillStyle = metalGrad(ctx, -6, -74, 10, -74, "#ffffff", "#c8daf2", "#697e9e");
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.lineTo(9, -62);
  ctx.lineTo(7, 4);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-9, -62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f5d061";
  ctx.fillRect(-18, 0, 36, 8);
  ctx.restore();

  // Ornate Gothic Tower Shield with embossed House Vane Gold Cross
  ctx.fillStyle = metalGrad(ctx, 98, 76, 152, 160, "#4c7bc4", "#223f75", "#0e1c3d");
  ctx.beginPath();
  ctx.moveTo(104, 76);
  ctx.lineTo(148, 78);
  ctx.lineTo(146, 134);
  ctx.lineTo(126, 162);
  ctx.lineTo(104, 134);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f5d061";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#f5d061";
  ctx.fillRect(122, 86, 8, 62);
  ctx.fillRect(110, 104, 32, 8);
}

function paintReaver(ctx: CanvasRenderingContext2D) {
  drawCloak(ctx, [[72, 66], [34, 96], [20, 170], [72, 160], [98, 114]], "#961b30", "#420b15");
  drawArmorBoots(ctx, 70, 110, "#8f7a85", "#52414c", "#1f1821");

  // Dark Iron Chest & Crimson War Straps
  ctx.fillStyle = metalGrad(ctx, 62, 66, 124, 134, "#8a7582", "#4d3e49", "#1d161f");
  ctx.beginPath();
  ctx.moveTo(60, 68);
  ctx.lineTo(122, 68);
  ctx.lineTo(116, 134);
  ctx.lineTo(66, 134);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#b8253d";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(66, 76);
  ctx.lineTo(116, 124);
  ctx.moveTo(116, 76);
  ctx.lineTo(66, 124);
  ctx.stroke();

  // Spiked Iron Pauldrons
  for (const [px, dir] of [[60, -1], [122, 1]] as const) {
    ctx.fillStyle = metalGrad(ctx, px - 18, 60, px + 18, 94, "#9c8894", "#54444f", "#211924");
    ctx.beginPath();
    ctx.arc(px, 78, 20, Math.PI, Math.PI * 2);
    ctx.lineTo(px + 18, 92);
    ctx.lineTo(px - 18, 92);
    ctx.closePath();
    ctx.fill();
    // Spike
    ctx.fillStyle = "#e8dfd3";
    ctx.beginPath();
    ctx.moveTo(px + dir * 4, 62);
    ctx.lineTo(px + dir * 24, 42);
    ctx.lineTo(px + dir * 14, 70);
    ctx.closePath();
    ctx.fill();
  }

  // Horned Berserker Helm + Glowing Crimson Visor
  ctx.fillStyle = metalGrad(ctx, 76, 34, 112, 70, "#85717d", "#4a3b45", "#1c151f");
  ctx.beginPath();
  ctx.arc(94, 52, 19, 0, Math.PI * 2);
  ctx.fill();
  // Curved ivory horns
  ctx.fillStyle = "#efe6d5";
  ctx.beginPath();
  ctx.moveTo(78, 44);
  ctx.quadraticCurveTo(54, 24, 64, 10);
  ctx.quadraticCurveTo(70, 26, 84, 38);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(106, 44);
  ctx.quadraticCurveTo(132, 24, 122, 10);
  ctx.quadraticCurveTo(116, 26, 100, 38);
  ctx.closePath();
  ctx.fill();
  // Glowing red eyes
  ctx.fillStyle = "#140b12";
  ctx.fillRect(92, 48, 20, 7);
  ctx.fillStyle = "#ff3d54";
  ctx.fillRect(96, 50, 5, 4);
  ctx.fillRect(105, 50, 5, 4);

  // Massive Notched Greatcleaver
  ctx.save();
  ctx.translate(132, 112);
  ctx.rotate(0.28);
  ctx.fillStyle = metalGrad(ctx, -16, -98, 24, -98, "#edf4ff", "#8894a8", "#323845");
  ctx.beginPath();
  ctx.moveTo(-10, 6);
  ctx.lineTo(-14, -92);
  ctx.lineTo(14, -104);
  ctx.lineTo(24, -76);
  ctx.lineTo(16, -62); // battle notch
  ctx.lineTo(22, -52);
  ctx.lineTo(14, 6);
  ctx.closePath();
  ctx.fill();
  // Crimson blood edge
  ctx.fillStyle = "rgba(184, 24, 48, 0.72)";
  ctx.fillRect(4, -70, 14, 28);
  // Pommel & grip
  ctx.fillStyle = "#5c3921";
  ctx.fillRect(-5, 6, 10, 36);
  ctx.fillStyle = "#d9a94a";
  ctx.fillRect(-20, 2, 42, 9);
  ctx.restore();
}

function paintHexblade(ctx: CanvasRenderingContext2D) {
  // Flowing Layered Arcane Robes
  drawCloak(ctx, [[86, 46], [42, 102], [30, 180], [128, 180], [116, 104]], "#522b8c", "#1e103b");
  // Inner tunic & glowing rune stole
  ctx.fillStyle = "#180d2e";
  ctx.beginPath();
  ctx.moveTo(76, 68);
  ctx.lineTo(106, 68);
  ctx.lineTo(116, 178);
  ctx.lineTo(64, 178);
  ctx.closePath();
  ctx.fill();

  // Ornate gold-and-violet rune trim
  ctx.strokeStyle = "#d68cff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(42, 172);
  ctx.lineTo(122, 172);
  ctx.stroke();
  ctx.fillStyle = "#f2c85b";
  for (let y = 84; y <= 156; y += 18) {
    ctx.fillRect(86, y, 8, 8);
  }

  // Deep Pointed Occult Hood & Glowing Violet Eyes
  ctx.fillStyle = metalGrad(ctx, 54, 18, 118, 74, "#6f3eb8", "#34195e", "#140926");
  ctx.beginPath();
  ctx.moveTo(52, 48);
  ctx.quadraticCurveTo(72, 12, 108, 30);
  ctx.lineTo(118, 66);
  ctx.lineTo(66, 72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#090412";
  ctx.beginPath();
  ctx.ellipse(98, 52, 14, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ebadff";
  ctx.fillRect(94, 48, 5, 4);
  ctx.fillRect(103, 48, 5, 4);

  // Levitating Cursed Sigil Blade with Violet Energy Halo
  ctx.save();
  ctx.translate(144, 96);
  ctx.rotate(0.12);
  const aura = ctx.createRadialGradient(0, -24, 6, 0, -24, 48);
  aura.addColorStop(0, "rgba(216, 130, 255, 0.72)");
  aura.addColorStop(1, "rgba(130, 50, 220, 0)");
  ctx.fillStyle = aura;
  ctx.fillRect(-44, -84, 88, 116);

  ctx.fillStyle = metalGrad(ctx, -8, -76, 10, 18, "#f7dcff", "#9b4dff", "#36126b");
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.lineTo(10, -56);
  ctx.lineTo(7, 16);
  ctx.lineTo(-7, 16);
  ctx.lineTo(-10, -56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f5d061";
  ctx.fillRect(-18, 14, 36, 7);
  ctx.fillRect(-4, 21, 8, 18);
  ctx.restore();
}

function paintDuelist(ctx: CanvasRenderingContext2D) {
  // Tailored Emerald Gothic Longcoat & Coattails
  drawCloak(ctx, [[72, 74], [38, 120], [26, 168], [80, 152], [96, 110]], "#1c6b56", "#0d362b");
  drawArmorBoots(ctx, 72, 112, "#594032", "#3b281e", "#1c120d");

  ctx.fillStyle = metalGrad(ctx, 64, 68, 116, 132, "#2f997c", "#1a614e", "#0c2e25");
  ctx.beginPath();
  ctx.moveTo(66, 68);
  ctx.lineTo(114, 68);
  ctx.lineTo(110, 132);
  ctx.lineTo(68, 132);
  ctx.closePath();
  ctx.fill();
  // Gold double-breasted buttons & sash
  ctx.fillStyle = "#f2cf66";
  for (let y = 78; y <= 116; y += 12) {
    ctx.fillRect(82, y, 5, 5);
    ctx.fillRect(98, y, 5, 5);
  }
  ctx.fillStyle = "#8a2237";
  ctx.fillRect(68, 120, 44, 10);

  // Face + Aristocratic Feathered Tricorne Hat
  ctx.fillStyle = "#ebd0b5";
  ctx.beginPath();
  ctx.arc(92, 54, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#172121";
  ctx.fillRect(97, 52, 4, 4);

  // Sweeping emerald plume feather
  ctx.fillStyle = metalGrad(ctx, 32, 10, 82, 42, "#8cffcc", "#3dc98e", "#186b4a");
  ctx.beginPath();
  ctx.moveTo(76, 34);
  ctx.quadraticCurveTo(44, 4, 24, 30);
  ctx.quadraticCurveTo(50, 38, 78, 40);
  ctx.closePath();
  ctx.fill();

  // Tricorne Hat
  ctx.fillStyle = metalGrad(ctx, 56, 22, 126, 48, "#394d4b", "#1e2b2a", "#0d1414");
  ctx.beginPath();
  ctx.moveTo(54, 42);
  ctx.lineTo(92, 20);
  ctx.lineTo(130, 42);
  ctx.lineTo(112, 48);
  ctx.lineTo(70, 48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f5d061";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Ornate Extended Silver Rapier
  ctx.fillStyle = metalGrad(ctx, 110, 96, 186, 100, "#ffffff", "#d0e7ff", "#6a88a8");
  ctx.beginPath();
  ctx.moveTo(112, 95);
  ctx.lineTo(186, 98);
  ctx.lineTo(112, 103);
  ctx.closePath();
  ctx.fill();
  // Golden swept basket hilt
  ctx.strokeStyle = "#f5d061";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(108, 99, 13, -Math.PI * 0.6, Math.PI * 0.6);
  ctx.stroke();
}

function paintTemplar(ctx: CanvasRenderingContext2D) {
  // Radiant Iron-Gold Cathedral Halo
  ctx.strokeStyle = "#ffe27a";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(92, 48, 30, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  for (let a = -2.8; a <= -0.35; a += 0.4) {
    ctx.beginPath();
    ctx.moveTo(92 + Math.cos(a) * 30, 48 + Math.sin(a) * 30);
    ctx.lineTo(92 + Math.cos(a) * 40, 48 + Math.sin(a) * 40);
    ctx.stroke();
  }

  drawArmorBoots(ctx, 74, 108, "#f7f0dc", "#b8ae96", "#4f4738");

  // Ivory & Gold Enameled Tabard
  ctx.fillStyle = metalGrad(ctx, 64, 68, 120, 162, "#fffcf5", "#e8dfc5", "#94886d");
  ctx.beginPath();
  ctx.moveTo(64, 68);
  ctx.lineTo(120, 68);
  ctx.lineTo(124, 162);
  ctx.lineTo(60, 162);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e6b83c";
  ctx.fillRect(88, 76, 10, 74);
  ctx.fillRect(72, 96, 42, 10);

  // Gilded Pauldrons & Helm
  ctx.fillStyle = metalGrad(ctx, 76, 30, 110, 68, "#fff7df", "#d9c282", "#75602d");
  ctx.beginPath();
  ctx.arc(92, 50, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1f1910";
  ctx.fillRect(94, 48, 16, 5);

  // Towering Gilded Halberd
  ctx.fillStyle = "#6e4620";
  ctx.fillRect(130, 22, 8, 158);
  ctx.fillStyle = metalGrad(ctx, 136, 26, 174, 72, "#ffffff", "#ffe89e", "#b58524");
  ctx.beginPath();
  ctx.moveTo(138, 28);
  ctx.quadraticCurveTo(176, 42, 164, 76);
  ctx.lineTo(138, 66);
  ctx.closePath();
  ctx.fill();
  // Spear tip
  ctx.beginPath();
  ctx.moveTo(134, 6);
  ctx.lineTo(143, 28);
  ctx.lineTo(125, 28);
  ctx.closePath();
  ctx.fill();
}

// ─── ENEMIES (Facing LEFT, 192x192 -> 96x96 HD-2D) ──────────────────────────

function paintSkeleton(ctx: CanvasRenderingContext2D, drowned = false) {
  const boneHi = drowned ? "#b6e3de" : "#f5eedc";
  const boneMid = drowned ? "#649e9c" : "#b8ae97";
  const boneDark = drowned ? "#2a5257" : "#5e5648";
  const eye = drowned ? "#5ff7ff" : "#ff6145";

  // Tattered burial cloak
  drawCloak(ctx, [[106, 66], [136, 98], [150, 168], [104, 156], [88, 112]], drowned ? "#1c4a52" : "#3b2c40", "#140e1c");

  // Skeletal legs
  ctx.fillStyle = boneMid;
  ctx.fillRect(82, 128, 9, 52);
  ctx.fillRect(108, 128, 9, 52);

  // Ribcage & Spine
  ctx.fillStyle = boneDark;
  ctx.fillRect(94, 72, 10, 56);
  ctx.fillStyle = boneHi;
  for (let y = 78; y <= 110; y += 10) {
    ctx.beginPath();
    ctx.ellipse(98, y, 22, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shaded Skull
  ctx.fillStyle = metalGrad(ctx, 76, 30, 118, 70, boneHi, boneMid, boneDark);
  ctx.beginPath();
  ctx.arc(96, 50, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(84, 60, 22, 12);
  ctx.fillStyle = "#120c18";
  ctx.fillRect(82, 46, 9, 9);
  ctx.fillRect(96, 46, 9, 9);
  ctx.fillStyle = eye;
  ctx.fillRect(85, 49, 4, 4);
  ctx.fillRect(99, 49, 4, 4);

  // Curved Rusted Scimitar
  ctx.fillStyle = metalGrad(ctx, 26, 44, 72, 104, "#e6f0fa", drowned ? "#5da3a8" : "#968e82", "#3b352f");
  ctx.beginPath();
  ctx.moveTo(64, 102);
  ctx.quadraticCurveTo(22, 74, 34, 34);
  ctx.quadraticCurveTo(46, 72, 74, 96);
  ctx.closePath();
  ctx.fill();

  // Cracked Round Buckler
  ctx.fillStyle = metalGrad(ctx, 108, 86, 148, 134, drowned ? "#3c757a" : "#78573c", "#3b281a", "#170f0a");
  ctx.beginPath();
  ctx.ellipse(128, 110, 18, 26, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = boneMid;
  ctx.lineWidth = 4;
  ctx.stroke();
}

function paintBoneArcher(ctx: CanvasRenderingContext2D) {
  drawCloak(ctx, [[96, 42], [134, 74], [148, 174], [78, 172], [80, 92]], "#3a2e4f", "#141021");
  ctx.fillStyle = "#e8dfc9";
  ctx.beginPath();
  ctx.arc(94, 52, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff8547";
  ctx.fillRect(84, 50, 5, 4);
  ctx.fillRect(93, 50, 5, 4);

  // Curved Bone Longbow
  ctx.strokeStyle = "#f0e6ce";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(76, 94, 46, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  ctx.strokeStyle = "#9fb2c9";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(58, 52);
  ctx.lineTo(86, 94);
  ctx.lineTo(58, 136);
  ctx.stroke();
  // Glowing ember arrow
  ctx.fillStyle = "#ffba52";
  ctx.fillRect(18, 91, 68, 5);
  ctx.fillStyle = "#fff4bd";
  ctx.beginPath();
  ctx.moveTo(10, 93);
  ctx.lineTo(24, 85);
  ctx.lineTo(24, 101);
  ctx.closePath();
  ctx.fill();
}

function paintGhoul(ctx: CanvasRenderingContext2D, variant: "normal" | "plague" | "drowned") {
  const hi = variant === "plague" ? "#98d968" : variant === "drowned" ? "#6ec7c9" : "#a3b596";
  const mid = variant === "plague" ? "#4e7a35" : variant === "drowned" ? "#2e6b73" : "#5e6e54";
  const dark = "#1d241b";
  const glow = variant === "plague" ? "#ccff4d" : variant === "drowned" ? "#72fff7" : "#ff5263";

  // Hunched muscular body
  ctx.fillStyle = metalGrad(ctx, 64, 62, 140, 170, hi, mid, dark);
  ctx.beginPath();
  ctx.moveTo(64, 86);
  ctx.quadraticCurveTo(104, 48, 140, 86);
  ctx.lineTo(132, 178);
  ctx.lineTo(114, 178);
  ctx.lineTo(106, 134);
  ctx.lineTo(86, 178);
  ctx.lineTo(68, 178);
  ctx.closePath();
  ctx.fill();

  // Snarling thrust-forward head
  ctx.fillStyle = metalGrad(ctx, 42, 60, 82, 102, hi, mid, dark);
  ctx.beginPath();
  ctx.ellipse(62, 80, 22, 18, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = glow;
  ctx.fillRect(48, 74, 8, 5);
  ctx.fillStyle = "#290d16";
  ctx.fillRect(44, 86, 20, 7);

  // Razor claws lunging left
  ctx.fillStyle = hi;
  ctx.fillRect(26, 98, 42, 12);
  ctx.fillStyle = glow;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(28, 99 + i * 5);
    ctx.lineTo(10, 102 + i * 6);
    ctx.lineTo(28, 104 + i * 5);
    ctx.closePath();
    ctx.fill();
  }

  if (variant === "plague") {
    ctx.fillStyle = "#c8ff52";
    for (const [px, py, r] of [[96, 74, 7], [116, 88, 6], [88, 96, 5]] as const) {
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintWraith(ctx: CanvasRenderingContext2D, siren = false) {
  const hi = siren ? "#72fff7" : "#b88cff";
  const mid = siren ? "#1d6c80" : "#3a256e";
  const dark = siren ? "#0a2530" : "#140b29";

  // Ethereal floating shroud with tattered tendrils
  ctx.fillStyle = metalGrad(ctx, 56, 32, 146, 176, hi, mid, dark);
  ctx.beginPath();
  ctx.moveTo(96, 24);
  ctx.quadraticCurveTo(138, 44, 142, 134);
  ctx.lineTo(126, 172);
  ctx.lineTo(114, 146);
  ctx.lineTo(98, 178);
  ctx.lineTo(84, 148);
  ctx.lineTo(66, 172);
  ctx.quadraticCurveTo(60, 88, 96, 24);
  ctx.closePath();
  ctx.fill();

  // Hollow Face
  ctx.fillStyle = "#080412";
  ctx.beginPath();
  ctx.ellipse(90, 62, 18, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hi;
  ctx.fillRect(80, 56, 7, 5);
  ctx.fillRect(93, 56, 7, 5);

  if (siren) {
    ctx.strokeStyle = "#9efffa";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(94, 34, 24, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Spectral Scythe
    ctx.fillStyle = "#6c5b94";
    ctx.fillRect(46, 32, 8, 136);
    ctx.fillStyle = metalGrad(ctx, 10, 26, 62, 66, "#ffffff", "#c8a8ff", "#553494");
    ctx.beginPath();
    ctx.moveTo(52, 32);
    ctx.quadraticCurveTo(6, 30, 14, 78);
    ctx.quadraticCurveTo(28, 52, 54, 48);
    ctx.closePath();
    ctx.fill();
  }
}

function paintBoneKnight(ctx: CanvasRenderingContext2D, rival = false) {
  const hi = rival ? "#d9435a" : "#8990ad";
  const mid = rival ? "#7d1c2b" : "#44485c";
  const dark = rival ? "#330a12" : "#1a1c26";
  const trim = rival ? "#f5d061" : "#d94c5e";

  drawCloak(ctx, [[106, 62], [148, 86], [164, 178], [108, 168], [96, 108]], rival ? "#801626" : "#2d1f3d", "#110917");
  drawArmorBoots(ctx, 78, 114, hi, mid, dark);

  // Heavy Plate Cuirass
  ctx.fillStyle = metalGrad(ctx, 64, 60, 128, 134, hi, mid, dark);
  ctx.beginPath();
  ctx.moveTo(64, 62);
  ctx.lineTo(128, 62);
  ctx.lineTo(122, 134);
  ctx.lineTo(70, 134);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(92, 68, 9, 60);

  // Winged / Spiked Helm
  ctx.fillStyle = metalGrad(ctx, 74, 24, 118, 64, hi, mid, dark);
  ctx.beginPath();
  ctx.arc(96, 46, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(106, 32);
  ctx.quadraticCurveTo(140, 10, 148, 44);
  ctx.quadraticCurveTo(124, 46, 106, 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff4558";
  ctx.fillRect(80, 44, 14, 5);

  // Towering Dark Greatsword
  ctx.fillStyle = metalGrad(ctx, 26, 20, 48, 138, "#f0f7ff", "#98a4ba", "#373c4a");
  ctx.beginPath();
  ctx.moveTo(36, 14);
  ctx.lineTo(48, 38);
  ctx.lineTo(45, 132);
  ctx.lineTo(27, 132);
  ctx.lineTo(24, 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f5d061";
  ctx.fillRect(14, 128, 44, 9);
}

function paintBarnacleBrute(ctx: CanvasRenderingContext2D) {
  // Hulking wide sea-armored silhouette
  ctx.fillStyle = metalGrad(ctx, 36, 46, 162, 178, "#6fa8b0", "#2f5f69", "#10272e");
  ctx.beginPath();
  ctx.moveTo(46, 76);
  ctx.quadraticCurveTo(100, 32, 154, 76);
  ctx.lineTo(150, 178);
  ctx.lineTo(118, 178);
  ctx.lineTo(104, 144);
  ctx.lineTo(86, 178);
  ctx.lineTo(52, 178);
  ctx.closePath();
  ctx.fill();

  // Barnacle & shell plates
  ctx.fillStyle = "#b8e0d8";
  for (const [bx, by, r] of [[68, 66, 14], [128, 70, 16], [104, 92, 12], [132, 114, 10]] as const) {
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#6ef7f0";
  ctx.fillRect(66, 80, 10, 7);
  ctx.fillRect(84, 80, 10, 7);

  // Giant Corroded Ship Anchor Club
  ctx.fillStyle = "#5c6d75";
  ctx.fillRect(22, 46, 14, 116);
  ctx.fillStyle = "#9cb4bf";
  ctx.fillRect(10, 52, 38, 12);
  ctx.beginPath();
  ctx.arc(29, 144, 24, 0, Math.PI);
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#8aa2ad";
  ctx.stroke();
}

// ─── BOSSES (Painted at 256x256 -> quantized to crisp 128x128 HD-2D) ─────────

function paintOssuaryKing(ctx: CanvasRenderingContext2D) {
  // Royal tattered purple cloak & floating rib throne
  drawCloak(ctx, [[128, 68], [198, 98], [224, 238], [62, 234], [74, 108]], "#6b3085", "#200c2e");

  // Colossal Gilded Ribcage
  ctx.fillStyle = "#261630";
  ctx.fillRect(92, 104, 72, 104);
  ctx.fillStyle = metalGrad(ctx, 84, 106, 172, 188, "#fff8e6", "#d9ccb0", "#6e624d");
  for (let y = 114; y <= 186; y += 18) {
    ctx.beginPath();
    ctx.ellipse(128, y, 42, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crowned Monarch Skull
  ctx.fillStyle = metalGrad(ctx, 94, 48, 162, 104, "#fff9eb", "#dfd2b8", "#756852");
  ctx.beginPath();
  ctx.arc(128, 76, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(110, 92, 36, 16);
  ctx.fillStyle = "#120917";
  ctx.fillRect(108, 70, 14, 14);
  ctx.fillRect(132, 70, 14, 14);
  ctx.fillStyle = "#ff9d3b";
  ctx.fillRect(113, 75, 6, 6);
  ctx.fillRect(137, 75, 6, 6);

  // Jagged Antique Gold Crown
  ctx.fillStyle = metalGrad(ctx, 96, 16, 160, 56, "#fff0a6", "#e8b941", "#7a5713");
  ctx.beginPath();
  ctx.moveTo(96, 54);
  ctx.lineTo(92, 22);
  ctx.lineTo(112, 38);
  ctx.lineTo(128, 12);
  ctx.lineTo(144, 38);
  ctx.lineTo(164, 22);
  ctx.lineTo(160, 54);
  ctx.closePath();
  ctx.fill();

  // Giant Skull-Topped Scepter with Amber Core
  ctx.fillStyle = "#d4c8b0";
  ctx.fillRect(36, 46, 12, 194);
  const glow = ctx.createRadialGradient(42, 46, 6, 42, 46, 36);
  glow.addColorStop(0, "rgba(255, 178, 72, 0.95)");
  glow.addColorStop(1, "rgba(255, 110, 40, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(6, 10, 72, 72);
  ctx.fillStyle = "#f5d061";
  ctx.beginPath();
  ctx.arc(42, 46, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff683b";
  ctx.beginPath();
  ctx.arc(42, 46, 10, 0, Math.PI * 2);
  ctx.fill();
}

function paintDrownedAbbess(ctx: CanvasRenderingContext2D) {
  // Swirling cyan tide mist at base
  const mist = ctx.createRadialGradient(128, 222, 14, 128, 222, 78);
  mist.addColorStop(0, "rgba(110, 245, 240, 0.85)");
  mist.addColorStop(1, "rgba(18, 72, 92, 0)");
  ctx.fillStyle = mist;
  ctx.fillRect(46, 170, 164, 80);

  // Towering Waterlogged Cathedral Vestments
  ctx.fillStyle = metalGrad(ctx, 78, 56, 184, 230, "#4ea0b5", "#1c4d63", "#0a1e2b");
  ctx.beginPath();
  ctx.moveTo(128, 44);
  ctx.lineTo(176, 104);
  ctx.lineTo(188, 228);
  ctx.lineTo(74, 228);
  ctx.lineTo(86, 104);
  ctx.closePath();
  ctx.fill();

  // Glowing embroidered cyan stole
  ctx.fillStyle = "#87fff8";
  ctx.fillRect(118, 88, 20, 134);
  ctx.strokeStyle = "#f0c85a";
  ctx.lineWidth = 4;
  ctx.strokeRect(118, 88, 20, 134);

  // Tall Cathedral Mitre & Veiled Face
  ctx.fillStyle = metalGrad(ctx, 104, 10, 152, 62, "#8ee8f0", "#2f748f", "#143747");
  ctx.beginPath();
  ctx.moveTo(128, 10);
  ctx.lineTo(154, 58);
  ctx.lineTo(102, 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#08141f";
  ctx.beginPath();
  ctx.ellipse(128, 72, 20, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#a3fffa";
  ctx.fillRect(116, 68, 7, 5);
  ctx.fillRect(131, 68, 7, 5);

  // Swinging Brass Censer emitting cyan mist
  ctx.strokeStyle = "#f2c85b";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(86, 106);
  ctx.lineTo(44, 154);
  ctx.stroke();
  const cg = ctx.createRadialGradient(44, 166, 6, 44, 166, 38);
  cg.addColorStop(0, "rgba(128, 255, 250, 0.9)");
  cg.addColorStop(1, "rgba(60, 220, 220, 0)");
  ctx.fillStyle = cg;
  ctx.fillRect(6, 128, 76, 76);
  ctx.fillStyle = "#f0c85a";
  ctx.beginPath();
  ctx.arc(44, 166, 16, 0, Math.PI * 2);
  ctx.fill();
}

function paintHollowFather(ctx: CanvasRenderingContext2D) {
  // Shattered Golden Halo
  ctx.strokeStyle = "#f5d061";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 66, 54, Math.PI * 0.95, Math.PI * 1.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 66, 54, Math.PI * 1.56, Math.PI * 2.05);
  ctx.stroke();

  // Towering Obsidian Patriarch Robes
  ctx.fillStyle = metalGrad(ctx, 74, 72, 184, 240, "#4e3a73", "#1e1633", "#0b0714");
  ctx.beginPath();
  ctx.moveTo(92, 82);
  ctx.lineTo(164, 82);
  ctx.lineTo(192, 238);
  ctx.lineTo(66, 238);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#b585ff";
  ctx.fillRect(120, 96, 16, 134);

  // White Porcelain Faceless Mask
  ctx.fillStyle = metalGrad(ctx, 104, 40, 152, 92, "#ffffff", "#ded6cc", "#8c8278");
  ctx.beginPath();
  ctx.ellipse(128, 66, 22, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#120a1f";
  ctx.fillRect(112, 60, 32, 8);
  ctx.fillStyle = "#df9cff";
  ctx.fillRect(122, 62, 12, 4);

  // Enormous Arcane Greatscythe
  ctx.fillStyle = "#6e6285";
  ctx.fillRect(46, 26, 10, 214);
  ctx.fillStyle = metalGrad(ctx, 8, 20, 82, 82, "#ffffff", "#c8a3ff", "#4a2485");
  ctx.beginPath();
  ctx.moveTo(54, 26);
  ctx.quadraticCurveTo(4, 28, 12, 104);
  ctx.quadraticCurveTo(32, 64, 56, 52);
  ctx.closePath();
  ctx.fill();
}

function paintHeartOfCrypt(ctx: CanvasRenderingContext2D) {
  // Radiating crimson-violet eldritch aura
  const aura = ctx.createRadialGradient(128, 128, 16, 128, 128, 114);
  aura.addColorStop(0, "rgba(255, 64, 112, 0.72)");
  aura.addColorStop(0.6, "rgba(130, 20, 68, 0.25)");
  aura.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 256, 256);

  // Heavy Golden Vane Chains
  ctx.strokeStyle = "#f0c85a";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(22, 48);
  ctx.lineTo(234, 204);
  ctx.moveTo(234, 48);
  ctx.lineTo(22, 204);
  ctx.stroke();

  // Colossal Crystalline Crimson Heart
  ctx.fillStyle = metalGrad(ctx, 64, 44, 192, 224, "#ff5c7a", "#a81434", "#3b0514");
  ctx.beginPath();
  ctx.moveTo(128, 224);
  ctx.bezierCurveTo(32, 162, 46, 54, 104, 62);
  ctx.bezierCurveTo(118, 64, 128, 82, 128, 82);
  ctx.bezierCurveTo(128, 82, 138, 64, 152, 62);
  ctx.bezierCurveTo(210, 54, 224, 162, 128, 224);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f5d061";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Glowing Arcane Eye Core
  ctx.fillStyle = "#ffe680";
  ctx.beginPath();
  ctx.ellipse(128, 128, 34, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#170512";
  ctx.beginPath();
  ctx.ellipse(128, 128, 9, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(124, 120, 5, 5);

  // Crowned Reliquary Crest
  ctx.fillStyle = "#f5d061";
  ctx.beginPath();
  ctx.moveTo(96, 56);
  ctx.lineTo(128, 16);
  ctx.lineTo(160, 56);
  ctx.closePath();
  ctx.fill();
}

const PAINTERS: Record<string, { hiRes: number; grid: number; paint: (ctx: CanvasRenderingContext2D) => void }> = {
  "hero.oathknight": { hiRes: 192, grid: 96, paint: paintOathknight },
  "hero.reaver": { hiRes: 192, grid: 96, paint: paintReaver },
  "hero.hexblade": { hiRes: 192, grid: 96, paint: paintHexblade },
  "hero.duelist": { hiRes: 192, grid: 96, paint: paintDuelist },
  "hero.templar": { hiRes: 192, grid: 96, paint: paintTemplar },
  "enemy.skeleton": { hiRes: 192, grid: 96, paint: (c) => paintSkeleton(c, false) },
  "enemy.bone_archer": { hiRes: 192, grid: 96, paint: paintBoneArcher },
  "enemy.ghoul": { hiRes: 192, grid: 96, paint: (c) => paintGhoul(c, "normal") },
  "enemy.plague_ghoul": { hiRes: 192, grid: 96, paint: (c) => paintGhoul(c, "plague") },
  "enemy.wraith": { hiRes: 192, grid: 96, paint: (c) => paintWraith(c, false) },
  "enemy.bone_knight": { hiRes: 192, grid: 96, paint: (c) => paintBoneKnight(c, false) },
  "enemy.drowned_skeleton": { hiRes: 192, grid: 96, paint: (c) => paintSkeleton(c, true) },
  "enemy.siren": { hiRes: 192, grid: 96, paint: (c) => paintWraith(c, true) },
  "enemy.drowned_ghoul": { hiRes: 192, grid: 96, paint: (c) => paintGhoul(c, "drowned") },
  "enemy.barnacle_brute": { hiRes: 192, grid: 96, paint: paintBarnacleBrute },
  "enemy.morrow_rival": { hiRes: 192, grid: 96, paint: (c) => paintBoneKnight(c, true) },
  "boss.ossuary_king": { hiRes: 256, grid: 128, paint: paintOssuaryKing },
  "boss.drowned_abbess": { hiRes: 256, grid: 128, paint: paintDrownedAbbess },
  "boss.hollow_father": { hiRes: 256, grid: 128, paint: paintHollowFather },
  "boss.heart_of_crypt": { hiRes: 256, grid: 128, paint: paintHeartOfCrypt }
};

export function forgeCharacterCanvas(key: string): HTMLCanvasElement {
  const spec = PAINTERS[key] ?? PAINTERS["enemy.skeleton"]!;
  const [hi, ctx] = createCanvas(spec.hiRes, spec.hiRes);
  spec.paint(ctx);
  return pixelizeAndOutline(hi, spec.grid, spec.grid);
}

/** High-detail 256x256 gothic flagstone floor texture with bevels, cracks, and subtle moss/gold inlays. */
export function forgeFlagstoneCanvas(biome: "crypt" | "catacombs"): HTMLCanvasElement {
  const [c, ctx] = createCanvas(256, 256);
  const mortar = biome === "catacombs" ? "#06111a" : "#0e0c16";
  const palette =
    biome === "catacombs"
      ? ["#142c38", "#1a3847", "#112530", "#1f4152", "#16303d"]
      : ["#242030", "#2d283d", "#1e1b29", "#342e47", "#272336"];

  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const cols = 4;
  const tw = 64;
  const th = 64;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let col = -1; col <= cols; col++) {
      const x = col * tw + off;
      const y = r * th;
      const hash = Math.abs((r * 41 + col * 19 + 7) % palette.length);
      ctx.fillStyle = palette[hash]!;
      ctx.fillRect(x + 3, y + 3, tw - 6, th - 6);

      // Stone surface grain
      for (let g = 0; g < 18; g++) {
        const gx = x + 6 + ((g * 17 + r * 11) % (tw - 14));
        const gy = y + 6 + ((g * 23 + col * 13) % (th - 14));
        ctx.fillStyle = g % 2 === 0 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.16)";
        ctx.fillRect(gx, gy, 5, 3);
      }
      // Top-left bevel highlight + bottom-right shadow
      ctx.fillStyle = biome === "catacombs" ? "rgba(110, 240, 235, 0.14)" : "rgba(255, 224, 175, 0.1)";
      ctx.fillRect(x + 3, y + 3, tw - 6, 3);
      ctx.fillRect(x + 3, y + 3, 3, th - 6);
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(x + 3, y + th - 6, tw - 6, 3);
      ctx.fillRect(x + tw - 6, y + 3, 3, th - 6);
    }
  }
  return c;
}

/** High-detail 512x256 vaulted gothic cathedral apse backdrop with luminous rose stained-glass windows. */
export function forgeCathedralBackdropCanvas(biome: "crypt" | "catacombs"): HTMLCanvasElement {
  const [c, ctx] = createCanvas(512, 256);
  const isCat = biome === "catacombs";

  // Deep atmospheric vaulted gradient
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, isCat ? "#071521" : "#110c1f");
  bg.addColorStop(0.65, isCat ? "#0d2536" : "#1c162e");
  bg.addColorStop(1, isCat ? "#071724" : "#100c1c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Masonry stone blocks
  for (let y = 0; y < 256; y += 12) {
    const off = ((y / 12) % 2) * 18;
    for (let x = -18; x < 512; x += 36) {
      ctx.fillStyle = (x + y) % 24 === 0 ? (isCat ? "#122b3d" : "#241d36") : isCat ? "#17344a" : "#2c2440";
      ctx.fillRect(x + off + 1, y + 1, 34, 10);
    }
  }

  // Three soaring gothic lancet / rose windows
  const arches = [
    { cx: 102, w: 42, top: 44, main: false },
    { cx: 256, w: 66, top: 18, main: true },
    { cx: 410, w: 42, top: 44, main: false }
  ];

  for (const a of arches) {
    // Deep recessed stone lancet arch
    ctx.fillStyle = "#08060f";
    ctx.beginPath();
    ctx.moveTo(a.cx - a.w, 206);
    ctx.lineTo(a.cx - a.w, a.top + 48);
    ctx.quadraticCurveTo(a.cx - a.w, a.top + 8, a.cx, a.top);
    ctx.quadraticCurveTo(a.cx + a.w, a.top + 8, a.cx + a.w, a.top + 48);
    ctx.lineTo(a.cx + a.w, 206);
    ctx.closePath();
    ctx.fill();

    // Illuminated stained glass gradient
    const g = ctx.createRadialGradient(a.cx, a.top + 62, 6, a.cx, a.top + 62, a.w * 1.45);
    g.addColorStop(0, isCat ? "#a8fff8" : "#ffe6a6");
    g.addColorStop(0.32, isCat ? "#34b5c4" : "#8b5cf6");
    g.addColorStop(0.75, isCat ? "#14485c" : "#3a216b");
    g.addColorStop(1, "#0b0817");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(a.cx - a.w + 7, 198);
    ctx.lineTo(a.cx - a.w + 7, a.top + 50);
    ctx.quadraticCurveTo(a.cx - a.w + 7, a.top + 16, a.cx, a.top + 8);
    ctx.quadraticCurveTo(a.cx + a.w - 7, a.top + 16, a.cx + a.w - 7, a.top + 50);
    ctx.lineTo(a.cx + a.w - 7, 198);
    ctx.closePath();
    ctx.fill();

    // Ornate gothic rose tracery & mullions
    ctx.strokeStyle = "#100c1c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(a.cx, a.top + 56, a.main ? 26 : 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(a.cx, a.top + 8);
    ctx.lineTo(a.cx, 198);
    ctx.moveTo(a.cx - a.w + 6, a.top + 96);
    ctx.lineTo(a.cx + a.w - 6, a.top + 96);
    ctx.moveTo(a.cx - a.w + 6, a.top + 144);
    ctx.lineTo(a.cx + a.w - 6, a.top + 144);
    ctx.stroke();

    // Carved gold/stone outer molding
    ctx.strokeStyle = isCat ? "#3c7c8c" : "#6e5c8f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.cx - a.w, 206);
    ctx.lineTo(a.cx - a.w, a.top + 48);
    ctx.quadraticCurveTo(a.cx - a.w, a.top + 8, a.cx, a.top);
    ctx.quadraticCurveTo(a.cx + a.w, a.top + 8, a.cx + a.w, a.top + 48);
    ctx.lineTo(a.cx + a.w, 206);
    ctx.stroke();
  }

  // Lower carved gothic wainscoting & stone dado rail
  ctx.fillStyle = isCat ? "#0d2230" : "#181326";
  ctx.fillRect(0, 204, 512, 52);
  ctx.fillStyle = isCat ? "#2e6578" : "#4f416e";
  ctx.fillRect(0, 202, 512, 5);
  return c;
}

/** Worn crimson-and-gold House Vane cathedral runner carpet texture for the battle lane. */
export function forgeCarpetCanvas(biome: "crypt" | "catacombs"): HTMLCanvasElement {
  const [c, ctx] = createCanvas(256, 64);
  const base = biome === "catacombs" ? "#133545" : "#4d1424";
  const border = biome === "catacombs" ? "#56d4d0" : "#d4a644";
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 64);
  // Gold embroidered borders
  ctx.fillStyle = border;
  ctx.fillRect(0, 4, 256, 4);
  ctx.fillRect(0, 56, 256, 4);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  for (let x = 12; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 10, 22);
    ctx.lineTo(x + 20, 32);
    ctx.lineTo(x + 10, 42);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}
