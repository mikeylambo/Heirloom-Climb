/**
 * Hand-crafted procedural pixel-art sprite generator (48x48 characters, 64x64 bosses,
 * plus pixel-texel stone/arch textures for the HD-2D diorama).
 * Every unit has a distinct silhouette, weapon, posture, and palette (SLU Rule #9).
 */

export interface PixelSpriteSpec {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawOutlinedCharacter(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  const raw = document.createElement("canvas");
  raw.width = w;
  raw.height = h;
  const rctx = raw.getContext("2d")!;
  rctx.imageSmoothingEnabled = false;
  paint(rctx);

  // Add crisp 1px dark gothic outline around non-transparent pixels
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const octx = out.getContext("2d")!;
  octx.imageSmoothingEnabled = false;

  const img = rctx.getImageData(0, 0, w, h);
  const src = img.data;
  const dstImg = octx.createImageData(w, h);
  const dst = dstImg.data;

  const isOpaque = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3]! > 20;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3]! > 20) {
        dst[idx] = src[idx]!;
        dst[idx + 1] = src[idx + 1]!;
        dst[idx + 2] = src[idx + 2]!;
        dst[idx + 3] = src[idx + 3]!;
      } else if (
        isOpaque(x - 1, y) ||
        isOpaque(x + 1, y) ||
        isOpaque(x, y - 1) ||
        isOpaque(x, y + 1)
      ) {
        dst[idx] = 12;
        dst[idx + 1] = 10;
        dst[idx + 2] = 20;
        dst[idx + 3] = 245;
      }
    }
  }
  octx.putImageData(dstImg, 0, 0);
  return out;
}

// ─── HERO CLASSES (facing RIGHT) ────────────────────────────────────────────

function drawOathknight(c: CanvasRenderingContext2D) {
  // Flowing navy cloak
  px(c, 11, 20, 7, 19, "#1c2b4a");
  px(c, 9, 25, 4, 15, "#141f38");
  // Boots & greaves
  px(c, 16, 36, 5, 9, "#4d5c78");
  px(c, 23, 36, 5, 9, "#607394");
  px(c, 16, 42, 6, 3, "#2a3245");
  px(c, 23, 42, 6, 3, "#2a3245");
  // Plate torso & gold trim
  px(c, 15, 20, 14, 16, "#586d91");
  px(c, 17, 22, 10, 11, "#7b93ba");
  px(c, 20, 22, 3, 12, "#d8b454");
  px(c, 16, 33, 13, 3, "#c49b3d");
  // Greathelm + tall plume
  px(c, 17, 9, 10, 11, "#829bc4");
  px(c, 19, 11, 7, 7, "#a6bfe6");
  px(c, 23, 14, 4, 2, "#121722"); // visor slit
  px(c, 15, 5, 6, 5, "#4fa3ff");
  px(c, 12, 6, 5, 4, "#2c73c7");
  // Broadsword held ready
  px(c, 28, 12, 3, 16, "#dce6f5");
  px(c, 29, 10, 2, 3, "#ffffff");
  px(c, 26, 27, 7, 2, "#e0b956");
  // Tall Gothic Tower Shield with gold crest
  px(c, 24, 20, 11, 18, "#294673");
  px(c, 25, 21, 9, 16, "#3a629c");
  px(c, 28, 23, 3, 11, "#f0c862");
  px(c, 26, 26, 7, 3, "#f0c862");
}

function drawReaver(c: CanvasRenderingContext2D) {
  // Tattered crimson mantle
  px(c, 10, 19, 8, 21, "#5c1824");
  px(c, 8, 27, 5, 13, "#3d0f18");
  // Heavy boots
  px(c, 15, 36, 5, 9, "#3a2d33");
  px(c, 24, 36, 5, 9, "#4f3c44");
  // Iron chest + crimson straps
  px(c, 15, 20, 15, 16, "#473b44");
  px(c, 17, 21, 11, 13, "#695561");
  px(c, 17, 23, 11, 3, "#a82438");
  px(c, 19, 28, 7, 5, "#871b2d");
  // Horned pauldrons & helm
  px(c, 12, 18, 6, 6, "#78626e");
  px(c, 26, 18, 6, 6, "#78626e");
  px(c, 17, 10, 10, 10, "#5e4c57");
  px(c, 14, 7, 4, 5, "#d9cfc1"); // left horn
  px(c, 26, 7, 4, 5, "#d9cfc1"); // right horn
  px(c, 22, 14, 4, 2, "#ff4d5a"); // glowing eyes
  // Massive notched greatcleaver over shoulder/forward
  px(c, 29, 8, 7, 22, "#9aa3b2");
  px(c, 34, 9, 3, 19, "#dce4f0");
  px(c, 33, 15, 2, 3, "#14111c"); // battle notch
  px(c, 30, 18, 4, 5, "#b52639"); // bloodstain
  px(c, 27, 28, 7, 3, "#6b472b");
  px(c, 28, 31, 3, 7, "#4d311c");
}

function drawHexblade(c: CanvasRenderingContext2D) {
  // Deep violet ritual robe
  px(c, 13, 21, 16, 23, "#2b1947");
  px(c, 15, 22, 12, 21, "#41266b");
  px(c, 18, 24, 5, 18, "#201236");
  // Glowing violet rune hem
  px(c, 14, 41, 14, 2, "#c678ff");
  px(c, 18, 28, 4, 2, "#d89cff");
  px(c, 18, 33, 4, 2, "#d89cff");
  // Deep pointed hood + glowing sigil eyes
  px(c, 15, 8, 12, 13, "#361e59");
  px(c, 13, 11, 5, 10, "#24133d");
  px(c, 19, 13, 7, 7, "#12091f");
  px(c, 21, 15, 2, 2, "#e29eff");
  px(c, 24, 15, 2, 2, "#e29eff");
  // Levitating cursed sigil blade
  px(c, 31, 10, 4, 22, "#7e3fd1");
  px(c, 32, 8, 2, 24, "#e6b8ff");
  px(c, 29, 29, 8, 2, "#d4af37");
  // Floating purple orbit motes
  px(c, 29, 14, 2, 2, "#f0c2ff");
  px(c, 36, 21, 2, 2, "#c678ff");
}

function drawDuelist(c: CanvasRenderingContext2D) {
  // Agile boots & stance
  px(c, 14, 36, 4, 9, "#2d221c");
  px(c, 24, 36, 5, 9, "#3d2e25");
  // Emerald coat with gold buttons
  px(c, 14, 20, 14, 16, "#1a5c4b");
  px(c, 16, 21, 10, 13, "#27826b");
  px(c, 11, 26, 6, 11, "#134538"); // coat tail
  px(c, 20, 22, 2, 10, "#f2cf66");
  px(c, 15, 31, 12, 2, "#593b23");
  // Head + feathered tricorne hat
  px(c, 18, 12, 8, 8, "#e6c3a5");
  px(c, 23, 15, 2, 2, "#192623");
  px(c, 13, 9, 17, 4, "#1e2e2c");
  px(c, 16, 6, 10, 4, "#28403d");
  px(c, 12, 4, 6, 4, "#5de6a5"); // plume feather
  // Long silver rapier extended forward
  px(c, 26, 23, 17, 2, "#e8f5ff");
  px(c, 41, 23, 3, 1, "#ffffff");
  px(c, 24, 21, 4, 6, "#f0c85a"); // ornate basket hilt
}

function drawTemplar(c: CanvasRenderingContext2D) {
  // Radiant golden halo behind helm
  px(c, 14, 4, 14, 2, "#ffe680");
  px(c, 12, 6, 2, 8, "#f2c144");
  px(c, 28, 6, 2, 8, "#f2c144");
  // Ivory & gold tabard over plate
  px(c, 15, 36, 5, 9, "#9e988c");
  px(c, 23, 36, 5, 9, "#b8b1a2");
  px(c, 14, 20, 15, 19, "#ebe4d1");
  px(c, 16, 21, 11, 16, "#fffaf0");
  px(c, 20, 22, 3, 14, "#e0b338"); // gold cross vertical
  px(c, 17, 26, 9, 3, "#e0b338"); // gold cross horizontal
  // Gold-rimmed helm
  px(c, 17, 9, 9, 11, "#d9cfa8");
  px(c, 19, 10, 6, 8, "#f7f0dc");
  px(c, 22, 13, 4, 2, "#2a2417");
  // Tall gilded halberd
  px(c, 31, 6, 2, 38, "#7d5428");
  px(c, 33, 8, 7, 10, "#fff0a8");
  px(c, 36, 10, 5, 6, "#ffffff");
  px(c, 30, 5, 4, 5, "#f5cc4c");
}

// ─── ENEMIES (facing LEFT) ──────────────────────────────────────────────────

function drawSkeleton(c: CanvasRenderingContext2D, drowned = false) {
  const bone = drowned ? "#8eb8b5" : "#e3dcc8";
  const shade = drowned ? "#4b7578" : "#9c9482";
  const accent = drowned ? "#3cd9d9" : "#c74444";
  // Legs
  px(c, 19, 35, 3, 10, shade);
  px(c, 26, 35, 3, 10, bone);
  // Ribcage & spine
  px(c, 21, 21, 6, 13, shade);
  px(c, 19, 22, 10, 2, bone);
  px(c, 19, 26, 10, 2, bone);
  px(c, 20, 30, 8, 2, bone);
  // Skull
  px(c, 18, 10, 11, 10, bone);
  px(c, 19, 18, 8, 3, shade);
  px(c, 19, 13, 3, 3, "#14101c");
  px(c, 24, 13, 3, 3, "#14101c");
  px(c, 20, 14, 1, 1, accent);
  px(c, 25, 14, 1, 1, accent);
  // Rusted scimitar & buckler
  px(c, 9, 15, 4, 14, drowned ? "#5b9e9c" : "#9ea8b8");
  px(c, 8, 13, 4, 4, "#d8e2eb");
  px(c, 11, 27, 7, 2, "#876942");
  px(c, 28, 23, 7, 10, drowned ? "#2e5459" : "#614835");
}

function drawBoneArcher(c: CanvasRenderingContext2D) {
  // Tattered dark hood & cloak
  px(c, 21, 10, 12, 24, "#292338");
  px(c, 19, 12, 10, 10, "#ded7c5");
  px(c, 20, 15, 2, 2, "#ff785a");
  px(c, 24, 15, 2, 2, "#ff785a");
  px(c, 21, 34, 3, 11, "#a8a08e");
  px(c, 27, 34, 3, 11, "#ded7c5");
  // Curved bone longbow held left
  px(c, 11, 11, 3, 24, "#d9ccb0");
  px(c, 13, 9, 4, 3, "#f0e6ce");
  px(c, 13, 34, 4, 3, "#f0e6ce");
  px(c, 15, 11, 1, 24, "#94a6b8"); // bowstring
  px(c, 7, 22, 13, 2, "#ffd078"); // nocked arrow
}

function drawGhoul(c: CanvasRenderingContext2D, plague = false, drowned = false) {
  const skin = plague ? "#6ca358" : drowned ? "#4c8a8f" : "#7e8f75";
  const dark = plague ? "#365c2b" : drowned ? "#264d54" : "#4a5745";
  const glow = plague ? "#a8ff4a" : drowned ? "#64f0e8" : "#d95b5b";
  // Hunched legs
  px(c, 18, 34, 5, 11, dark);
  px(c, 27, 34, 5, 11, skin);
  // Hunched back & torso
  px(c, 17, 18, 16, 17, skin);
  px(c, 24, 16, 10, 11, dark);
  // Head thrust forward
  px(c, 12, 14, 11, 9, skin);
  px(c, 13, 17, 3, 2, glow);
  px(c, 13, 20, 6, 2, "#24161f");
  // Long reaching claws
  px(c, 6, 23, 11, 4, skin);
  px(c, 4, 24, 4, 2, glow);
  px(c, 5, 27, 4, 2, glow);
  if (plague) {
    px(c, 21, 19, 3, 3, "#c4ff5e");
    px(c, 26, 24, 3, 3, "#a8ff4a");
    px(c, 15, 11, 2, 2, "#a8ff4a");
  }
}

function drawWraith(c: CanvasRenderingContext2D, siren = false) {
  const cloak = siren ? "#1d5c6e" : "#2f2254";
  const rim = siren ? "#6ef5ed" : "#9d7aff";
  // Floating wispy tail
  px(c, 17, 14, 15, 22, cloak);
  px(c, 15, 22, 18, 14, cloak);
  px(c, 16, 36, 4, 6, rim);
  px(c, 22, 37, 5, 7, cloak);
  px(c, 29, 35, 4, 5, rim);
  // Glowing core & face
  px(c, 18, 11, 11, 10, "#120c21");
  px(c, 19, 14, 3, 3, rim);
  px(c, 24, 14, 3, 3, rim);
  if (siren) {
    // Glowing halo & flowing sea-hair
    px(c, 16, 6, 14, 2, "#8cfffa");
    px(c, 28, 12, 7, 16, "#2c8294");
    px(c, 10, 21, 8, 3, "#8cfffa");
  } else {
    // Spectral scythe
    px(c, 12, 8, 2, 31, "#6b5a94");
    px(c, 5, 8, 10, 4, "#d4c2ff");
    px(c, 4, 11, 4, 4, "#9d7aff");
  }
}

function drawBoneKnight(c: CanvasRenderingContext2D, rival = false) {
  const armor = rival ? "#6e1c28" : "#3a3d4d";
  const hi = rival ? "#a82d3f" : "#646982";
  const trim = rival ? "#f0c85a" : "#c74857";
  // Towering legs
  px(c, 17, 34, 6, 11, armor);
  px(c, 26, 34, 6, 11, hi);
  // Broad plated torso & cape
  px(c, 28, 18, 8, 22, rival ? "#4a0f18" : "#231d30");
  px(c, 15, 17, 17, 18, armor);
  px(c, 17, 19, 12, 13, hi);
  px(c, 21, 20, 4, 12, trim);
  // Winged / plumed helm
  px(c, 18, 7, 11, 11, hi);
  px(c, 19, 11, 5, 2, "#ff4f5e");
  px(c, 23, 3, 8, 5, trim);
  // Heavy greatsword pointed left
  px(c, 7, 9, 4, 24, "#cfd9e8");
  px(c, 8, 7, 2, 4, "#ffffff");
  px(c, 5, 31, 9, 3, "#d8b454");
}

function drawBarnacleBrute(c: CanvasRenderingContext2D) {
  // Huge hulking wide silhouette
  px(c, 13, 35, 8, 10, "#244047");
  px(c, 27, 35, 8, 10, "#2e535c");
  px(c, 10, 14, 28, 22, "#2f5761");
  px(c, 13, 16, 22, 18, "#447885");
  // Shell & barnacle armor plates
  px(c, 11, 12, 12, 6, "#87b5b0");
  px(c, 25, 13, 11, 7, "#6c9c98");
  px(c, 16, 20, 5, 4, "#b8dbd5");
  px(c, 26, 23, 5, 4, "#b8dbd5");
  // Glowing deep-sea eyes
  px(c, 14, 18, 3, 3, "#6ef5ed");
  px(c, 19, 18, 3, 3, "#6ef5ed");
  // Giant corroded anchor club
  px(c, 4, 12, 5, 26, "#4d5961");
  px(c, 2, 12, 10, 5, "#82949e");
  px(c, 2, 33, 9, 4, "#82949e");
}

// ─── BOSSES (64x64, imposing silhouettes facing LEFT) ─────────────────────────

function drawOssuaryKing(c: CanvasRenderingContext2D) {
  // Royal bone cloak & floating rib throne
  px(c, 22, 20, 28, 36, "#2c1c36");
  px(c, 18, 26, 26, 26, "#47294f");
  // Giant ribcage
  px(c, 22, 26, 18, 20, "#a89d8a");
  px(c, 20, 28, 22, 3, "#ede5d2");
  px(c, 20, 34, 22, 3, "#ede5d2");
  px(c, 22, 40, 18, 3, "#ede5d2");
  // Crowned monarch skull
  px(c, 22, 11, 16, 14, "#f2ebd9");
  px(c, 24, 16, 4, 4, "#120c18");
  px(c, 31, 16, 4, 4, "#120c18");
  px(c, 25, 17, 2, 2, "#ff9d3b");
  px(c, 32, 17, 2, 2, "#ff9d3b");
  // Jagged Gold Crown
  px(c, 21, 5, 18, 6, "#e8be4a");
  px(c, 21, 2, 3, 4, "#ffe285");
  px(c, 28, 1, 4, 5, "#ffe285");
  px(c, 36, 2, 3, 4, "#ffe285");
  // Giant Bone Greatscepter
  px(c, 9, 12, 4, 44, "#d4c8b0");
  px(c, 5, 9, 12, 8, "#f0c85a");
  px(c, 8, 11, 6, 4, "#ff6b4a");
}

function drawDrownedAbbess(c: CanvasRenderingContext2D) {
  // Swirling cyan tide base
  px(c, 14, 50, 36, 9, "#18596b");
  px(c, 18, 48, 28, 5, "#5cebe6");
  // Tall cathedral habit & veil
  px(c, 20, 14, 24, 38, "#163547");
  px(c, 23, 18, 18, 32, "#24546e");
  px(c, 29, 20, 6, 28, "#82f2eb");
  // Mitre crown & glowing veil eyes
  px(c, 24, 4, 14, 12, "#2b6985");
  px(c, 28, 2, 6, 6, "#d9b85c");
  px(c, 25, 15, 12, 8, "#0c1b26");
  px(c, 27, 17, 3, 2, "#9efffa");
  px(c, 33, 17, 3, 2, "#9efffa");
  // Hanging glowing censer
  px(c, 11, 20, 2, 20, "#d4b254");
  px(c, 7, 38, 10, 10, "#e6c360");
  px(c, 9, 40, 6, 6, "#6ef5ed");
}

function drawHollowFather(c: CanvasRenderingContext2D) {
  // Shattered golden halo
  px(c, 16, 4, 28, 3, "#e6be53");
  px(c, 14, 7, 3, 14, "#c99a32");
  px(c, 43, 7, 3, 14, "#c99a32");
  px(c, 28, 3, 5, 5, "#120f1c"); // shatter gap
  // Towering obsidian robes
  px(c, 18, 18, 26, 41, "#181426");
  px(c, 22, 20, 18, 36, "#2c2242");
  px(c, 28, 22, 6, 32, "#9d7aff");
  // Faceless void mask
  px(c, 24, 10, 14, 12, "#ded8cf");
  px(c, 26, 13, 10, 6, "#120c1c");
  px(c, 29, 15, 4, 2, "#d89cff");
  // Massive Greatscythe
  px(c, 11, 8, 3, 50, "#665c78");
  px(c, 2, 8, 14, 6, "#e8e0ff");
  px(c, 2, 13, 5, 9, "#9d7aff");
}

function drawHeartOfCrypt(c: CanvasRenderingContext2D) {
  // Golden Vane chains radiating out
  px(c, 6, 14, 52, 3, "#d4a942");
  px(c, 8, 46, 48, 3, "#d4a942");
  px(c, 14, 8, 3, 48, "#b0842c");
  px(c, 47, 8, 3, 48, "#b0842c");
  // Colossal pulsing crimson-violet reliquary heart
  px(c, 15, 16, 34, 26, "#6e1129");
  px(c, 19, 12, 26, 36, "#9e1938");
  px(c, 23, 44, 18, 10, "#6e1129");
  px(c, 27, 52, 10, 6, "#4d0b1c");
  // Glowing veins & eldritch eye core
  px(c, 23, 18, 18, 20, "#d92b4e");
  px(c, 26, 22, 12, 12, "#ff6b81");
  px(c, 29, 25, 6, 6, "#fff0a8");
  px(c, 31, 26, 2, 4, "#1a0814");
  // Crowned reliquary crest on top
  px(c, 22, 6, 20, 6, "#f2c85b");
  px(c, 29, 2, 6, 6, "#ffe89e");
}

const SPRITE_SPECS: Record<string, PixelSpriteSpec> = {
  "hero.oathknight": { width: 48, height: 48, draw: drawOathknight },
  "hero.reaver": { width: 48, height: 48, draw: drawReaver },
  "hero.hexblade": { width: 48, height: 48, draw: drawHexblade },
  "hero.duelist": { width: 48, height: 48, draw: drawDuelist },
  "hero.templar": { width: 48, height: 48, draw: drawTemplar },
  "enemy.skeleton": { width: 48, height: 48, draw: (c) => drawSkeleton(c, false) },
  "enemy.bone_archer": { width: 48, height: 48, draw: drawBoneArcher },
  "enemy.ghoul": { width: 48, height: 48, draw: (c) => drawGhoul(c, false, false) },
  "enemy.plague_ghoul": { width: 48, height: 48, draw: (c) => drawGhoul(c, true, false) },
  "enemy.wraith": { width: 48, height: 48, draw: (c) => drawWraith(c, false) },
  "enemy.bone_knight": { width: 48, height: 48, draw: (c) => drawBoneKnight(c, false) },
  "enemy.drowned_skeleton": { width: 48, height: 48, draw: (c) => drawSkeleton(c, true) },
  "enemy.siren": { width: 48, height: 48, draw: (c) => drawWraith(c, true) },
  "enemy.drowned_ghoul": { width: 48, height: 48, draw: (c) => drawGhoul(c, false, true) },
  "enemy.barnacle_brute": { width: 48, height: 48, draw: drawBarnacleBrute },
  "enemy.morrow_rival": { width: 48, height: 48, draw: (c) => drawBoneKnight(c, true) },
  "boss.ossuary_king": { width: 64, height: 64, draw: drawOssuaryKing },
  "boss.drowned_abbess": { width: 64, height: 64, draw: drawDrownedAbbess },
  "boss.hollow_father": { width: 64, height: 64, draw: drawHollowFather },
  "boss.heart_of_crypt": { width: 64, height: 64, draw: drawHeartOfCrypt }
};

export function createProceduralSpriteCanvas(key: string): HTMLCanvasElement {
  const spec = SPRITE_SPECS[key] ?? SPRITE_SPECS["enemy.skeleton"]!;
  return drawOutlinedCharacter(spec.width, spec.height, (ctx) => spec.draw(ctx, spec.width, spec.height));
}

/** Crisp pixel-art gothic flagstone floor texture (128x128 repeating). */
export function createFlagstoneCanvas(biome: "crypt" | "catacombs"): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  const mortar = biome === "catacombs" ? "#0b1821" : "#12101a";
  const stones =
    biome === "catacombs"
      ? ["#18303d", "#1e3a47", "#142733", "#234352"]
      : ["#262233", "#2e293d", "#201c2b", "#352f45"];

  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, 128, 128);

  const rows = 4;
  const cols = 4;
  const tw = 32;
  const th = 32;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 16;
    for (let c = -1; c <= cols; c++) {
      const x = c * tw + offset;
      const y = r * th;
      const hash = ((r * 31 + (c + 3) * 17) & 3);
      ctx.fillStyle = stones[hash]!;
      ctx.fillRect(x + 2, y + 2, tw - 4, th - 4);
      // Top bevel highlight
      ctx.fillStyle = biome === "catacombs" ? "rgba(110,235,230,0.12)" : "rgba(255,220,165,0.08)";
      ctx.fillRect(x + 2, y + 2, tw - 4, 2);
      // Small pixel cracks
      ctx.fillStyle = mortar;
      if ((r + c) % 2 === 0) {
        ctx.fillRect(x + 10, y + 12, 6, 2);
        ctx.fillRect(x + 14, y + 14, 2, 5);
      }
    }
  }
  return canvas;
}

/** Crisp pixel-art gothic cathedral / crypt far wall with stained-glass rose window. */
export function createCryptBackdropCanvas(biome: "crypt" | "catacombs"): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  // Deep masonry wall
  ctx.fillStyle = biome === "catacombs" ? "#0d1b26" : "#151221";
  ctx.fillRect(0, 0, 256, 128);

  // Brick bands
  const brickA = biome === "catacombs" ? "#152b3b" : "#211c30";
  const brickB = biome === "catacombs" ? "#1b364a" : "#29233b";
  for (let y = 0; y < 128; y += 8) {
    const off = ((y / 8) % 2) * 12;
    for (let x = -12; x < 256; x += 24) {
      ctx.fillStyle = (x + y) % 16 === 0 ? brickA : brickB;
      ctx.fillRect(x + off + 1, y + 1, 22, 6);
    }
  }

  // Three pointed gothic alcoves with moonlight / stained glass
  const arches = [48, 128, 208];
  for (let i = 0; i < arches.length; i++) {
    const cx = arches[i]!;
    const isCenter = i === 1;
    const rw = isCenter ? 28 : 18;
    const topY = isCenter ? 16 : 28;
    // Arch frame
    ctx.fillStyle = biome === "catacombs" ? "#09131c" : "#0d0a14";
    ctx.fillRect(cx - rw, topY + 12, rw * 2, 92 - topY);
    for (let dy = 0; dy < 14; dy++) {
      const span = Math.round((rw * (dy + 2)) / 14);
      ctx.fillRect(cx - span, topY + dy, span * 2, 2);
    }
    // Glowing stained glass panes
    const glassA = biome === "catacombs" ? "#267a8a" : "#493185";
    const glassB = biome === "catacombs" ? "#6ef5ed" : "#b88cff";
    const glassGold = biome === "catacombs" ? "#9efcf8" : "#f0c862";
    ctx.fillStyle = glassA;
    ctx.fillRect(cx - rw + 4, topY + 16, (rw - 4) * 2, 62 - topY);
    // Rose window motif
    ctx.fillStyle = glassB;
    ctx.fillRect(cx - 8, topY + 24, 16, 16);
    ctx.fillStyle = glassGold;
    ctx.fillRect(cx - 4, topY + 28, 8, 8);
    // Stone mullion bars
    ctx.fillStyle = "#100d1a";
    ctx.fillRect(cx - 1, topY + 12, 2, 74 - topY);
    ctx.fillRect(cx - rw + 2, topY + 32, (rw - 2) * 2, 2);
    ctx.fillRect(cx - rw + 2, topY + 52, (rw - 2) * 2, 2);
  }

  // Lower stone wainscoting
  ctx.fillStyle = biome === "catacombs" ? "#11222e" : "#1c1829";
  ctx.fillRect(0, 96, 256, 32);
  ctx.fillStyle = biome === "catacombs" ? "#2a5469" : "#3a324f";
  ctx.fillRect(0, 96, 256, 3);

  return canvas;
}
