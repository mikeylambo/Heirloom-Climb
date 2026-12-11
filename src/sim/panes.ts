import type { ClassId, Pane, PaneId, PaneKind, Tier } from "./types";

export const WINDOW_SIZE = 5;

export interface PaneDef {
  id: PaneId;
  kind: PaneKind;
  name: string;
  /** What a player reads when choosing. Eight words at most. */
  line: string;
  /** Cursed panes only: what can go wrong. */
  price?: string;
}

const def = (id: PaneId, kind: PaneKind, name: string, line: string, price?: string): PaneDef => ({ id, kind, name, line, price });

export const PANES: Record<PaneId, PaneDef> = {
  keen: def("keen", "forged", "Keen", "Crits on unhurt foes strike twice."),
  barbed: def("barbed", "forged", "Barbed", "Wounds you take cut back."),
  leech: def("leech", "forged", "Leech", "Hurt, your strikes heal you."),
  ward: def("ward", "forged", "Ward", "Blocks each foe's first hits."),
  cleave: def("cleave", "forged", "Cleave", "Strikes spill onto two other foes."),
  firstblood: def("firstblood", "forged", "First Blood", "Your first blow on a foe doubles."),
  headsman: def("headsman", "forged", "Headsman", "Hits wounded foes far harder."),
  flurry: def("flurry", "forged", "Flurry", "Every third strike lands twice."),
  crown: def("crown", "earned", "Bone Crown", "Each kill raises a shield."),
  tear: def("tear", "earned", "Abbess's Tear", "Once a fight, recover from near death."),
  hollow: def("hollow", "earned", "Hollow Eye", "Ignore armour. Foes cannot heal."),
  heart: def("heart", "earned", "Crypt Heart", "Strike harder and faster."),
  thirst: def("thirst", "cursed", "Blood Thirst", "Strike far harder.", "May bite you."),
  frenzy: def("frenzy", "cursed", "Frenzy", "Strike far faster.", "Blows on you may land harder."),
  pyre: def("pyre", "cursed", "Pyre", "Your strikes set foes alight.", "Healing may fail."),
  deathless: def("deathless", "cursed", "Deathless", "Survive one killing blow.", "Next fight after rising starts wounded.")
};

export const FORGED_IDS = Object.values(PANES).filter((p) => p.kind === "forged").map((p) => p.id);
export const CURSED_IDS = Object.values(PANES).filter((p) => p.kind === "cursed").map((p) => p.id);

/** Deeper panes are stronger: ×1, ×1.5, ×2. */
export const depth = (tier: number): number => 1 + (tier - 1) * 0.5;

/** Every pane's numbers live here so the rules and the inspect text cannot drift apart. */
export const POWER = {
  keen: (t: number) => 1.5 * depth(t),
  barbed: (t: number, c?: ClassId) => 0.25 * depth(t) * (c === "oathknight" ? 1.7 : 1),
  leech: (t: number, c?: ClassId) => 0.09 * depth(t) * (c === "reaver" ? 1.5 : 1),
  ward: (t: number, c?: ClassId) => Math.ceil(t / 2) + (c === "oathknight" ? 1 : 0),
  cleave: (t: number) => 0.42 * depth(t),
  firstblood: (t: number) => 1 * depth(t),
  headsman: (t: number) => 1 * depth(t),
  flurry: (t: number) => 0.8 * depth(t),
  crown: (t: number) => 0.35 * depth(t),
  tear: (t: number) => 0.55 * depth(t),
  hollow: (t: number) => 0.15 * depth(t),
  heart: (t: number) => 0.25 * depth(t),
  thirst: (t: number) => 0.4 * depth(t),
  frenzy: (t: number) => 0.45 * depth(t),
  pyre: (t: number) => 0.13 * depth(t),
  deathless: (t: number) => 0.4 * depth(t)
} as const;

/** What each curse takes when its price lands. */
export const PRICE = {
  thirst: (t: number) => 0.03 * depth(t),
  frenzy: (t: number) => 0.3 * depth(t),
  deathless: (t: number) => 0.18 * depth(t)
} as const;

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The exact numbers, shown only when a pane is inspected. */
export function paneDetail(pane: Pane, classId?: ClassId): string {
  const t = pane.tier;
  switch (pane.id) {
    case "keen": return `Above half health, second strike for ${pct(POWER.keen(t))}.`;
    case "barbed": return `Returns ${pct(POWER.barbed(t, classId))} of each wound.`;
    case "leech": return `Below 85% health, heals ${pct(POWER.leech(t, classId))} of damage dealt.`;
    case "ward": return `Blocks ${POWER.ward(t, classId)} hits from each foe.`;
    case "cleave": return `${pct(POWER.cleave(t))} to two other foes.`;
    case "firstblood": return `First blow +${pct(POWER.firstblood(t))}.`;
    case "headsman": return `+${pct(POWER.headsman(t))} to foes below 40%.`;
    case "flurry": return `Extra strike for ${pct(POWER.flurry(t))}.`;
    case "crown": return `Shield of ${pct(POWER.crown(t))} health per kill.`;
    case "tear": return `Below 30%, heals ${pct(POWER.tear(t))}.`;
    case "hollow": return `No armour, no healing. +${pct(POWER.hollow(t))} damage.`;
    case "heart": return `+${pct(POWER.heart(t))} attack and speed.`;
    case "thirst": return `+${pct(POWER.thirst(t))} damage. A bite costs ${pct(PRICE.thirst(t))}.`;
    case "frenzy": return `+${pct(POWER.frenzy(t))} speed. A bite adds ${pct(PRICE.frenzy(t))}.`;
    case "pyre": return `Burns for ${pct(POWER.pyre(t))} attack, stacks thrice.`;
    case "deathless": return `Rise at ${pct(POWER.deathless(t))}. A bite costs ${pct(PRICE.deathless(t))}.`;
  }
}
