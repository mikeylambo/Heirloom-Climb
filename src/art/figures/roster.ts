import type { Figure, Pane, Part, PartId, Role } from "./rig";

type Pt = [number, number];

const P = (r: Role, ...p: number[]): Pane => ({ r, p });
const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** A tapered limb split lengthwise into a lit and a shaded facet. */
function limb(a: Pt, b: Pt, wa: number, wb: number, lit: Role, shade: Role): Pane[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = dy / len;
  const ny = -dx / len;
  const a1: Pt = [a[0] + nx * wa, a[1] + ny * wa];
  const a2: Pt = [a[0] - nx * wa, a[1] - ny * wa];
  const b1: Pt = [b[0] + nx * wb, b[1] + ny * wb];
  const b2: Pt = [b[0] - nx * wb, b[1] - ny * wb];
  return [P(lit, ...a1, ...b1, ...b, ...a), P(shade, ...a, ...b, ...b2, ...a2)];
}

/** Rest-pose joints for an adult of about 7.5 heads. */
const J = {
  hip: [0, -202] as Pt,
  neck: [6, -318] as Pt,
  shF: [24, -300] as Pt,
  elF: [38, -240] as Pt,
  haF: [66, -206] as Pt,
  shB: [-22, -302] as Pt,
  elB: [-40, -244] as Pt,
  haB: [-34, -186] as Pt,
  hpF: [13, -200] as Pt,
  knF: [28, -108] as Pt,
  anF: [36, -14] as Pt,
  hpB: [-13, -200] as Pt,
  knB: [-30, -108] as Pt,
  anB: [-46, -14] as Pt
};

/* ── heads (neck at 6,-318) ───────────────────────────────────────────── */

const HEADS: Record<string, Pane[]> = {
  helm: [
    P("accent", 4, -372, -10, -392, -40, -388, -58, -366, -34, -372, -18, -360, -8, -346),
    P("metal", 8, -378, -10, -372, -17, -354, -14, -334, 8, -334),
    P("metalHi", 8, -378, 24, -372, 31, -352, 8, -350),
    P("dark", 4, -352, 31, -352, 30, -343, 6, -342),
    P("metalHi", 6, -342, 30, -343, 22, -320, 8, -314),
    P("metalLo", -14, -334, 6, -342, 8, -314, -8, -320),
    P("glow", 17, -349.5, 28, -350, 27, -345.5, 18, -345)
  ],
  greathelm: [
    P("metal", -12, -376, 8, -382, 8, -316, -10, -320),
    P("metalHi", 8, -382, 28, -374, 28, -320, 8, -316),
    P("dark", -4, -354, 27, -353, 27, -346, -4, -347),
    P("accent", 12, -378, 18, -377, 18, -322, 12, -321),
    P("accentLo", -12, -376, 8, -388, 28, -374, 8, -382),
    P("glow", 20, -352, 27, -352, 27, -348, 20, -348)
  ],
  hood: [
    P("clothLo", 2, -392, -22, -366, -22, -326, -2, -312, 4, -350),
    P("cloth", 2, -392, 28, -376, 36, -344, 22, -318, 14, -350, 4, -366),
    P("dark", 4, -366, 24, -356, 26, -330, 14, -318, 0, -322, -2, -350),
    P("glow", 12, -346, 21, -348, 19, -342),
    P("accent", -2, -318, 22, -320, 14, -308)
  ],
  hat: [
    P("accent", -6, -372, -30, -400, -62, -396, -40, -390, -24, -370),
    P("flesh", -6, -358, 18, -358, 24, -340, 14, -322, -4, -328),
    P("clothLo", -34, -356, 4, -368, 46, -352, 38, -347, 4, -356, -26, -350),
    P("cloth", -12, -361, -6, -384, 18, -382, 22, -362, 4, -368),
    P("dark", 6, -350, 22, -349, 21, -343, 8, -343),
    P("fleshLo", -4, -328, 14, -322, 6, -312)
  ],
  wild: [
    P("leather", -4, -374, -34, -352, -26, -340, -40, -316, -14, -322, -4, -344),
    P("bone", -6, -362, -28, -384, -22, -404, -16, -384, 4, -374),
    P("bone", 20, -366, 44, -380, 46, -404, 36, -386, 18, -378),
    P("metal", -8, -366, 8, -380, 8, -354, -8, -350),
    P("metalHi", 8, -380, 24, -366, 26, -354, 8, -354),
    P("flesh", -6, -350, 26, -354, 24, -330, 10, -320, -4, -330),
    P("dark", 8, -347, 25, -350, 24, -342, 10, -341),
    P("leather", -4, -330, 24, -330, 12, -304)
  ],
  skull: [
    P("bone", 6, -374, -10, -366, -14, -346, -6, -334, 8, -336),
    P("boneLo", 6, -374, 24, -366, 28, -346, 20, -334, 8, -336),
    P("dark", -4, -354, 8, -350, 5, -340, -3, -342),
    P("dark", 14, -350, 25, -354, 23, -342, 16, -340),
    P("glow", 17, -348, 22, -349, 20, -344),
    P("bone", 0, -332, 22, -332, 18, -318, 6, -316),
    P("dark", 4, -329, 20, -329, 19, -325, 5, -325)
  ],
  ghoul: [
    P("flesh", -14, -348, 6, -368, 22, -354, 16, -336, -6, -330),
    P("fleshLo", 22, -354, 46, -336, 40, -326, 14, -334),
    P("dark", 10, -334, 40, -326, 34, -316, 8, -322),
    P("fleshLo", 8, -322, 34, -316, 24, -304, 6, -310),
    P("bone", 18, -330, 22, -322, 25, -329),
    P("bone", 28, -328, 31, -320, 34, -326),
    P("glow", 16, -348, 24, -346, 18, -342),
    P("fleshLo", -10, -346, -30, -368, -6, -362)
  ],
  veil: [
    P("clothLo", 6, -396, -22, -372, -34, -296, -8, -318),
    P("cloth", 6, -396, 28, -374, 40, -300, 20, -322),
    P("bone", 0, -364, 18, -362, 20, -336, 10, -322, -2, -336),
    P("dark", 0, -352, 19, -351, 18, -344, 1, -345),
    P("glow", 12, -350, 17, -349.5, 15, -346),
    P("accent", -26, -386, 6, -414, 40, -386, 32, -382, 6, -402, -18, -382)
  ],
  cowl: [
    P("clothLo", 6, -412, -24, -368, -28, -310, -4, -322, 2, -366),
    P("cloth", 6, -412, 32, -368, 36, -308, 14, -322, 10, -366),
    P("dark", 2, -366, 10, -366, 16, -322, 6, -306, -4, -322),
    P("glow", 6, -350, 13, -343, 6, -336, -1, -343),
    P("accent", -26, -318, 6, -300, 34, -318, 6, -310)
  ],
  crownSkull: [
    P("accent", -16, -368, -24, -412, -6, -386, 6, -420, 18, -386, 36, -412, 30, -366, 6, -374),
    P("bone", 6, -374, -12, -364, -14, -344, -4, -334, 8, -336),
    P("boneLo", 6, -374, 26, -364, 28, -344, 20, -334, 8, -336),
    P("dark", -4, -356, 8, -350, 4, -340, -4, -342),
    P("dark", 14, -350, 26, -356, 24, -342, 16, -340),
    P("glow", -1, -349, 5, -347, 2, -343),
    P("glow", 17, -348, 23, -350, 20, -344),
    P("bone", -2, -332, 22, -332, 18, -312, 6, -308),
    P("dark", 2, -327, 20, -327, 19, -322, 3, -322)
  ],
  barnacle: [
    P("metalLo", -20, -330, -16, -366, 8, -380, 8, -322),
    P("metal", 8, -380, 30, -366, 32, -330, 8, -322),
    P("dark", -4, -354, 28, -354, 28, -340, -4, -340),
    P("glow", 6, -350, 20, -350, 13, -343),
    P("bone", -16, -366, -26, -378, -10, -382, -4, -372),
    P("bone", 24, -372, 34, -386, 40, -370, 30, -364)
  ],
  siren: [
    P("clothLo", 4, -378, -26, -364, -48, -300, -30, -310, -36, -262, -10, -318, -6, -350),
    P("cloth", 4, -378, 28, -364, 32, -330, 18, -300, 20, -346),
    P("flesh", -4, -362, 22, -358, 24, -336, 12, -320, -2, -332),
    P("dark", 2, -350, 22, -349, 20, -343, 4, -343),
    P("glow", 14, -348, 20, -348, 17, -344),
    P("dark", 8, -332, 18, -332, 13, -324),
    P("accent", -6, -366, 4, -384, 14, -366, 4, -372)
  ]
};

/* ── torsos (hip at 0,-202; shoulders around -300) ─────────────────────── */

const TORSOS: Record<string, Pane[]> = {
  plate: [
    P("metal", -27, -306, 4, -318, 4, -240, -20, -232),
    P("metalHi", 4, -318, 30, -304, 24, -240, 4, -240),
    P("metalLo", -20, -232, 4, -240, 24, -240, 17, -206, -16, -206),
    P("accent", 4, -296, 13, -280, 4, -258, -5, -280),
    P("accentLo", -17, -214, 18, -214, 17, -204, -16, -204)
  ],
  tabard: [
    P("metal", -28, -306, 4, -318, 4, -206, -18, -206),
    P("metalHi", 4, -318, 31, -304, 19, -206, 4, -206),
    P("cloth", -14, -310, 22, -310, 18, -206, -12, -206),
    P("accent", 1, -296, 9, -296, 9, -228, 1, -228),
    P("accent", -9, -278, 20, -278, 20, -268, -9, -268),
    P("leather", -18, -214, 19, -214, 18, -202, -17, -202)
  ],
  leather: [
    P("leather", -24, -302, 4, -314, 4, -204, -16, -204),
    P("dark", 4, -314, 26, -300, 17, -204, 4, -204),
    P("cloth", -24, -302, -14, -306, 18, -226, 14, -212),
    P("accent", -17, -216, 18, -216, 17, -206, -16, -206),
    P("accent", 2, -226, 10, -216, 2, -208, -6, -216)
  ],
  bare: [
    P("flesh", -30, -306, 4, -316, 4, -240, -20, -234),
    P("fleshLo", 4, -316, 34, -304, 24, -240, 4, -240),
    P("fleshLo", -20, -234, 4, -240, 4, -206, -16, -206),
    P("flesh", 4, -240, 24, -240, 17, -206, 4, -206),
    P("leather", -30, -306, -18, -310, 20, -214, 8, -208),
    P("metal", -34, -316, -6, -326, -8, -296, -36, -290),
    P("accentLo", -18, -216, 19, -216, 18, -202, -17, -202)
  ],
  ribs: [
    P("boneLo", -4, -314, 8, -314, 6, -206, -2, -206),
    P("bone", -4, -304, -28, -296, -27, -280, -4, -290),
    P("bone", 8, -304, 32, -296, 31, -280, 8, -290),
    P("boneLo", -4, -282, -24, -274, -21, -260, -4, -268),
    P("boneLo", 8, -282, 28, -274, 25, -260, 8, -268),
    P("bone", -4, -260, -18, -253, -14, -240, -4, -247),
    P("bone", 8, -260, 22, -253, 18, -240, 8, -247),
    P("bone", -20, -214, 2, -206, 22, -214, 14, -196, 2, -202, -12, -196)
  ],
  flesh: [
    P("flesh", -32, -300, -4, -322, 6, -250, -16, -234),
    P("fleshLo", -4, -322, 30, -306, 20, -250, 6, -250),
    P("fleshLo", -16, -234, 6, -250, 4, -204, -14, -204),
    P("flesh", 6, -250, 20, -250, 14, -204, 4, -204),
    P("dark", -2, -268, 12, -262, 4, -246),
    P("leather", -16, -216, 16, -216, 18, -198, -18, -198)
  ],
  robe: [
    P("clothLo", -28, -304, 4, -318, 4, -204, -18, -204),
    P("cloth", 4, -318, 30, -302, 20, -204, 4, -204),
    P("accent", -2, -314, 12, -314, 7, -206, 3, -206),
    P("glow", 5, -276, 13, -264, 5, -250, -3, -264)
  ],
  hollow: [
    P("cloth", -32, -304, 4, -320, 4, -298, -18, -266, 4, -232, 4, -204, -18, -204),
    P("clothLo", 4, -320, 34, -302, 22, -204, 4, -204, 4, -232, 24, -266, 4, -298),
    P("dark", 4, -298, 24, -266, 4, -232, -18, -266),
    P("glow", 4, -280, 14, -266, 4, -250, -6, -266),
    P("accent", -34, -308, 4, -324, 36, -306, 4, -312)
  ],
  king: [
    P("boneLo", -4, -314, 8, -314, 6, -206, -2, -206),
    P("bone", -4, -304, -28, -296, -27, -278, -4, -290),
    P("bone", 8, -304, 32, -296, 31, -278, 8, -290),
    P("boneLo", -4, -280, -24, -270, -20, -254, -4, -264),
    P("boneLo", 8, -280, 28, -270, 24, -254, 8, -264),
    P("glow", 2, -276, 12, -260, 2, -240, -8, -260),
    P("accent", 2, -318, -44, -322, -66, -280, -36, -286, -28, -264, -10, -304),
    P("accentLo", 2, -318, 46, -322, 70, -280, 40, -286, 32, -264, 14, -304),
    P("accent", -22, -218, 2, -208, 26, -218, 16, -196, 2, -204, -14, -196)
  ],
  brute: [
    P("metalLo", -56, -308, -8, -338, 0, -232, -34, -218),
    P("metal", -8, -338, 48, -312, 32, -222, 0, -232),
    P("leather", -34, -222, 32, -226, 24, -196, -26, -196),
    P("bone", -44, -300, -30, -312, -24, -294, -38, -286),
    P("bone", 20, -296, 36, -304, 40, -284, 26, -278),
    P("bone", -6, -262, 8, -268, 10, -250, -4, -246),
    P("accent", -28, -218, 28, -220, 26, -206, -24, -206)
  ]
};

/* ── hanging cloth below the belt ──────────────────────────────────────── */

const SKIRTS: Record<string, Pane[]> = {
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

const CAPES: Record<string, Pane[]> = {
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

const WEAPONS: Record<string, Pane[]> = {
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

const OFFHANDS: Record<string, Pane[]> = {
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

/* ── assembly ──────────────────────────────────────────────────────────── */

type LimbKind = "armour" | "cloth" | "bone" | "flesh" | "leather";

const LIMB_ROLES: Record<LimbKind, [Role, Role]> = {
  armour: ["metalHi", "metal"],
  cloth: ["cloth", "clothLo"],
  bone: ["bone", "boneLo"],
  flesh: ["flesh", "fleshLo"],
  leather: ["leather", "dark"]
};

interface Spec {
  head: keyof typeof HEADS;
  torso: keyof typeof TORSOS;
  skirt?: keyof typeof SKIRTS;
  cape?: keyof typeof CAPES;
  arms: LimbKind;
  legs?: LimbKind;
  weapon: keyof typeof WEAPONS;
  offhand?: keyof typeof OFFHANDS;
  pauldron?: boolean;
  swing: Figure["swing"];
  /** Limb thickness multiplier. */
  bulk?: number;
  /** Forward stoop in figure units. */
  hunch?: number;
}

function shift(panes: Pane[], dx: number, dy: number): Pane[] {
  return panes.map((pane) => ({ r: pane.r, p: pane.p.map((v, i) => v + (i % 2 === 0 ? dx : dy)) }));
}

function humanoid(spec: Spec): Figure {
  const bulk = (spec.bulk ?? 1) * 1.22;
  const hunch = spec.hunch ?? 0;
  const w = (n: number) => n * bulk;
  const up: Pt = [hunch, hunch * 0.55];
  const at = (p: Pt): Pt => [p[0] + up[0], p[1] + up[1]];
  const [armLit, armShade] = LIMB_ROLES[spec.arms];
  const parts: Part[] = [];
  const add = (id: PartId, parent: PartId | null, pivot: Pt, panes: Pane[]) => parts.push({ id, parent, pivot, panes });
  const thin = spec.arms === "bone" ? 0.62 : 1;

  add("cape", "torso", at([-8, -306]), spec.cape ? shift(CAPES[spec.cape]!, up[0], up[1]) : []);

  add("armBU", "torso", at(J.shB), limb(at(J.shB), at(J.elB), w(11) * thin, w(8) * thin, armShade, armShade));
  add("armBF", "armBU", at(J.elB), [
    ...limb(at(J.elB), at(J.haB), w(8.5) * thin, w(6.5) * thin, armShade, armShade),
    ...shift(OFFHANDS[spec.offhand ?? "none"]!, up[0], up[1])
  ]);

  if (spec.legs) {
    const [lit, shade] = LIMB_ROLES[spec.legs];
    const t = spec.legs === "bone" ? 0.55 : 1;
    const foot = (a: Pt, role: Role): Pane => P(role, a[0] - 8 * t, a[1] - 2, a[0] + 6 * t, a[1] - 4, a[0] + 30, a[1] + 14, a[0] - 10 * t, a[1] + 14);
    add("legBT", null, J.hpB, limb(J.hpB, J.knB, w(14) * t, w(9) * t, shade, shade));
    add("legBS", "legBT", J.knB, [...limb(J.knB, J.anB, w(10) * t, w(7) * t, shade, "dark"), foot(J.anB, shade)]);
    add("legFT", null, J.hpF, limb(J.hpF, J.knF, w(15) * t, w(10) * t, lit, shade));
    add("legFS", "legFT", J.knF, [
      ...limb(J.knF, J.anF, w(11) * t, w(7.5) * t, lit, shade),
      foot(J.anF, shade),
      P(spec.legs === "armour" ? "accent" : shade, J.knF[0] - 9, J.knF[1], J.knF[0], J.knF[1] - 11, J.knF[0] + 10, J.knF[1], J.knF[0], J.knF[1] + 9)
    ]);
  }

  add("pelvis", null, J.hip, spec.skirt ? SKIRTS[spec.skirt]! : []);
  add("torso", null, J.hip, shift(TORSOS[spec.torso]!, up[0] * 0.5, up[1] * 0.5));
  add("head", "torso", at(J.neck), shift(HEADS[spec.head]!, up[0], up[1]));

  add("weapon", "armFF", at(J.haF), shift(WEAPONS[spec.weapon]!, up[0], up[1]));

  const pauldron: Pane[] = spec.pauldron
    ? shift(
        [
          P("metalHi", 6, -318, 34, -314, 44, -292, 24, -280, 10, -292),
          P("accent", 22, -286, 44, -294, 44, -288, 24, -278)
        ],
        up[0],
        up[1]
      )
    : [];
  add("armFU", "torso", at(J.shF), [...limb(at(J.shF), at(J.elF), w(12) * thin, w(8.5) * thin, armLit, armShade), ...pauldron]);
  const hand = at(J.haF);
  add("armFF", "armFU", at(J.elF), [
    ...limb(at(J.elF), hand, w(9) * thin, w(7) * thin, armLit, armShade),
    P(armShade, hand[0] - 8, hand[1] - 6, hand[0] + 5, hand[1] - 9, hand[0] + 9, hand[1] + 4, hand[0] - 4, hand[1] + 8)
  ]);

  return { parts, height: spec.legs ? 396 : 410, floats: !spec.legs && spec.skirt !== "gown", swing: spec.swing };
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

const skeleton: Spec = { head: "skull", torso: "ribs", skirt: "tatters", arms: "bone", legs: "bone", weapon: "bone", swing: "chop" };
const ghoul: Spec = { head: "ghoul", torso: "flesh", skirt: "tatters", arms: "flesh", legs: "flesh", weapon: "claws", swing: "claw", hunch: 26 };

const BUILDERS: Record<string, () => FigureEntry> = {
  "hero.oathknight": () => entry(humanoid({ head: "helm", torso: "plate", skirt: "fauld", cape: "full", arms: "armour", legs: "armour", weapon: "greatsword", pauldron: true, swing: "chop" }), "hero"),
  "hero.reaver": () => entry(humanoid({ head: "wild", torso: "bare", skirt: "tatters", cape: "rags", arms: "flesh", legs: "leather", weapon: "axe", offhand: "dagger", swing: "chop", bulk: 1.18 }), "hero", 1.04),
  "hero.hexblade": () => entry(humanoid({ head: "hood", torso: "robe", skirt: "long", cape: "short", arms: "cloth", legs: "leather", weapon: "curved", offhand: "charm", swing: "chop" }), "hero"),
  "hero.duelist": () => entry(humanoid({ head: "hat", torso: "leather", skirt: "fauld", cape: "short", arms: "cloth", legs: "leather", weapon: "rapier", offhand: "dagger", swing: "thrust", bulk: 0.88 }), "hero"),
  "hero.templar": () => entry(humanoid({ head: "greathelm", torso: "tabard", skirt: "long", cape: "full", arms: "armour", legs: "armour", weapon: "mace", offhand: "shield", pauldron: true, swing: "chop", bulk: 1.1 }), "hero", 1.02),

  "enemy.skeleton": () => entry(humanoid(skeleton), "bone", 0.96),
  "enemy.bone_archer": () => entry(humanoid({ ...skeleton, head: "hood", cape: "rags", weapon: "bow", swing: "thrust" }), "bone", 0.94),
  "enemy.drowned_skeleton": () => entry(humanoid({ ...skeleton, cape: "rags", weapon: "curved" }), "drowned", 0.98),
  "enemy.ghoul": () => entry(humanoid(ghoul), "rot", 0.9),
  "enemy.plague_ghoul": () => entry(humanoid({ ...ghoul, cape: "rags", bulk: 1.15 }), "rot", 0.96),
  "enemy.drowned_ghoul": () => entry(humanoid({ ...ghoul, bulk: 1.25 }), "drowned", 0.96),
  "enemy.wraith": () => entry(humanoid({ head: "hood", torso: "robe", skirt: "shroud", cape: "rags", arms: "cloth", weapon: "scythe", swing: "chop" }), "spectral", 0.98),
  "enemy.siren": () => entry(humanoid({ head: "siren", torso: "robe", skirt: "shroud", arms: "flesh", weapon: "claws", swing: "cast", bulk: 0.8 }), "drowned", 0.98),
  "enemy.bone_knight": () => entry(humanoid({ head: "greathelm", torso: "plate", skirt: "tatters", cape: "rags", arms: "armour", legs: "bone", weapon: "bone", offhand: "shield", pauldron: true, swing: "chop", bulk: 1.15 }), "bone", 1.1),
  "enemy.barnacle_brute": () => entry(humanoid({ head: "barnacle", torso: "brute", skirt: "tatters", arms: "flesh", legs: "flesh", weapon: "anchor", swing: "chop", bulk: 1.75 }), "drowned", 1.18),
  "enemy.morrow_rival": () => entry(humanoid({ head: "helm", torso: "plate", skirt: "fauld", cape: "full", arms: "armour", legs: "armour", weapon: "curved", offhand: "dagger", pauldron: true, swing: "chop" }), "rival", 1.04),

  "boss.ossuary_king": () => entry(humanoid({ head: "crownSkull", torso: "king", skirt: "long", cape: "mantle", arms: "bone", legs: "bone", weapon: "sceptre", swing: "cast", bulk: 1.3 }), "royal", 1.34),
  "boss.drowned_abbess": () => entry(humanoid({ head: "veil", torso: "robe", skirt: "gown", cape: "full", arms: "cloth", weapon: "censer", swing: "cast" }), "drowned", 1.36),
  "boss.hollow_father": () => entry(humanoid({ head: "cowl", torso: "hollow", skirt: "gown", cape: "mantle", arms: "cloth", weapon: "sceptre", offhand: "charm", swing: "cast", bulk: 1.2 }), "spectral", 1.42),
  // Age 2. A bell-ringer built from existing parts: a great helm for the bell, a mace for the clapper.
  "boss.bellwright": () => entry(humanoid({ head: "greathelm", torso: "robe", skirt: "gown", cape: "mantle", arms: "armour", legs: "armour", weapon: "mace", swing: "chop", bulk: 1.35 }), "royal", 1.4),
  // Ages 3 to 5, all from existing parts: a hooded cantor with a scythe, a gravedigger in a wide hat, and the first bearer in the heirs' own plate.
  "boss.ashen_cantor": () => entry(humanoid({ head: "cowl", torso: "robe", skirt: "shroud", cape: "rags", arms: "cloth", weapon: "scythe", offhand: "charm", swing: "cast", bulk: 1.25 }), "rot", 1.4),
  "boss.gravedigger": () => entry(humanoid({ head: "hat", torso: "leather", skirt: "tatters", arms: "flesh", legs: "flesh", weapon: "axe", swing: "chop", bulk: 1.4 }), "rot", 1.3),
  "boss.first_bearer": () => entry(humanoid({ head: "helm", torso: "plate", skirt: "fauld", cape: "full", arms: "armour", legs: "armour", weapon: "greatsword", pauldron: true, swing: "chop", bulk: 1.3 }), "spectral", 1.45),
  "boss.heart_of_crypt": () => entry(heart(), "royal", 1.34)
};

const cache = new Map<string, FigureEntry>();

export function figureFor(spriteKey: string): FigureEntry {
  let found = cache.get(spriteKey);
  if (!found) {
    const build = BUILDERS[spriteKey] ?? (spriteKey.startsWith("enemy.") ? BUILDERS["enemy.morrow_rival"]! : BUILDERS["hero.oathknight"]!);
    found = build();
    cache.set(spriteKey, found);
  }
  return found;
}

export const FIGURE_KEYS = Object.keys(BUILDERS);
