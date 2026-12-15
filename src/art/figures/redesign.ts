/**
 * Character redesign, first three figures. Same rig and part ids as `roster.ts`, so both stages and every clip
 * work unchanged; only the geometry is new. Proportions are heroic and chunky (about 4.5 heads), with real hands,
 * boots and faces, and each figure is built around its own silhouette instead of a shared body.
 */
import type { Figure, Pane, Part, PartId, Role } from "./rig";

type Pt = [number, number];
const P = (r: Role, ...p: number[]): Pane => ({ r, p });
const flat = (pts: Pt[]): number[] => pts.flatMap(([x, y]) => [x, y]);
const Q = (r: Role, ...pts: Pt[]): Pane => ({ r, p: flat(pts) });

/** A limb with a muscle bulge, split lengthwise into a lit (front) and a shaded (back) facet. */
function limb(a: Pt, b: Pt, wa: number, wm: number, wb: number, lit: Role, shade: Role, bulgeAt = 0.38): Pane[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = dy / len;
  const ny = -dx / len;
  const m: Pt = [a[0] + dx * bulgeAt, a[1] + dy * bulgeAt];
  const side = (p: Pt, w: number, s: number): Pt => [p[0] + nx * w * s, p[1] + ny * w * s];
  return [
    Q(lit, side(a, wa, 1), side(m, wm, 1), side(b, wb, 1), b, m, a),
    Q(shade, a, m, b, side(b, wb, -1), side(m, wm, -1), side(a, wa, -1))
  ];
}

/** A chunky octagonal blob: fists, knobs, joints. */
function blob(c: Pt, rx: number, ry: number, role: Role, tilt = 0): Pane {
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2 + Math.PI / 8 + tilt;
    pts.push([c[0] + Math.cos(t) * rx, c[1] + Math.sin(t) * ry]);
  }
  return Q(role, ...pts);
}

function shiftPanes(panes: Pane[], dx: number, dy: number): Pane[] {
  return panes.map((pane) => ({ r: pane.r, p: pane.p.map((v, i) => v + (i % 2 === 0 ? dx : dy)) }));
}

interface Joints {
  hip: Pt; neck: Pt;
  shF: Pt; elF: Pt; haF: Pt;
  shB: Pt; elB: Pt; haB: Pt;
  hpF: Pt; knF: Pt; anF: Pt;
  hpB: Pt; knB: Pt; anB: Pt;
}

interface Build {
  j: Joints;
  cape?: Pane[];
  armBU: Pane[]; armBF: Pane[];
  legBT?: Pane[]; legBS?: Pane[];
  pelvis: Pane[]; torso: Pane[]; head: Pane[];
  legFT?: Pane[]; legFS?: Pane[];
  weapon: Pane[];
  armFU: Pane[]; armFF: Pane[];
  height: number;
  floats?: boolean;
  swing: Figure["swing"];
}

function assemble(b: Build): Figure {
  const { j } = b;
  const parts: Part[] = [];
  const add = (id: PartId, parent: PartId | null, pivot: Pt, panes: Pane[] | undefined) =>
    parts.push({ id, parent, pivot, panes: panes ?? [] });
  add("cape", "torso", [j.neck[0] - 14, j.neck[1] + 10], b.cape);
  add("armBU", "torso", j.shB, b.armBU);
  add("armBF", "armBU", j.elB, b.armBF);
  add("legBT", null, j.hpB, b.legBT);
  add("legBS", "legBT", j.knB, b.legBS);
  add("pelvis", null, j.hip, b.pelvis);
  add("legFT", null, j.hpF, b.legFT);
  add("legFS", "legFT", j.knF, b.legFS);
  add("torso", null, j.hip, b.torso);
  add("head", "torso", j.neck, b.head);
  add("weapon", "armFF", j.haF, b.weapon);
  add("armFU", "torso", j.shF, b.armFU);
  add("armFF", "armFU", j.elF, b.armFF);
  return { parts, height: b.height, floats: b.floats ?? false, swing: b.swing };
}

/* ── shared pieces ─────────────────────────────────────────────────────── */

/** A heavy boot or sabaton, toe forward. */
function boot(an: Pt, lit: Role, shade: Role, size = 1): Pane[] {
  const [x, y] = an;
  const s = size;
  return [
    Q(shade, [x - 14 * s, y - 10], [x + 8 * s, y - 14], [x + 14 * s, y + 2], [x - 14 * s, y + 14]),
    Q(lit, [x + 2 * s, y - 8], [x + 24 * s, y - 2], [x + 40 * s, y + 8], [x + 40 * s, y + 14], [x - 14 * s, y + 14], [x - 8 * s, y + 2])
  ];
}

/** A closed fist around a grip, knuckles forward. */
function fist(at: Pt, lit: Role, shade: Role, size = 1): Pane[] {
  const [x, y] = at;
  const s = size;
  return [
    Q(shade, [x - 12 * s, y - 12 * s], [x + 6 * s, y - 15 * s], [x + 4 * s, y + 13 * s], [x - 12 * s, y + 10 * s]),
    Q(lit, [x + 6 * s, y - 15 * s], [x + 15 * s, y - 9 * s], [x + 16 * s, y + 8 * s], [x + 4 * s, y + 13 * s])
  ];
}

/** Bony fingers curled around a grip. */
function boneHand(at: Pt): Pane[] {
  const [x, y] = at;
  return [
    Q("boneLo", [x - 9, y - 9], [x + 6, y - 11], [x + 5, y + 9], [x - 9, y + 7]),
    Q("bone", [x + 5, y - 11], [x + 15, y - 7], [x + 11, y - 2], [x + 5, y - 3]),
    Q("bone", [x + 5, y - 1], [x + 15, y + 2], [x + 11, y + 7], [x + 5, y + 7]),
    Q("bone", [x - 4, y + 7], [x + 4, y + 9], [x + 1, y + 16], [x - 5, y + 14])
  ];
}

/* ── Oathknight: broad plate, the heirloom worn on the chest ────────────── */

export function oathknight(): Figure {
  const j: Joints = {
    hip: [0, -188], neck: [6, -302],
    shF: [34, -282], elF: [50, -220], haF: [70, -176],
    shB: [-30, -284], elB: [-46, -222], haB: [-36, -168],
    hpF: [16, -184], knF: [34, -100], anF: [40, -16],
    hpB: [-16, -184], knB: [-32, -100], anB: [-50, -16]
  };
  const head: Pane[] = [
    // plume sweeping back from the crest
    Q("accent", [6, -384], [-16, -404], [-52, -400], [-78, -374], [-60, -378], [-44, -366], [-22, -372], [-4, -362]),
    Q("accentLo", [-22, -372], [-44, -366], [-60, -378], [-70, -354], [-46, -350], [-26, -356]),
    // bascinet shell
    Q("metal", [6, -390], [-14, -384], [-26, -362], [-26, -330], [-12, -312], [6, -314]),
    Q("metalHi", [6, -390], [26, -382], [38, -360], [40, -336], [6, -336]),
    // visor, eye slit and breaths
    Q("metalHi", [6, -336], [40, -336], [42, -326], [30, -306], [6, -306]),
    Q("dark", [8, -350], [40, -351], [40, -341], [8, -341]),
    Q("glow", [24, -349], [38, -349], [37, -343], [25, -343]),
    Q("metalLo", [24, -326], [36, -325], [33, -318], [24, -318]),
    // crest ridge
    Q("accent", [4, -392], [10, -392], [10, -340], [4, -340]),
    // gorget
    Q("metalLo", [-18, -312], [30, -308], [32, -294], [-20, -296])
  ];
  const torso: Pane[] = [
    // breastplate: wide at the shoulders, pinched at the waist
    Q("metal", [-44, -296], [6, -308], [4, -232], [-22, -212], [-28, -246]),
    Q("metalHi", [6, -308], [44, -296], [38, -250], [28, -214], [4, -232]),
    Q("metalLo", [-22, -212], [4, -232], [28, -214], [22, -196], [-20, -196]),
    // the heirloom, worn on the chest: an arched window of four panes
    Q("dark", [-6, -282], [4, -294], [16, -282], [16, -250], [-6, -250]),
    Q("accent", [-3, -280], [4, -288], [4, -268], [-3, -268]),
    Q("accent", [5, -288], [13, -280], [13, -268], [5, -268]),
    Q("accentLo", [-3, -266], [4, -266], [4, -253], [-3, -253]),
    Q("glow", [5, -266], [13, -266], [13, -253], [5, -253]),
    // belt and buckle
    Q("leather", [-24, -204], [26, -206], [25, -192], [-24, -190]),
    Q("accent", [-2, -207], [10, -207], [10, -189], [-2, -189])
  ];
  const pelvis: Pane[] = [
    // tassets over a red skirt
    Q("clothLo", [-26, -194], [-6, -194], [-10, -134], [-24, -146], [-34, -136]),
    Q("cloth", [-6, -194], [26, -194], [32, -136], [16, -146], [4, -132], [-10, -134]),
    Q("metal", [-26, -196], [0, -196], [-4, -162], [-28, -168]),
    Q("metalHi", [0, -196], [28, -196], [30, -166], [4, -162]),
    Q("accent", [4, -170], [30, -172], [30, -164], [4, -162])
  ];
  const cape: Pane[] = [
    Q("clothLo", [-20, -298], [-44, -290], [-70, -200], [-88, -60], [-70, -40], [-52, -56], [-36, -40], [-14, -70], [-6, -200]),
    Q("cloth", [-20, -298], [-6, -200], [-14, -70], [-2, -96], [4, -200], [-4, -292]),
    Q("accentLo", [-44, -290], [-20, -298], [-22, -288], [-42, -280])
  ];
  const pauldron: Pane[] = [
    Q("metalHi", [16, -306], [48, -304], [64, -284], [58, -262], [32, -268], [18, -286]),
    Q("metal", [32, -268], [58, -262], [60, -250], [36, -254]),
    Q("accent", [36, -254], [60, -250], [58, -244], [38, -248]),
    Q("metalLo", [18, -286], [32, -268], [26, -262], [12, -278])
  ];
  const armFU = [...limb(j.shF, j.elF, 17, 19, 13, "metalHi", "metal"), ...pauldron];
  const armFF = [
    ...limb(j.elF, j.haF, 14, 15, 11, "metalHi", "metal"),
    // gauntlet cuff
    Q("metalLo", [j.haF[0] - 18, j.haF[1] - 26], [j.haF[0] - 2, j.haF[1] - 32], [j.haF[0] + 4, j.haF[1] - 18], [j.haF[0] - 14, j.haF[1] - 12]),
    blob(j.elF, 12, 11, "accent"),
    ...fist(j.haF, "metalHi", "metal", 1.15)
  ];
  const armBU = limb(j.shB, j.elB, 16, 17, 12, "metal", "metalLo");
  const armBF = [...limb(j.elB, j.haB, 13, 14, 10, "metal", "metalLo"), ...fist(j.haB, "metal", "metalLo", 1.05)];
  const legFT = [...limb(j.hpF, j.knF, 20, 21, 15, "metalHi", "metal", 0.3)];
  const legFS = [
    ...limb(j.knF, j.anF, 15, 17, 12, "metalHi", "metal", 0.3),
    ...boot(j.anF, "metalHi", "metal", 1.15),
    blob(j.knF, 14, 13, "accent")
  ];
  const legBT = limb(j.hpB, j.knB, 19, 20, 14, "metal", "metalLo", 0.3);
  const legBS = [...limb(j.knB, j.anB, 14, 16, 11, "metal", "metalLo", 0.3), ...boot(j.anB, "metal", "metalLo", 1.1), blob(j.knB, 12, 11, "metalLo")];
  // a greatsword with a broad fuller, held point-down and forward
  const h = j.haF;
  const weapon: Pane[] = [
    Q("leather", [h[0] - 5, h[1] - 34], [h[0] + 5, h[1] - 34], [h[0] + 6, h[1] + 16], [h[0] - 4, h[1] + 16]),
    blob([h[0], h[1] - 40], 9, 9, "accent"),
    Q("accent", [h[0] - 30, h[1] + 14], [h[0] + 34, h[1] + 10], [h[0] + 36, h[1] + 22], [h[0] - 28, h[1] + 26]),
    Q("bladeHi", [h[0] - 2, h[1] + 24], [h[0] + 16, h[1] + 22], [h[0] + 30, h[1] + 160], [h[0] + 18, h[1] + 186]),
    Q("bladeLo", [h[0] - 18, h[1] + 26], [h[0] - 2, h[1] + 24], [h[0] + 18, h[1] + 186], [h[0] - 2, h[1] + 166]),
    Q("metalLo", [h[0] + 1, h[1] + 34], [h[0] + 7, h[1] + 33], [h[0] + 18, h[1] + 150], [h[0] + 12, h[1] + 152])
  ];
  return assemble({ j, cape, armBU, armBF, legBT, legBS, pelvis, torso, head, legFT, legFS, weapon, armFU, armFF, height: 404, swing: "chop" });
}

/* ── Skeleton: a hunched, grinning soldier of the crypt ─────────────────── */

export function skeleton(): Figure {
  const k = 14; // forward hunch
  const j: Joints = {
    hip: [0, -180], neck: [18, -296],
    shF: [26 + k * 0.4, -284], elF: [44, -222], haF: [62, -180],
    shB: [-20 + k * 0.4, -286], elB: [-30, -226], haB: [-20, -174],
    hpF: [12, -178], knF: [34, -98], anF: [36, -14],
    hpB: [-12, -178], knB: [-26, -96], anB: [-44, -14]
  };
  const [nx, ny] = j.neck;
  const head: Pane[] = [
    // a big skull, tipped forward, with deep sockets and a loose jaw
    Q("bone", [nx - 2, ny - 92], [nx - 28, ny - 82], [nx - 34, ny - 54], [nx - 22, ny - 30], [nx - 2, ny - 34]),
    Q("bone", [nx - 2, ny - 92], [nx + 24, ny - 84], [nx + 38, ny - 60], [nx + 36, ny - 40], [nx - 2, ny - 34]),
    Q("boneLo", [nx - 28, ny - 82], [nx - 2, ny - 92], [nx - 10, ny - 74]),
    Q("dark", [nx + 2, ny - 66], [nx + 16, ny - 70], [nx + 18, ny - 52], [nx + 4, ny - 48]),
    Q("dark", [nx + 22, ny - 68], [nx + 36, ny - 64], [nx + 34, ny - 50], [nx + 22, ny - 52]),
    blob([nx + 11, ny - 59], 3.5, 3.5, "glow"),
    blob([nx + 29, ny - 58], 3, 3, "glow"),
    Q("dark", [nx + 18, ny - 48], [nx + 24, ny - 48], [nx + 21, ny - 40]),
    // teeth and jaw
    Q("bone", [nx - 6, ny - 36], [nx + 36, ny - 40], [nx + 34, ny - 30], [nx - 4, ny - 28]),
    Q("dark", [nx + 2, ny - 36], [nx + 4, ny - 30], [nx + 10, ny - 37], [nx + 12, ny - 30], [nx + 18, ny - 38], [nx + 20, ny - 31], [nx + 26, ny - 39], [nx + 28, ny - 32], [nx + 2, ny - 29]),
    Q("boneLo", [nx - 8, ny - 26], [nx + 32, ny - 26], [nx + 26, ny - 12], [nx - 2, ny - 10])
  ];
  const ribs: Pane[] = [];
  for (let i = 0; i < 4; i++) {
    const y = -284 + i * 18;
    const w = 30 - i * 4;
    ribs.push(Q(i % 2 ? "boneLo" : "bone", [14 - i * 2, y], [14 - i * 2 + w, y + 6], [14 - i * 2 + w - 6, y + 14], [14 - i * 2, y + 8]));
    ribs.push(Q("boneLo", [8 - i * 2, y], [8 - i * 2 - w + 6, y + 4], [8 - i * 2 - w + 10, y + 12], [8 - i * 2, y + 8]));
  }
  const torso: Pane[] = [
    // spine, curved forward
    Q("boneLo", [12, -298], [20, -298], [8, -184], [0, -184]),
    ...ribs,
    // pelvis wings
    Q("bone", [-20, -196], [2, -190], [24, -198], [18, -176], [2, -182], [-14, -174]),
    // a rotten sash
    Q("cloth", [-24, -206], [24, -210], [26, -198], [-22, -192])
  ];
  const pelvis: Pane[] = [
    Q("clothLo", [-20, -190], [6, -190], [-2, -132], [-12, -150], [-24, -136]),
    Q("cloth", [6, -190], [24, -192], [28, -140], [16, -150], [8, -128])
  ];
  const cape: Pane[] = [
    Q("clothLo", [0, -292], [-26, -286], [-44, -220], [-36, -170], [-22, -186], [-14, -160], [-4, -200])
  ];
  const bone = (a: Pt, b: Pt, w: number, lit: Role = "bone"): Pane[] => limb(a, b, w, w * 0.8, w, lit, "boneLo", 0.5);
  const armFU = [...bone(j.shF, j.elF, 6), blob(j.shF, 10, 9, "bone")];
  const armFF = [...bone(j.elF, j.haF, 5), blob(j.elF, 7, 7, "bone"), ...boneHand(j.haF)];
  const armBU = [...bone(j.shB, j.elB, 5.5, "boneLo"), blob(j.shB, 9, 8, "boneLo")];
  const armBF = [...bone(j.elB, j.haB, 5, "boneLo"), blob(j.elB, 6, 6, "boneLo"), ...boneHand(j.haB)];
  const foot = (an: Pt, role: Role): Pane[] => [Q(role, [an[0] - 8, an[1] - 6], [an[0] + 8, an[1] - 8], [an[0] + 30, an[1] + 8], [an[0] + 30, an[1] + 14], [an[0] - 8, an[1] + 14])];
  const legFT = [...bone(j.hpF, j.knF, 7)];
  const legFS = [...bone(j.knF, j.anF, 6), blob(j.knF, 10, 9, "bone"), ...foot(j.anF, "bone")];
  const legBT = bone(j.hpB, j.knB, 6.5, "boneLo");
  const legBS = [...bone(j.knB, j.anB, 5.5, "boneLo"), blob(j.knB, 9, 8, "boneLo"), ...foot(j.anB, "boneLo")];
  // a notched, rusted short sword
  const h = j.haF;
  const weapon: Pane[] = [
    Q("leather", [h[0] - 4, h[1] - 22], [h[0] + 4, h[1] - 22], [h[0] + 4, h[1] + 12], [h[0] - 4, h[1] + 12]),
    Q("metalLo", [h[0] - 18, h[1] + 10], [h[0] + 20, h[1] + 8], [h[0] + 20, h[1] + 16], [h[0] - 18, h[1] + 18]),
    Q("bladeLo", [h[0] - 8, h[1] + 18], [h[0] + 8, h[1] + 16], [h[0] + 16, h[1] + 56], [h[0] + 6, h[1] + 62], [h[0] + 18, h[1] + 80], [h[0] + 26, h[1] + 118], [h[0] + 6, h[1] + 90]),
    Q("bladeHi", [h[0] + 8, h[1] + 16], [h[0] + 14, h[1] + 18], [h[0] + 30, h[1] + 112], [h[0] + 26, h[1] + 118], [h[0] + 18, h[1] + 80], [h[0] + 16, h[1] + 56])
  ];
  return assemble({ j, cape, armBU, armBF, legBT, legBS, pelvis, torso, head, legFT, legFS, weapon, armFU, armFF, height: 392, swing: "chop" });
}

/* ── The Ossuary King: a crowned skull in a mantle of bones ─────────────── */

export function ossuaryKing(): Figure {
  const j: Joints = {
    hip: [0, -196], neck: [8, -304],
    shF: [38, -288], elF: [58, -226], haF: [80, -196],
    shB: [-34, -290], elB: [-52, -226], haB: [-44, -170],
    hpF: [14, -192], knF: [26, -100], anF: [30, -14],
    hpB: [-14, -192], knB: [-24, -100], anB: [-34, -14]
  };
  const [nx, ny] = j.neck;
  const head: Pane[] = [
    // the crown: five tall points, a gem in each
    Q("accent", [nx - 34, ny - 82], [nx - 40, ny - 134], [nx - 24, ny - 104], [nx - 14, ny - 146], [nx - 2, ny - 106], [nx + 12, ny - 156], [nx + 20, ny - 106], [nx + 34, ny - 144], [nx + 40, ny - 102], [nx + 52, ny - 130], [nx + 46, ny - 80]),
    Q("accentLo", [nx - 34, ny - 88], [nx + 46, ny - 86], [nx + 46, ny - 76], [nx - 34, ny - 76]),
    blob([nx - 14, ny - 120], 4, 5, "glow"),
    blob([nx + 12, ny - 128], 5, 6, "glow"),
    blob([nx + 34, ny - 116], 4, 5, "glow"),
    // skull under it
    Q("bone", [nx - 32, ny - 78], [nx + 4, ny - 80], [nx + 2, ny - 26], [nx - 22, ny - 30], [nx - 34, ny - 52]),
    Q("bone", [nx + 4, ny - 80], [nx + 46, ny - 76], [nx + 50, ny - 50], [nx + 42, ny - 30], [nx + 2, ny - 26]),
    Q("dark", [nx + 2, ny - 66], [nx + 20, ny - 68], [nx + 22, ny - 48], [nx + 4, ny - 46]),
    Q("dark", [nx + 26, ny - 66], [nx + 46, ny - 62], [nx + 44, ny - 46], [nx + 26, ny - 48]),
    blob([nx + 13, ny - 57], 4.5, 4.5, "glow"),
    blob([nx + 36, ny - 55], 4, 4, "glow"),
    Q("dark", [nx + 20, ny - 44], [nx + 28, ny - 44], [nx + 24, ny - 34]),
    Q("boneLo", [nx - 14, ny - 30], [nx + 42, ny - 32], [nx + 34, ny - 8], [nx - 6, ny - 6]),
    Q("dark", [nx - 2, ny - 30], [nx + 2, ny - 22], [nx + 10, ny - 30], [nx + 14, ny - 22], [nx + 22, ny - 31], [nx + 26, ny - 22], [nx + 34, ny - 31], [nx + 36, ny - 24], [nx - 4, ny - 22])
  ];
  const torso: Pane[] = [
    // open robe over a ribcage, a gold mantle with a collar of skulls
    Q("cloth", [-46, -292], [-6, -300], [-10, -196], [-36, -196]),
    Q("clothLo", [22, -300], [50, -292], [40, -196], [18, -196]),
    Q("boneLo", [-6, -300], [22, -300], [18, -196], [-10, -196]),
    Q("bone", [-6, -282], [22, -282], [20, -272], [-6, -272]),
    Q("bone", [-8, -262], [21, -262], [19, -252], [-8, -252]),
    Q("bone", [-9, -242], [20, -242], [18, -232], [-9, -232]),
    blob([7, -222], 9, 11, "glow"),
    Q("accent", [-62, -300], [8, -318], [72, -300], [60, -272], [34, -286], [8, -292], [-20, -286], [-52, -270]),
    blob([-40, -292], 9, 8, "bone"),
    blob([-14, -300], 9, 8, "bone"),
    blob([30, -300], 9, 8, "bone"),
    blob([54, -292], 9, 8, "bone"),
    Q("accentLo", [-36, -204], [40, -204], [40, -192], [-36, -192])
  ];
  const pelvis: Pane[] = [
    // floor-length robe that hides the legs
    Q("cloth", [-36, -196], [6, -196], [-2, -4], [-58, -4]),
    Q("clothLo", [6, -196], [40, -196], [62, -4], [-2, -4]),
    Q("accent", [-2, -196], [12, -196], [14, -4], [-4, -4]),
    Q("accentLo", [-62, -18], [66, -18], [66, -4], [-62, -4])
  ];
  const cape: Pane[] = [
    Q("clothLo", [-30, -300], [-70, -280], [-100, -120], [-112, -4], [-20, -4], [-10, -200]),
    Q("accentLo", [-70, -280], [-30, -300], [-36, -284], [-62, -268])
  ];
  const bone = (a: Pt, b: Pt, w: number, lit: Role = "bone"): Pane[] => limb(a, b, w, w * 0.8, w, lit, "boneLo", 0.5);
  const sleeve = (a: Pt, b: Pt, lit: Role, shade: Role): Pane[] => limb(a, b, 20, 24, 26, lit, shade, 0.6);
  const armFU = [...sleeve(j.shF, j.elF, "cloth", "clothLo")];
  const armFF = [...bone(j.elF, j.haF, 7), ...boneHand(j.haF)];
  const armBU = [...sleeve(j.shB, j.elB, "clothLo", "clothLo")];
  const armBF = [...bone(j.elB, j.haB, 6.5, "boneLo"), ...boneHand(j.haB)];
  // a tall sceptre crowned with a burning gem
  const h = j.haF;
  const weapon: Pane[] = [
    Q("accentLo", [h[0] - 4, h[1] - 130], [h[0] + 5, h[1] - 130], [h[0] + 6, h[1] + 96], [h[0] - 4, h[1] + 96]),
    Q("accent", [h[0] - 18, h[1] - 132], [h[0] + 20, h[1] - 132], [h[0] + 12, h[1] - 120], [h[0] - 10, h[1] - 120]),
    Q("glow", [h[0], h[1] - 190], [h[0] + 20, h[1] - 162], [h[0], h[1] - 132], [h[0] - 20, h[1] - 162]),
    Q("accent", [h[0] - 26, h[1] - 170], [h[0] - 18, h[1] - 162], [h[0] - 22, h[1] - 140], [h[0] - 30, h[1] - 150]),
    Q("accent", [h[0] + 26, h[1] - 170], [h[0] + 34, h[1] - 150], [h[0] + 26, h[1] - 140], [h[0] + 22, h[1] - 162])
  ];
  return assemble({ j, cape, armBU, armBF, pelvis, torso, head, weapon, armFU, armFF, height: 450, swing: "cast" });
}

export const REDESIGN: Record<string, () => Figure> = {
  "hero.oathknight": oathknight,
  "enemy.skeleton": skeleton,
  "boss.ossuary_king": ossuaryKing
};

export { shiftPanes };
