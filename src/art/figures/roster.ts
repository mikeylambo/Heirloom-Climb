import { paintedDamp, paintedHang, paintedJoints } from "./painted";
import type { DeathStyle, Figure, IdleStyle, Pane, Part, PartId, Role, Signature } from "./rig";

/**
 * The cast, drawn as leaded-glass cut-outs. Heroic proportions (about 4.5 heads): big heads with faces, fists,
 * boots and chunky limbs, so every figure reads at fight size. Parts and pivots match `rig.ts`, so both stages
 * and every clip animate them unchanged.
 */

type Pt = [number, number];

const P = (r: Role, ...p: number[]): Pane => ({ r, p });
const Q = (r: Role, ...pts: Pt[]): Pane => ({ r, p: pts.flatMap(([x, y]) => [x, y]) });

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

/** A chunky octagon: knuckles, knobs, joints, gems. */
function blob(c: Pt, rx: number, ry: number, role: Role): Pane {
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) / 8) * Math.PI * 2;
    pts.push([c[0] + Math.cos(t) * rx, c[1] + Math.sin(t) * ry]);
  }
  return Q(role, ...pts);
}

function shift(panes: Pane[], dx: number, dy: number): Pane[] {
  return panes.map((pane) => ({ r: pane.r, p: pane.p.map((v, i) => v + (i % 2 === 0 ? dx : dy)) }));
}

/** Scale about an anchor, then move the anchor. */
function remap(panes: Pane[], from: Pt, to: Pt, sx: number, sy = sx): Pane[] {
  return panes.map((pane) => ({
    r: pane.r,
    p: pane.p.map((v, i) => (i % 2 === 0 ? to[0] + (v - from[0]) * sx : to[1] + (v - from[1]) * sy))
  }));
}

/* ── heads, drawn around the neck at (0, 0) ────────────────────────────── */

const HEADS: Record<string, Pane[]> = {
  // Oathknight: rounded bascinet, gold eye slit, swept plume
  helm: [
    Q("accent", [0, -82], [-22, -102], [-58, -98], [-84, -72], [-66, -76], [-50, -64], [-28, -70], [-10, -60]),
    Q("accentLo", [-28, -70], [-50, -64], [-66, -76], [-76, -52], [-52, -48], [-32, -54]),
    Q("metal", [0, -88], [-20, -82], [-32, -60], [-32, -28], [-18, -10], [0, -12]),
    Q("metalHi", [0, -88], [20, -80], [32, -58], [34, -34], [0, -34]),
    Q("metalHi", [0, -34], [34, -34], [36, -24], [24, -4], [0, -4]),
    Q("dark", [2, -48], [34, -49], [34, -39], [2, -39]),
    Q("glow", [18, -47], [32, -47], [31, -41], [19, -41]),
    Q("metalLo", [18, -24], [30, -23], [27, -16], [18, -16]),
    Q("accent", [-2, -90], [4, -90], [4, -38], [-2, -38]),
    Q("metalLo", [-24, -10], [24, -6], [26, 8], [-26, 6])
  ],
  // Templar: flat-topped great helm with a cross on the brow
  greathelm: [
    Q("metal", [-28, -86], [2, -90], [2, -6], [-26, -10]),
    Q("metalHi", [2, -90], [32, -84], [34, -8], [2, -6]),
    Q("accentLo", [-30, -90], [2, -96], [34, -88], [32, -82], [2, -88], [-28, -84]),
    Q("dark", [-6, -58], [34, -58], [34, -48], [-6, -48]),
    Q("dark", [14, -48], [22, -48], [22, -22], [14, -22]),
    Q("glow", [20, -56], [32, -56], [32, -50], [20, -50]),
    Q("accent", [10, -86], [16, -86], [16, -60], [10, -60]),
    Q("accent", [2, -78], [24, -78], [24, -72], [2, -72]),
    Q("metalLo", [-26, -10], [30, -8], [30, 6], [-26, 6])
  ],
  // Hexblade: deep hood, a face lost in shadow, two eyes
  hood: [
    Q("clothLo", [-2, -96], [-30, -70], [-34, -24], [-14, 6], [0, -40]),
    Q("cloth", [-2, -96], [26, -80], [38, -46], [34, -12], [18, 4], [10, -40], [4, -70]),
    Q("dark", [4, -66], [28, -56], [32, -28], [18, -8], [4, -14], [0, -40]),
    Q("glow", [16, -44], [27, -46], [26, -40], [17, -39]),
    Q("glow", [5, -42], [11, -43], [10, -38], [6, -38]),
    Q("accent", [-6, 2], [22, 2], [8, 14])
  ],
  // Duelist: wide brim, long feather, a sharp beard
  hat: [
    Q("accent", [-6, -74], [-34, -106], [-74, -104], [-46, -94], [-28, -74]),
    Q("dark", [-16, -66], [-4, -66], [-8, -18], [-20, -30]),
    Q("fleshLo", [-12, -60], [4, -60], [0, -14], [-8, -12], [-14, -38]),
    Q("flesh", [4, -64], [24, -64], [32, -40], [28, -22], [14, -6], [0, -14]),
    Q("dark", [14, -46], [26, -46], [25, -40], [15, -40]),
    Q("dark", [12, -24], [30, -26], [24, -18], [18, -2], [12, -12]),
    Q("clothLo", [-40, -60], [4, -74], [54, -58], [44, -52], [4, -62], [-32, -54]),
    Q("cloth", [-16, -66], [-10, -96], [20, -98], [26, -68], [4, -74]),
    Q("accent", [-14, -70], [25, -72], [25, -66], [-14, -64])
  ],
  // Reaver: horned cap over a mane, a braided beard
  wild: [
    Q("leather", [-6, -70], [-40, -48], [-34, -20], [-50, 12], [-16, -4], [-6, -30]),
    Q("bone", [-10, -74], [-34, -92], [-36, -120], [-24, -98], [-2, -84]),
    Q("bone", [22, -78], [46, -92], [52, -120], [38, -100], [18, -86]),
    Q("metal", [-14, -60], [-10, -82], [10, -92], [10, -58]),
    Q("metalHi", [10, -92], [28, -80], [32, -60], [10, -58]),
    Q("accent", [-14, -62], [32, -60], [32, -54], [-14, -56]),
    Q("flesh", [-4, -54], [30, -54], [34, -34], [26, -24], [4, -22]),
    Q("dark", [12, -48], [30, -48], [29, -42], [13, -42]),
    Q("glow", [22, -47], [28, -47], [27, -43], [23, -43]),
    Q("leather", [0, -26], [34, -30], [28, -6], [18, 10], [10, -2], [-2, -8]),
    Q("accent", [16, 0], [24, 0], [22, 8], [16, 8])
  ],
  // Skeleton: oversized cracked skull, ember eyes, loose jaw
  skull: [
    Q("bone", [-2, -92], [-28, -82], [-34, -54], [-22, -30], [-2, -34]),
    Q("bone", [-2, -92], [24, -84], [38, -60], [36, -40], [-2, -34]),
    Q("boneLo", [-28, -82], [-2, -92], [-10, -74]),
    Q("dark", [2, -66], [16, -70], [18, -52], [4, -48]),
    Q("dark", [22, -68], [36, -64], [34, -50], [22, -52]),
    blob([11, -59], 3.5, 3.5, "glow"),
    blob([29, -58], 3, 3, "glow"),
    Q("dark", [18, -48], [24, -48], [21, -40]),
    Q("bone", [-6, -36], [36, -40], [34, -30], [-4, -28]),
    Q("dark", [2, -36], [4, -30], [10, -37], [12, -30], [18, -38], [20, -31], [26, -39], [28, -32], [2, -29]),
    Q("boneLo", [-8, -26], [32, -26], [26, -12], [-2, -10])
  ],
  // Ghoul: a jutting, hungry head
  ghoul: [
    Q("fleshLo", [-12, -50], [-34, -76], [-8, -64]),
    Q("flesh", [-20, -46], [0, -72], [28, -66], [30, -48], [-4, -34]),
    Q("fleshLo", [28, -66], [56, -48], [52, -34], [24, -40]),
    Q("dark", [16, -40], [52, -34], [44, -20], [12, -24]),
    Q("bone", [22, -38], [26, -28], [30, -37]),
    Q("bone", [34, -36], [38, -26], [42, -35]),
    Q("fleshLo", [12, -24], [44, -20], [32, -6], [10, -10]),
    Q("dark", [16, -62], [40, -58], [38, -54], [16, -57]),
    Q("glow", [24, -56], [34, -56], [31, -50], [25, -50])
  ],
  // Drowned Abbess: a veil, a pale face, a halo of gold
  veil: [
    Q("accent", [-30, -90], [0, -126], [36, -92], [28, -86], [0, -112], [-22, -84]),
    Q("clothLo", [0, -96], [-30, -70], [-44, 10], [-14, -8], [-8, -40]),
    Q("cloth", [0, -96], [28, -76], [44, 6], [24, -8], [22, -60]),
    Q("bone", [-4, -62], [24, -62], [26, -32], [14, -16], [-2, -28]),
    Q("accentLo", [-6, -66], [26, -66], [26, -60], [-6, -60]),
    Q("dark", [0, -50], [25, -50], [25, -42], [0, -42]),
    Q("glow", [14, -49], [22, -49], [21, -44], [15, -44]),
    Q("dark", [8, -26], [18, -27], [13, -22])
  ],
  // Hollow Father, Ashen Cantor: a tall pointed cowl around nothing
  cowl: [
    Q("clothLo", [0, -122], [-30, -66], [-34, -4], [-8, -16], [-4, -64]),
    Q("cloth", [0, -122], [34, -66], [40, -4], [16, -16], [8, -64]),
    Q("dark", [-4, -64], [12, -68], [26, -36], [14, -8], [-4, -14]),
    Q("glow", [8, -50], [18, -42], [8, -32], [0, -42]),
    Q("accent", [-34, -6], [6, 10], [42, -6], [6, 0])
  ],
  // Ossuary King: a great skull under a five-pointed crown
  crownSkull: [
    Q("accent", [-34, -82], [-40, -134], [-24, -104], [-14, -146], [-2, -106], [12, -156], [20, -106], [34, -144], [40, -102], [52, -130], [46, -80]),
    Q("accentLo", [-34, -88], [46, -86], [46, -76], [-34, -76]),
    blob([-14, -120], 4, 5, "glow"),
    blob([12, -128], 5, 6, "glow"),
    blob([34, -116], 4, 5, "glow"),
    Q("bone", [-32, -78], [4, -80], [2, -26], [-22, -30], [-34, -52]),
    Q("bone", [4, -80], [46, -76], [50, -50], [42, -30], [2, -26]),
    Q("dark", [2, -66], [20, -68], [22, -48], [4, -46]),
    Q("dark", [26, -66], [46, -62], [44, -46], [26, -48]),
    blob([13, -57], 4.5, 4.5, "glow"),
    blob([36, -55], 4, 4, "glow"),
    Q("dark", [20, -44], [28, -44], [24, -34]),
    Q("boneLo", [-14, -30], [42, -32], [34, -8], [-6, -6]),
    Q("dark", [-2, -30], [2, -22], [10, -30], [14, -22], [22, -31], [26, -22], [34, -31], [36, -24], [-4, -22])
  ],
  // Barnacle Brute: a drowned diver's helm, one porthole eye
  barnacle: [
    Q("metalLo", [-32, -30], [-28, -72], [2, -92], [2, -2]),
    Q("metal", [2, -92], [32, -76], [38, -40], [30, -6], [2, -2]),
    blob([20, -46], 15, 15, "dark"),
    blob([20, -46], 7, 7, "glow"),
    blob([-18, -72], 8, 6, "bone"),
    blob([-26, -40], 6, 6, "bone"),
    blob([10, -86], 6, 5, "bone"),
    blob([30, -18], 5, 5, "bone"),
    Q("accentLo", [-32, -8], [36, -8], [36, 6], [-32, 6])
  ],
  // Siren: streaming hair, a fin crest
  siren: [
    Q("accent", [-6, -80], [4, -110], [12, -82], [4, -90]),
    Q("clothLo", [0, -84], [-30, -72], [-56, -10], [-40, -14], [-50, 30], [-18, -12], [-6, -50]),
    Q("flesh", [-4, -66], [22, -64], [28, -40], [18, -16], [0, -24]),
    Q("cloth", [0, -84], [26, -74], [30, -50], [18, -46], [12, -64], [-4, -60]),
    Q("dark", [10, -50], [26, -50], [25, -43], [11, -43]),
    Q("glow", [18, -49], [24, -49], [23, -45], [19, -45]),
    Q("dark", [12, -26], [22, -27], [17, -20])
  ],
  // Bellwright: a bronze bell for a helm
  bell: [
    Q("accent", [-6, -94], [-4, -110], [12, -110], [14, -94], [8, -94], [8, -104], [0, -104], [0, -94]),
    Q("accentLo", [-36, -4], [-24, -60], [-14, -88], [4, -96], [4, -4]),
    Q("accent", [4, -96], [22, -88], [32, -60], [44, -4], [4, -4]),
    Q("dark", [4, -48], [36, -48], [37, -38], [4, -38]),
    Q("glow", [20, -47], [33, -47], [33, -41], [20, -41]),
    Q("accentLo", [-40, -10], [48, -10], [50, 6], [-42, 6])
  ],
  // First Bearer: the first heir's helm, under a crown of light
  crownHelm: [
    Q("glow", [-26, -84], [-32, -118], [-14, -96], [0, -128], [14, -96], [32, -118], [28, -82], [0, -90]),
    Q("metal", [0, -88], [-20, -82], [-32, -60], [-32, -28], [-18, -10], [0, -12]),
    Q("metalHi", [0, -88], [20, -80], [32, -58], [34, -34], [0, -34]),
    Q("metalHi", [0, -34], [34, -34], [36, -24], [24, -4], [0, -4]),
    Q("dark", [2, -48], [34, -49], [34, -39], [2, -39]),
    Q("glow", [8, -47], [32, -47], [31, -41], [9, -41]),
    Q("accent", [-2, -90], [4, -90], [4, -38], [-2, -38]),
    Q("metalLo", [-24, -10], [24, -6], [26, 8], [-26, 6])
  ]
};

/* ── torsos, around the hip at (0,-188); shoulders near -296 ───────────── */

const NECK: Pt = [6, -302];

/** The shared chest: back facet, lit front facet, and the waist. */
function chest(back: Role, front: Role, low: Role): Pane[] {
  return [
    Q(back, [-40, -294], [6, -306], [4, -232], [-20, -210], [-28, -246]),
    Q(front, [6, -306], [40, -294], [34, -250], [24, -212], [4, -232]),
    Q(low, [-20, -210], [4, -232], [24, -212], [22, -194], [-20, -194])
  ];
}

const belt = (role: Role = "leather", buckle: Role = "accent"): Pane[] => [
  Q(role, [-24, -206], [26, -208], [25, -192], [-24, -190]),
  Q(buckle, [-2, -209], [10, -209], [10, -189], [-2, -189])
];

/** The heirloom, worn by every heir: an arched window of four panes. */
const EMBLEM: Pane[] = [
  Q("dark", [-6, -282], [4, -294], [16, -282], [16, -250], [-6, -250]),
  Q("accent", [-3, -280], [4, -288], [4, -268], [-3, -268]),
  Q("accent", [5, -288], [13, -280], [13, -268], [5, -268]),
  Q("accentLo", [-3, -266], [4, -266], [4, -253], [-3, -253]),
  Q("glow", [5, -266], [13, -266], [13, -253], [5, -253])
];

function ribcage(lo: Role = "boneLo", hi: Role = "bone"): Pane[] {
  const out: Pane[] = [Q(lo, [2, -304], [10, -304], [6, -194], [-2, -194])];
  for (let i = 0; i < 4; i++) {
    const y = -290 + i * 19;
    const w = 32 - i * 4;
    out.push(Q(i % 2 ? lo : hi, [8, y], [8 + w, y + 6], [8 + w - 6, y + 14], [8, y + 8]));
    out.push(Q(lo, [2, y], [2 - w + 6, y + 4], [2 - w + 10, y + 12], [2, y + 8]));
  }
  out.push(Q(hi, [-22, -204], [2, -198], [26, -206], [20, -184], [2, -190], [-16, -182]));
  return out;
}

const TORSOS: Record<string, Pane[]> = {
  plate: [...chest("metal", "metalHi", "metalLo"), Q("metalLo", [6, -306], [4, -232], [8, -232], [10, -304]), ...belt()],
  tabard: [
    ...chest("metal", "metalHi", "metalLo"),
    Q("cloth", [-10, -300], [26, -302], [24, -192], [-8, -192]),
    Q("accent", [7, -292], [13, -292], [13, -222], [7, -222]),
    Q("accent", [-4, -272], [24, -272], [24, -264], [-4, -264]),
    ...belt()
  ],
  leather: [
    ...chest("dark", "leather", "dark"),
    Q("cloth", [-36, -292], [-24, -298], [30, -214], [18, -206]),
    blob([22, -284], 3.5, 3.5, "accent"),
    blob([20, -266], 3.5, 3.5, "accent"),
    blob([17, -248], 3.5, 3.5, "accent"),
    ...belt("dark")
  ],
  bare: [
    ...chest("fleshLo", "flesh", "fleshLo"),
    Q("fleshLo", [8, -276], [36, -270], [30, -262], [8, -266]),
    Q("fleshLo", [6, -250], [24, -246], [22, -234], [6, -236]),
    Q("fleshLo", [6, -228], [22, -226], [20, -214], [6, -214]),
    Q("leather", [-36, -296], [-24, -302], [30, -214], [18, -206]),
    Q("metal", [-50, -302], [-10, -316], [-12, -290], [-52, -282]),
    ...belt("leather", "accentLo")
  ],
  ribs: [...ribcage(), Q("cloth", [-24, -206], [26, -210], [28, -198], [-22, -192])],
  flesh: [
    Q("fleshLo", [-36, -290], [6, -306], [4, -232], [-18, -210], [-24, -246]),
    Q("flesh", [6, -306], [34, -290], [30, -250], [22, -212], [4, -232]),
    Q("fleshLo", [-18, -210], [4, -232], [22, -212], [20, -194], [-18, -194]),
    Q("dark", [8, -282], [30, -276], [29, -272], [8, -278]),
    Q("dark", [8, -266], [28, -262], [27, -258], [8, -262]),
    Q("dark", [8, -250], [26, -248], [25, -244], [8, -246]),
    ...belt("leather", "leather")
  ],
  robe: [
    ...chest("clothLo", "cloth", "clothLo"),
    Q("accent", [-2, -306], [8, -306], [6, -192], [-4, -192]),
    Q("accent", [14, -304], [22, -300], [18, -192], [10, -192]),
    blob([20, -262], 6, 8, "glow"),
    ...belt("accentLo", "accentLo")
  ],
  hollow: [
    ...chest("cloth", "clothLo", "clothLo"),
    Q("dark", [6, -290], [28, -256], [6, -222], [-16, -256]),
    blob([6, -256], 7, 10, "glow"),
    Q("accent", [-44, -298], [6, -314], [46, -298], [6, -304])
  ],
  king: [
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
  ],
  brute: [
    Q("metalLo", [-56, -298], [-6, -330], [2, -226], [-34, -206]),
    Q("metal", [-6, -330], [52, -300], [36, -212], [2, -226]),
    Q("leather", [-34, -212], [36, -216], [28, -188], [-28, -188]),
    blob([-40, -290], 8, 7, "bone"),
    blob([28, -292], 9, 8, "bone"),
    blob([4, -258], 7, 6, "bone"),
    blob([-20, -240], 6, 6, "bone"),
    Q("accent", [-30, -206], [32, -208], [30, -194], [-28, -194])
  ]
};

/* ── cloth, weapons and off hands: redrawn bigger around the new body ───── */

const OLD_HAND: Pt = [66, -206];
const OLD_OFF: Pt = [-34, -186];

/** Skirts stretch to the new hip and widen with the body. */
const skirt = (k: string): Pane[] => remap(OLD_SKIRTS[k]!, [0, 0], [0, 0], 1.18, 196 / 208);
/** Capes hang from the new, lower shoulders and spread wider. */
const capeOf = (k: string): Pane[] => remap(OLD_CAPES[k]!, [0, 0], [0, 0], 1.22, 304 / 318);
/* ── hanging cloth below the belt ──────────────────────────────────────── */

const OLD_SKIRTS: Record<string, Pane[]> = {
  fauld: [
    P("cloth", -18, -208, 3, -208, 0, -142, -12, -158, -26, -146),
    P("clothLo", 3, -208, 20, -208, 28, -152, 14, -164, 0, -142)
  ],
  long: [
    P("cloth", -18, -208, 3, -208, -2, -50, -20, -66, -40, -46),
    P("clothLo", 3, -208, 22, -208, 38, -56, 20, -72, -2, -50),
    P("accent", 0, -208, 7, -208, 4, -80, -3, -80)
  ],
  tatters: [
    P("leather", -18, -206, 4, -206, -4, -156, -10, -172, -22, -150),
    P("clothLo", 4, -206, 20, -206, 24, -160, 12, -174, 2, -148)
  ],
  // Floating figures end in cloth instead of legs.
  shroud: [
    P("cloth", -20, -208, 4, -208, -6, -40, -22, -84, -44, -22, -42, -110),
    P("clothLo", 4, -208, 24, -208, 40, -108, 30, -34, 18, -88, -6, -40),
    P("accentLo", 0, -208, 8, -208, -2, -96)
  ],
  gown: [
    P("cloth", -22, -208, 4, -208, 0, -10, -34, 0, -66, -4, -40, -110),
    P("clothLo", 4, -208, 26, -208, 46, -100, 62, -2, 30, 0, 0, -10),
    P("accent", -2, -208, 10, -208, 6, -12, 0, -10),
    P("accentLo", -66, -4, -34, 0, -36, -16, -60, -20)
  ]
};

/* ── capes ─────────────────────────────────────────────────────────────── */

const OLD_CAPES: Record<string, Pane[]> = {
  full: [
    P("cloth", -8, -312, -34, -296, -74, -150, -92, -34, -56, -62, -42, -170),
    P("clothLo", -8, -312, -42, -170, -56, -62, -34, -22, -14, -150, -4, -240)
  ],
  short: [
    P("cloth", -10, -310, -34, -296, -62, -220, -70, -174, -34, -204, -14, -250),
    P("clothLo", -10, -310, -14, -250, -34, -204, -6, -226)
  ],
  rags: [
    P("clothLo", -10, -312, -40, -290, -64, -200, -52, -214, -60, -122, -38, -166, -34, -90, -18, -180)
  ],
  mantle: [
    P("cloth", -8, -318, -46, -308, -92, -180, -122, -2, -84, -34, -62, -4, -40, -190),
    P("clothLo", -8, -318, -40, -190, -62, -4, -30, -40, -10, -6, -2, -200),
    P("cloth", 2, -314, 40, -306, 62, -190, 82, -8, 52, -40, 32, -10, 18, -210)
  ]
};

/* ── weapons, held at the front hand (66,-206) ─────────────────────────── */

const OLD_WEAPONS: Record<string, Pane[]> = {
  greatsword: [
    P("accent", 50, -194, 94, -224, 100, -214, 56, -184),
    P("leather", 54, -226, 66, -232, 76, -210, 64, -204),
    P("accentLo", 46, -236, 58, -242, 66, -230, 54, -224),
    P("bladeHi", 74, -202, 130, -66, 128, -34, 98, -102, 66, -196),
    P("bladeLo", 74, -202, 88, -208, 138, -72, 128, -34, 130, -66)
  ],
  axe: [
    P("leather", 52, -236, 62, -240, 108, -86, 98, -82),
    P("bladeHi", 94, -132, 142, -158, 152, -108, 128, -72, 108, -94),
    P("bladeLo", 94, -132, 108, -94, 70, -74, 76, -112),
    P("accent", 90, -134, 100, -138, 112, -96, 102, -92)
  ],
  curved: [
    P("leather", 56, -224, 68, -228, 74, -204, 62, -200),
    P("accent", 52, -200, 84, -216, 88, -208, 56, -192),
    P("bladeHi", 70, -200, 104, -160, 122, -114, 124, -72, 106, -112, 86, -150, 62, -194),
    P("glow", 78, -190, 106, -150, 116, -112, 100, -146)
  ],
  rapier: [
    P("leather", 54, -220, 66, -224, 72, -204, 60, -200),
    P("accent", 52, -196, 70, -218, 90, -214, 74, -204, 66, -186),
    P("bladeHi", 74, -202, 152, -70, 154, -58, 144, -66, 70, -197),
    P("bladeLo", 74, -202, 79, -204, 154, -64, 152, -70)
  ],
  mace: [
    P("leather", 54, -228, 64, -232, 100, -130, 90, -126),
    P("metalHi", 96, -138, 124, -130, 118, -112, 100, -106),
    P("metal", 96, -138, 100, -106, 78, -108, 78, -126),
    P("accent", 106, -146, 112, -132, 100, -136),
    P("accent", 124, -130, 136, -112, 118, -112),
    P("accent", 100, -106, 104, -90, 92, -104)
  ],
  bone: [
    P("leather", 56, -222, 66, -226, 74, -204, 62, -200),
    P("boneLo", 60, -204, 78, -214, 80, -206, 64, -196),
    P("bone", 70, -200, 112, -118, 106, -88, 96, -116, 64, -194)
  ],
  bow: [
    P("leather", 40, -318, 78, -296, 96, -246, 88, -198, 100, -208, 106, -250, 86, -304),
    P("leather", 88, -198, 74, -148, 42, -108, 50, -122, 78, -156, 100, -208),
    P("bone", 40, -318, 43, -319, 45, -108, 42, -108),
    P("accent", 20, -210, 118, -212, 118, -208, 20, -206),
    P("bladeHi", 118, -218, 134, -210, 118, -202)
  ],
  sceptre: [
    P("metalLo", 62, -348, 72, -348, 70, -12, 60, -12),
    P("accent", 67, -420, 92, -386, 67, -350, 42, -386),
    P("glow", 67, -404, 79, -386, 67, -368, 55, -386),
    P("accentLo", 54, -352, 80, -352, 76, -340, 58, -340)
  ],
  scythe: [
    P("leather", 52, -296, 62, -298, 86, -96, 76, -94),
    P("bladeHi", 56, -298, 104, -324, 150, -300, 168, -248, 138, -280, 100, -292, 62, -282),
    P("bladeLo", 62, -282, 100, -292, 138, -280, 168, -248, 126, -268, 92, -272)
  ],
  anchor: [
    P("metalLo", 56, -240, 70, -244, 116, -96, 102, -92),
    P("metal", 76, -110, 92, -78, 130, -66, 156, -98, 164, -126, 140, -112, 128, -92, 100, -96),
    P("metalHi", 92, -78, 130, -66, 118, -50),
    P("accent", 44, -250, 66, -266, 78, -246, 56, -232)
  ],
  censer: [
    P("accentLo", 66, -206, 69, -206, 96, -128, 93, -127),
    P("accent", 80, -128, 110, -136, 116, -112, 96, -92, 76, -108),
    P("glow", 86, -118, 106, -122, 96, -102),
    P("clothLo", 90, -134, 82, -160, 96, -154, 92, -184, 104, -148, 100, -134)
  ],
  claws: [
    P("fleshLo", 60, -212, 76, -214, 80, -200, 64, -196),
    P("bone", 74, -214, 102, -208, 108, -190, 94, -204, 74, -206),
    P("bone", 76, -206, 100, -190, 100, -172, 90, -188, 72, -200),
    P("bone", 70, -200, 86, -178, 80, -162, 78, -180, 66, -196)
  ],
  none: []
};

/* ── off hand ──────────────────────────────────────────────────────────── */

const OLD_OFFHANDS: Record<string, Pane[]> = {
  shield: [
    P("metal", -62, -240, -34, -248, -34, -148, -56, -170, -64, -196),
    P("metalHi", -34, -248, -8, -238, -8, -194, -16, -170, -34, -148),
    P("accent", -37, -234, -31, -234, -31, -166, -37, -166),
    P("accent", -54, -214, -16, -214, -16, -206, -54, -206)
  ],
  dagger: [
    P("accent", -46, -178, -24, -186, -22, -180, -44, -172),
    P("bladeHi", -34, -178, -24, -140, -26, -128, -42, -174)
  ],
  charm: [
    P("accent", -34, -190, -22, -170, -34, -150, -46, -170),
    P("glow", -34, -180, -28, -170, -34, -160, -40, -170)
  ],
  none: []
};


// New pieces for the later bosses, drawn in the same frame as the originals.
OLD_WEAPONS.spade = [
  P("leather", 54, -236, 64, -240, 100, -110, 90, -106),
  P("metal", 84, -120, 110, -130, 122, -80, 104, -60, 86, -76),
  P("metalHi", 98, -126, 110, -130, 122, -80, 108, -88),
  P("accentLo", 80, -124, 112, -136, 114, -128, 82, -116)
];
OLD_WEAPONS.bellhammer = [
  P("leather", 52, -240, 62, -244, 104, -96, 94, -92),
  P("accent", 76, -112, 116, -134, 130, -104, 92, -82),
  P("accentLo", 116, -134, 130, -104, 138, -110, 126, -138),
  P("accentLo", 70, -110, 80, -114, 94, -84, 86, -80)
];
OLD_OFFHANDS.book = [
  P("accentLo", -60, -206, -12, -212, -10, -166, -58, -162),
  P("bone", -56, -202, -16, -207, -15, -170, -54, -166),
  P("dark", -36, -208, -33, -208, -32, -166, -35, -166),
  P("glow", -50, -194, -40, -195, -40, -186, -50, -185)
];
OLD_OFFHANDS.lantern = [
  P("dark", -38, -186, -30, -186, -30, -168, -38, -168),
  P("metalLo", -48, -170, -20, -170, -18, -126, -50, -126),
  P("glow", -43, -164, -25, -164, -24, -132, -44, -132),
  P("metalLo", -52, -128, -16, -128, -16, -120, -52, -120)
];

/* ── assembly ──────────────────────────────────────────────────────────── */

type LimbKind = "armour" | "cloth" | "bone" | "flesh" | "leather";

const LIMB_ROLES: Record<LimbKind, [Role, Role]> = {
  armour: ["metalHi", "metal"],
  cloth: ["cloth", "clothLo"],
  bone: ["bone", "boneLo"],
  flesh: ["flesh", "fleshLo"],
  leather: ["leather", "dark"]
};

/** Limb thickness by kind: [upper arm, forearm, thigh, shin], each [top, bulge, end]. */
const THICK: Record<LimbKind, [number, number, number][]> = {
  armour: [[17, 19, 13], [14, 15, 11], [20, 21, 15], [15, 17, 12]],
  cloth: [[15, 17, 13], [12, 14, 11], [17, 18, 13], [13, 14, 10]],
  leather: [[14, 16, 11], [11, 13, 9], [17, 18, 12], [13, 14, 10]],
  flesh: [[15, 18, 11], [12, 14, 9], [18, 20, 12], [13, 15, 9]],
  bone: [[6, 4.8, 6], [5, 4, 5], [7, 5.6, 7], [6, 4.8, 6]]
};

interface Spec {
  /** Heroes: broader shoulders over a narrow waist, a smaller head. */
  heroic?: boolean;
  head: keyof typeof HEADS;
  torso: keyof typeof TORSOS;
  skirt?: string;
  cape?: string;
  arms: LimbKind;
  legs?: LimbKind;
  weapon: string;
  offhand?: string;
  pauldron?: boolean;
  /** Heirs wear the heirloom on the chest. */
  emblem?: boolean;
  swing: Figure["swing"];
  /** Limb thickness multiplier. */
  bulk?: number;
  /** Forward stoop in figure units. */
  hunch?: number;
  /** Extra stride between the feet, in figure units. */
  stride?: number;
}

/** A heavy boot or sabaton, toe forward. */
function boot(an: Pt, lit: Role, shade: Role, size = 1): Pane[] {
  const [x, y] = an;
  const s = size;
  return [
    Q(shade, [x - 14 * s, y - 10], [x + 8 * s, y - 14], [x + 14 * s, y + 2], [x - 14 * s, y + 14]),
    Q(lit, [x + 2 * s, y - 8], [x + 24 * s, y - 2], [x + 40 * s, y + 8], [x + 40 * s, y + 14], [x - 14 * s, y + 14], [x - 8 * s, y + 2])
  ];
}

const boneFoot = (an: Pt, role: Role): Pane[] => [
  Q(role, [an[0] - 8, an[1] - 6], [an[0] + 8, an[1] - 8], [an[0] + 30, an[1] + 8], [an[0] + 30, an[1] + 14], [an[0] - 8, an[1] + 14])
];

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
function boneHand(at: Pt, role: Role = "bone"): Pane[] {
  const [x, y] = at;
  return [
    Q("boneLo", [x - 9, y - 9], [x + 6, y - 11], [x + 5, y + 9], [x - 9, y + 7]),
    Q(role, [x + 5, y - 11], [x + 15, y - 7], [x + 11, y - 2], [x + 5, y - 3]),
    Q(role, [x + 5, y - 1], [x + 15, y + 2], [x + 11, y + 7], [x + 5, y + 7]),
    Q(role, [x - 4, y + 7], [x + 4, y + 9], [x + 1, y + 16], [x - 5, y + 14])
  ];
}

function hand(kind: LimbKind, at: Pt, front: boolean, bulk: number): Pane[] {
  if (kind === "bone") return boneHand(at, front ? "bone" : "boneLo");
  const [lit, shade] = kind === "armour" ? (front ? ["metalHi", "metal"] : ["metal", "metalLo"]) as [Role, Role] : (front ? ["flesh", "fleshLo"] : ["fleshLo", "fleshLo"]) as [Role, Role];
  return fist(at, lit, shade, (kind === "armour" ? 1.15 : 1) * Math.sqrt(bulk));
}

function foot(kind: LimbKind, an: Pt, front: boolean, bulk: number): Pane[] {
  if (kind === "bone") return boneFoot(an, front ? "bone" : "boneLo");
  const roles: Record<Exclude<LimbKind, "bone">, [Role, Role]> = {
    armour: front ? ["metalHi", "metal"] : ["metal", "metalLo"],
    leather: front ? ["leather", "dark"] : ["dark", "dark"],
    cloth: front ? ["leather", "dark"] : ["dark", "dark"],
    flesh: front ? ["flesh", "fleshLo"] : ["fleshLo", "fleshLo"]
  };
  const [lit, shade] = roles[kind];
  return boot(an, lit, shade, (kind === "armour" ? 1.15 : 1.05) * Math.sqrt(bulk));
}

const PAULDRON: Pane[] = [
  Q("metalHi", [16, -306], [48, -304], [64, -284], [58, -262], [32, -268], [18, -286]),
  Q("metal", [32, -268], [58, -262], [60, -250], [36, -254]),
  Q("accent", [36, -254], [60, -250], [58, -244], [38, -248]),
  Q("metalLo", [18, -286], [32, -268], [26, -262], [12, -278])
];

/** A heroic face is painted, not masked: drop the dark eye band and ember eyes that sit on bare skin. */
function painted(head: Pane[]): Pane[] {
  const skin = head.filter((p) => p.r === "flesh").map((p) => boundsOfPanes([p]));
  if (!skin.length) return head;
  return head.filter((pane) => {
    if (pane.r !== "dark" && pane.r !== "glow") return true;
    const b = boundsOfPanes([pane]);
    if (b.y1 - b.y0 > 8) return true;
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    return !skin.some((s) => cx > s.x0 && cx < s.x1 && cy > s.y0 && cy < s.y1);
  });
}

function boundsOfPanes(panes: Pane[]): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const pane of panes)
    for (let i = 0; i < pane.p.length; i += 2) {
      b.x0 = Math.min(b.x0, pane.p[i]!);
      b.x1 = Math.max(b.x1, pane.p[i]!);
      b.y0 = Math.min(b.y0, pane.p[i + 1]!);
      b.y1 = Math.max(b.y1, pane.p[i + 1]!);
    }
  return b;
}

function humanoid(spec: Spec): Figure {
  const bulk = spec.bulk ?? 1;
  const hunch = spec.hunch ?? 0;
  const stride = spec.stride ?? 0;
  const spread = 1 + (bulk - 1) * 0.55;
  // Upper body leans forward with the hunch, more the higher it is.
  const leanAt = (y: number): Pt => {
    const t = Math.min(1, Math.max(0, (-y - 188) / 118));
    return [hunch * t, hunch * 0.4 * t];
  };
  const lean = (p: Pt): Pt => {
    const d = leanAt(p[1]);
    return [p[0] + d[0], p[1] + d[1]];
  };
  // Heroic build: the chest broadens toward the shoulders (a V over the waist) and the head is smaller.
  const vee = spec.heroic ? 0.16 : 0;
  const veeAt = (y: number) => 1 + vee * Math.min(1, Math.max(0, (-y - 205) / 80));
  const bend = (panes: Pane[]): Pane[] =>
    panes.map((pane) => {
      const out: number[] = [];
      for (let i = 0; i < pane.p.length; i += 2) {
        const [x, y] = lean([4 + (pane.p[i]! - 4) * spread * veeAt(pane.p[i + 1]!), pane.p[i + 1]!]);
        out.push(x, y);
      }
      return { r: pane.r, p: out };
    });

  const neck = lean(NECK);
  const shF = lean([4 + 28 * spread * veeAt(-284), -284]);
  const shB = lean([4 - 32 * spread * veeAt(-286), -286]);
  const elF: Pt = [shF[0] + 16, shF[1] + 62];
  const haF: Pt = [elF[0] + 18, elF[1] + 44];
  const elB: Pt = [shB[0] - 16, shB[1] + 62];
  const haB: Pt = [elB[0] + 8, elB[1] + 54];
  const hip: Pt = [0, -188];
  const hpF: Pt = [15 * spread, -184];
  const hpB: Pt = [-15 * spread, -184];
  const knF: Pt = [32 + stride * 0.5, -100];
  const anF: Pt = [38 + stride, -16];
  const knB: Pt = [-30 - stride * 0.5, -100];
  const anB: Pt = [-48 - stride, -16];

  const [armLit, armShade] = LIMB_ROLES[spec.arms];
  const at = THICK[spec.arms];
  const w = (t: [number, number, number]): [number, number, number] => [t[0] * bulk, t[1] * bulk, t[2] * bulk];
  const parts: Part[] = [];
  const add = (id: PartId, parent: PartId | null, pivot: Pt, panes: Pane[]) => parts.push({ id, parent, pivot, panes });
  const knob = spec.arms === "bone";
  const held = Boolean(spec.offhand && spec.offhand !== "none" && spec.offhand !== "dagger");

  add("cape", "torso", [neck[0] - 14, neck[1] + 6], spec.cape ? shift(capeOf(spec.cape), neck[0] - NECK[0], neck[1] - NECK[1]) : []);

  const backShade: Role = spec.arms === "armour" ? "metalLo" : armShade;
  const backLit: Role = spec.arms === "armour" ? "metal" : armShade;
  add("armBU", "torso", shB, [
    ...limb(shB, elB, ...w(at[0]!), backLit, backShade),
    ...(knob ? [blob(shB, 9, 8, "boneLo")] : [])
  ]);
  add("armBF", "armBU", elB, [
    ...limb(elB, haB, ...w(at[1]!), backLit, backShade),
    ...(knob ? [blob(elB, 6, 6, "boneLo")] : []),
    ...hand(spec.arms, haB, false, bulk),
    ...(held ? [] : remap(OLD_OFFHANDS[spec.offhand ?? "none"]!, OLD_OFF, haB, 1.15))
  ]);
  // A shield, charm, book or lantern is held out toward us, in front of the body; a dagger stays tucked behind.
  add("offhand", "armBF", haB, held ? remap(OLD_OFFHANDS[spec.offhand!]!, OLD_OFF, haB, 1.15) : []);

  if (spec.legs) {
    const kind = spec.legs;
    const [lit, shade] = LIMB_ROLES[kind];
    const backL: Role = kind === "armour" ? "metal" : shade;
    const backS: Role = kind === "armour" ? "metalLo" : kind === "bone" ? "boneLo" : "dark";
    const lt = THICK[kind];
    const legBulk = kind === "bone" ? 1 : bulk;
    const lw = (t: [number, number, number]): [number, number, number] => [t[0] * legBulk, t[1] * legBulk, t[2] * legBulk];
    const kneeRole: Role = kind === "armour" ? "accent" : kind === "bone" ? "bone" : shade;
    add("legBT", null, hpB, limb(hpB, knB, ...lw(lt[2]!), backL, backS, 0.3));
    add("legBS", "legBT", knB, [
      ...limb(knB, anB, ...lw(lt[3]!), backL, backS, 0.3),
      ...foot(kind, anB, false, legBulk),
      ...(kind === "armour" || kind === "bone" ? [blob(knB, kind === "bone" ? 9 : 12, kind === "bone" ? 8 : 11, kind === "bone" ? "boneLo" : "metalLo")] : [])
    ]);
    add("legFT", null, hpF, limb(hpF, knF, ...lw(lt[2]!), lit, shade, 0.3));
    add("legFS", "legFT", knF, [
      ...limb(knF, anF, ...lw(lt[3]!), lit, shade, 0.3),
      ...foot(kind, anF, true, legBulk),
      ...(kind === "armour" || kind === "bone" ? [blob(knF, kind === "bone" ? 10 : 14, kind === "bone" ? 9 : 13, kneeRole)] : [])
    ]);
  } else {
    add("legBT", null, hpB, []);
    add("legBS", "legBT", knB, []);
    add("legFT", null, hpF, []);
    add("legFS", "legFT", knF, []);
  }

  add("pelvis", null, hip, spec.skirt ? remap(skirt(spec.skirt), [0, 0], [0, 0], spread, 1) : []);
  add("torso", null, hip, bend([...TORSOS[spec.torso]!, ...(spec.emblem ? EMBLEM : [])]));
  add("head", "torso", neck, shift(remap(spec.heroic ? painted(HEADS[spec.head]!) : HEADS[spec.head]!, [0, 0], [0, 0], spec.heroic ? 0.86 : 1), neck[0], neck[1]));

  add("weapon", "armFF", haF, remap(OLD_WEAPONS[spec.weapon]!, OLD_HAND, haF, 1.15));

  add("armFU", "torso", shF, [
    ...limb(shF, elF, ...w(at[0]!), armLit, armShade),
    ...(spec.pauldron ? shift(remap(PAULDRON, [32, -284], [32, -284], spread), shF[0] - 32, shF[1] + 284) : []),
    ...(knob ? [blob(shF, 10, 9, "bone")] : [])
  ]);
  add("armFF", "armFU", elF, [
    ...limb(elF, haF, ...w(at[1]!), armLit, armShade),
    ...(spec.arms === "armour" ? [blob(elF, 12, 11, "accent")] : knob ? [blob(elF, 7, 7, "bone")] : []),
    ...hand(spec.arms, haF, true, bulk)
  ]);

  // Back to front: the skirt and torso cover the tops of both legs.
  const order: PartId[] = ["cape", "armBU", "armBF", "legBT", "legBS", "legFT", "legFS", "pelvis", "torso", "head", "offhand", "weapon", "armFU", "armFF"];
  parts.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return { parts, height: spec.legs ? 404 : 416, floats: !spec.legs && spec.skirt !== "gown", swing: spec.swing, weapon: spec.weapon };
}

/** The final boss is not a person: a faceted heart in a cage of bone. */
function heart(): Figure {
  const parts: Part[] = [
    {
      id: "cape",
      parent: null,
      pivot: [0, -230],
      panes: [
        P("boneLo", -40, -330, -130, -400, -96, -318, -150, -270, -62, -280),
        P("boneLo", 40, -330, 140, -394, 100, -314, 156, -262, 62, -280),
        P("boneLo", -60, -200, -140, -130, -90, -160, -96, -60, -40, -150),
        P("boneLo", 60, -200, 136, -122, 90, -158, 104, -54, 38, -150),
        P("clothLo", -22, -130, -50, -8, -28, -52, -12, 0, 0, -60, 14, -6, 28, -56, 52, -14, 20, -134)
      ]
    },
    {
      id: "torso",
      parent: null,
      pivot: [0, -230],
      panes: [
        P("cloth", 0, -330, -50, -362, -94, -318, -90, -250, -30, -262),
        P("clothLo", 0, -330, 52, -366, 96, -316, 92, -248, 30, -262),
        P("clothLo", -90, -250, -30, -262, -36, -180),
        P("cloth", 92, -248, 30, -262, 38, -178),
        P("cloth", -90, -250, -36, -180, 0, -110),
        P("clothLo", 92, -248, 38, -178, 0, -110),
        P("fleshLo", -30, -262, 0, -330, 30, -262, 38, -178, 0, -110, -36, -180),
        P("dark", -34, -226, 0, -258, 36, -226, 0, -194),
        P("glow", -14, -226, 0, -248, 16, -226, 0, -204),
        P("dark", -3, -246, 4, -226, -3, -206, -9, -226)
      ]
    },
    {
      id: "head",
      parent: "torso",
      pivot: [0, -350],
      panes: [
        P("boneLo", -46, -350, -34, -408, -20, -366, 0, -430, 20, -366, 34, -408, 46, -350, 0, -334),
        P("accent", -10, -364, 0, -388, 10, -364, 0, -350)
      ]
    },
    {
      id: "armFU",
      parent: "torso",
      pivot: [80, -250],
      panes: [P("bone", 80, -270, 142, -222, 130, -204, 84, -238), P("boneLo", 142, -222, 152, -146, 126, -192, 130, -204)]
    },
    {
      id: "armBU",
      parent: "torso",
      pivot: [-80, -250],
      panes: [P("bone", -80, -270, -142, -222, -130, -204, -84, -238), P("boneLo", -142, -222, -152, -146, -126, -192, -130, -204)]
    }
  ];
  return { parts, height: 430, floats: true, swing: "claw" };
}


export interface FigureEntry {
  figure: Figure;
  /** World size relative to an adult hero. */
  scale: number;
  /** Per-figure role swaps so variants stay readable without new geometry. */
  tint?: "hero" | "bone" | "rot" | "drowned" | "spectral" | "royal" | "rival";
}

const entry = (figure: Figure, tint: FigureEntry["tint"], scale = 1): FigureEntry => ({ figure, tint, scale });

/** Give a figure its own way of standing and of dying. */
const acts = (figure: Figure, idle: IdleStyle, death?: DeathStyle, signature?: Signature): Figure => ({
  ...figure,
  idle,
  signature,
  death: death ?? (figure.floats ? "dissolve" : figure.parts.find((p) => p.id === "legFS")?.panes.some((q) => q.r === "bone" || q.r === "boneLo") ? "crumble" : "topple")
});

const skeleton: Spec = { head: "skull", torso: "ribs", skirt: "tatters", arms: "bone", legs: "bone", weapon: "bone", swing: "chop", hunch: 12 };
const ghoul: Spec = { head: "ghoul", torso: "flesh", skirt: "tatters", arms: "flesh", legs: "flesh", weapon: "claws", swing: "claw", hunch: 30, stride: 10 };

const BUILDERS: Record<string, () => FigureEntry> = {
  "hero.oathknight": () => entry(acts(humanoid({ heroic: true, head: "helm", torso: "plate", skirt: "fauld", cape: "full", arms: "armour", legs: "armour", weapon: "greatsword", pauldron: true, emblem: true, swing: "chop" }), "stately", "fall", "cleave"), "hero"),
  "hero.reaver": () => entry(acts(humanoid({ heroic: true, head: "wild", torso: "bare", skirt: "tatters", cape: "rags", arms: "flesh", legs: "leather", weapon: "axe", offhand: "dagger", emblem: true, swing: "chop", bulk: 1.18, stride: 12 }), "heavy", "fall", "combo"), "hero", 1.04),
  "hero.hexblade": () => entry(acts(humanoid({ heroic: true, head: "hood", torso: "robe", skirt: "long", cape: "short", arms: "cloth", legs: "leather", weapon: "curved", offhand: "charm", emblem: true, swing: "chop", hunch: 6 }), "caster", "fall", "hex"), "hero"),
  "hero.duelist": () => entry(acts(humanoid({ heroic: true, head: "hat", torso: "leather", skirt: "fauld", cape: "short", arms: "cloth", legs: "leather", weapon: "rapier", offhand: "dagger", emblem: true, swing: "thrust", bulk: 0.88, stride: 18 }), "nimble", "fall", "lunge"), "hero"),
  "hero.templar": () => entry(acts(humanoid({ heroic: true, head: "greathelm", torso: "tabard", skirt: "long", cape: "full", arms: "armour", legs: "armour", weapon: "mace", offhand: "shield", pauldron: true, swing: "chop", bulk: 1.1 }), "stately", "fall", "smite"), "hero", 1.02),

  "enemy.skeleton": () => entry(acts(humanoid(skeleton), "rattle"), "bone", 0.96),
  "enemy.bone_archer": () => entry(acts(humanoid({ ...skeleton, head: "hood", cape: "rags", weapon: "bow", swing: "shoot" }), "rattle"), "bone", 0.94),
  "enemy.drowned_skeleton": () => entry(acts(humanoid({ ...skeleton, cape: "rags", weapon: "curved" }), "rattle"), "drowned", 0.98),
  "enemy.ghoul": () => entry(acts(humanoid(ghoul), "feral"), "rot", 0.9),
  "enemy.plague_ghoul": () => entry(acts(humanoid({ ...ghoul, cape: "rags", bulk: 1.15 }), "feral"), "rot", 0.96),
  "enemy.drowned_ghoul": () => entry(acts(humanoid({ ...ghoul, bulk: 1.25 }), "feral"), "drowned", 0.96),
  "enemy.wraith": () => entry(acts(humanoid({ head: "hood", torso: "robe", skirt: "shroud", cape: "rags", arms: "cloth", weapon: "scythe", swing: "chop", hunch: 10 }), "drift"), "spectral", 0.98),
  "enemy.siren": () => entry(acts(humanoid({ head: "siren", torso: "robe", skirt: "shroud", arms: "flesh", weapon: "claws", swing: "cast", bulk: 0.8 }), "drift"), "drowned", 0.98),
  "enemy.bone_knight": () => entry(acts(humanoid({ head: "greathelm", torso: "plate", skirt: "tatters", cape: "rags", arms: "armour", legs: "bone", weapon: "bone", offhand: "shield", pauldron: true, swing: "chop", bulk: 1.15 }), "heavy", "crumble"), "bone", 1.1),
  "enemy.barnacle_brute": () => entry(acts(humanoid({ head: "barnacle", torso: "brute", skirt: "tatters", arms: "flesh", legs: "flesh", weapon: "anchor", swing: "chop", bulk: 1.6, hunch: 14, stride: 10 }), "heavy"), "drowned", 1.18),
  "enemy.morrow_rival": () => entry(acts(humanoid({ head: "helm", torso: "plate", skirt: "fauld", cape: "full", arms: "armour", legs: "armour", weapon: "curved", offhand: "dagger", pauldron: true, swing: "chop" }), "nimble"), "rival", 1.04),

  "boss.ossuary_king": () => entry(acts(humanoid({ head: "crownSkull", torso: "king", skirt: "gown", cape: "mantle", arms: "bone", weapon: "sceptre", swing: "cast", bulk: 1.3 }), "regal", "kneel"), "royal", 1.34),
  "boss.drowned_abbess": () => entry(acts(humanoid({ head: "veil", torso: "robe", skirt: "gown", cape: "full", arms: "cloth", weapon: "censer", swing: "cast" }), "regal", "kneel"), "drowned", 1.36),
  "boss.hollow_father": () => entry(acts(humanoid({ head: "cowl", torso: "hollow", skirt: "gown", cape: "mantle", arms: "cloth", weapon: "sceptre", offhand: "charm", swing: "cast", bulk: 1.2 }), "drift", "kneel"), "spectral", 1.42),
  // Age 2: a bell-ringer with a bronze bell for a helm and a hammer to ring it.
  "boss.bellwright": () => entry(acts(humanoid({ head: "bell", torso: "robe", skirt: "gown", cape: "mantle", arms: "armour", weapon: "bellhammer", swing: "chop", bulk: 1.35 }), "heavy", "kneel"), "royal", 1.4),
  // Age 3: a cantor in ash, censer swinging, hymnal open.
  "boss.ashen_cantor": () => entry(acts(humanoid({ head: "cowl", torso: "robe", skirt: "shroud", cape: "rags", arms: "cloth", weapon: "censer", offhand: "book", swing: "cast", bulk: 1.25, hunch: 10 }), "caster", "kneel"), "rot", 1.4),
  // Age 4: a gravedigger with spade and lantern.
  "boss.gravedigger": () => entry(acts(humanoid({ head: "hat", torso: "leather", skirt: "tatters", arms: "flesh", legs: "leather", weapon: "spade", offhand: "lantern", swing: "chop", bulk: 1.4, hunch: 18, stride: 8 }), "heavy", "kneel"), "rot", 1.3),
  // Age 5: the first heir, crowned in light, still wearing the heirloom.
  "boss.first_bearer": () => entry(acts(humanoid({ head: "crownHelm", torso: "plate", skirt: "fauld", cape: "full", arms: "armour", legs: "armour", weapon: "greatsword", pauldron: true, emblem: true, swing: "chop", bulk: 1.3 }), "regal", "kneel"), "spectral", 1.45),
  "boss.heart_of_crypt": () => entry(acts(heart(), "drift", "dissolve"), "royal", 1.34)
};

const cache = new Map<string, FigureEntry>();

export function figureFor(spriteKey: string): FigureEntry {
  let found = cache.get(spriteKey);
  if (!found) {
    const build = BUILDERS[spriteKey] ?? (spriteKey.startsWith("enemy.") ? BUILDERS["enemy.morrow_rival"]! : BUILDERS["hero.oathknight"]!);
    found = build();
    const bones = paintedJoints(spriteKey);
    if (bones) {
      const f = found.figure;
      found = { ...found, figure: { ...f, parts: f.parts.map((p) => (bones[p.id] ? { ...p, pivot: bones[p.id]! } : p)) } };
    }
    const damp = paintedDamp(spriteKey);
    const hang = paintedHang(spriteKey);
    if (damp || hang) found = { ...found, figure: { ...found.figure, damp, hang } };
    cache.set(spriteKey, found);
  }
  return found;
}

export const FIGURE_KEYS = Object.keys(BUILDERS);
