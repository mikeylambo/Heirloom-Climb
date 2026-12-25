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
  leech: def("leech", "forged", "Leech", "Your strikes heal you while hurt."),
  ward: def("ward", "forged", "Ward", "Blocks the first hits of a fight."),
  cleave: def("cleave", "forged", "Cleave", "Strikes spill onto every other foe."),
  firstblood: def("firstblood", "forged", "First Blood", "Your first blow on each foe hits harder."),
  headsman: def("headsman", "forged", "Headsman", "Hits wounded foes far harder."),
  flurry: def("flurry", "forged", "Flurry", "Every third strike lands twice."),
  // Panes that read the window: they are only as good as what is around them.
  young: def("young", "forged", "Young Glass", "Faster for every pane not yet deepened."),
  kindred: def("kindred", "forged", "Kindred", "Deepened panes shield you each fight."),
  saint: def("saint", "forged", "Saint's Lead", "Takes the first curse bites each fight."),
  crown: def("crown", "earned", "Bone Crown", "Each kill raises a shield."),
  tear: def("tear", "earned", "Abbess's Tear", "Once a fight, recover from near death."),
  hollow: def("hollow", "earned", "Hollow Eye", "Ignore armour. Foes cannot heal."),
  heart: def("heart", "earned", "Crypt Heart", "Strike harder and faster."),
  thirst: def("thirst", "cursed", "Blood Thirst", "Strike far harder.", "May bite you."),
  frenzy: def("frenzy", "cursed", "Frenzy", "Strike far faster.", "Blows on you may land harder."),
  pyre: def("pyre", "cursed", "Pyre", "Your strikes set foes alight.", "Healing may fail."),
  deathless: def("deathless", "cursed", "Deathless", "Survive one killing blow.", "The fight after rising may start wounded.")
};

export const FORGED_IDS = Object.values(PANES).filter((p) => p.kind === "forged").map((p) => p.id);
export const CURSED_IDS = Object.values(PANES).filter((p) => p.kind === "cursed").map((p) => p.id);

/** Deeper panes are stronger: ×1, ×1.5, ×2. */
export const depth = (tier: number): number => 1 + (tier - 1) * 0.5;

/** Every pane's numbers live here so the rules and the inspect text cannot drift apart. */
export const POWER = {
  keen: (t: number, c?: ClassId) => 1.8 * depth(t) * (c === "duelist" ? 1.4 : 1),
  barbed: (t: number, c?: ClassId) => 0.33 * depth(t) * (c === "oathknight" ? 1.6 : 1),
  leech: (t: number, c?: ClassId) => 0.09 * depth(t) * (c === "reaver" ? 1.5 : 1),
  ward: (t: number, c?: ClassId) => 1 + t + (c === "oathknight" ? 1 : 0),
  cleave: (t: number) => 0.38 * depth(t),
  firstblood: (t: number) => 1.05 * depth(t),
  headsman: (t: number) => 0.85 * depth(t),
  flurry: (t: number, c?: ClassId) => 0.8 * depth(t) * (c === "duelist" ? 1.4 : 1),
  young: (t: number) => 0.095 * depth(t),
  kindred: (t: number) => 0.04 * depth(t),
  saint: (t: number) => 2 * t,
  crown: (t: number) => 0.5 * depth(t),
  tear: (t: number, c?: ClassId) => 0.55 * depth(t) * (c === "templar" ? 1.5 : 1),
  hollow: (t: number) => 0.15 * depth(t),
  heart: (t: number) => 0.22 * depth(t),
  thirst: (t: number) => 0.5 * depth(t),
  frenzy: (t: number) => 0.45 * depth(t),
  pyre: (t: number) => 0.2 * depth(t),
  deathless: (t: number) => 0.6 * depth(t)
} as const;

/** Saint's Lead: the share of health each bite it takes turns into a shield. */
export const SAINT_SHIELD = 0.1;

/** What each curse takes when its price lands. */
export const PRICE = {
  thirst: (t: number) => 0.03 * depth(t),
  frenzy: (t: number) => 0.3 * depth(t),
  deathless: (t: number) => 0.1 * depth(t)
} as const;

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The exact numbers, shown only when a pane is inspected. */
export function paneDetail(pane: Pane, classId?: ClassId): string {
  const t = pane.tier;
  switch (pane.id) {
    case "keen": return `Above half health, second strike for ${pct(POWER.keen(t, classId))}.`;
    case "barbed": return `Returns ${pct(POWER.barbed(t, classId))} of each wound.`;
    case "leech": return `Below 85% health, heals ${pct(POWER.leech(t, classId))} of damage dealt.`;
    case "ward": return `Blocks ${POWER.ward(t, classId)} hits.`;
    case "cleave": return `${pct(POWER.cleave(t))} to every other foe.`;
    case "firstblood": return `First blow +${pct(POWER.firstblood(t))}.`;
    case "headsman": return `+${pct(POWER.headsman(t))} to foes below 40%.`;
    case "flurry": return `Extra strike for ${pct(POWER.flurry(t, classId))}.`;
    case "young": return `+${pct(POWER.young(t))} speed per other pane still at tier I.`;
    case "kindred": return `Shield of ${pct(POWER.kindred(t))} health per tier deepened in the other panes.`;
    case "saint": return `Takes ${POWER.saint(t)} curse bites each fight; each one taken shields ${pct(SAINT_SHIELD)} health.`;
    case "crown": return `Shield of ${pct(POWER.crown(t))} health per kill.`;
    case "tear": return `Below 30%, heals ${pct(POWER.tear(t, classId))}.`;
    case "hollow": return `Also +${pct(POWER.hollow(t))} damage.`;
    case "heart": return `+${pct(POWER.heart(t))} attack and speed.`;
    case "thirst": return `+${pct(POWER.thirst(t))} damage. A bite costs ${pct(PRICE.thirst(t))}.`;
    case "frenzy": return `+${pct(POWER.frenzy(t))} speed. A bite adds ${pct(PRICE.frenzy(t))}.`;
    case "pyre": return `Burns for ${pct(POWER.pyre(t))} attack, stacks thrice.`;
    case "deathless": return `Rise at ${pct(POWER.deathless(t))}. A bite costs ${pct(PRICE.deathless(t))}.`;
  }
}
