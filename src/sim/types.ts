export type StatKey = "atk" | "hp" | "spd" | "lck";
export type Stats = Record<StatKey, number>;

export type ClassId = "oathknight" | "reaver" | "hexblade" | "duelist" | "templar";
export type BiomeId = "crypt" | "catacombs" | "belfry";
export type PaneKind = "forged" | "earned" | "cursed";

export type PaneId =
  | "keen" | "barbed" | "leech" | "ward" | "cleave" | "firstblood" | "headsman" | "flurry"
  | "young" | "kindred" | "saint"
  | "crown" | "tear" | "hollow" | "heart"
  | "thirst" | "frenzy" | "pyre" | "deathless";

export type Tier = 1 | 2 | 3;

/** One pane of the heirloom's window, and who put it there. */
export interface Pane {
  id: PaneId;
  tier: Tier;
  /** Where it sits in the window. A stolen or lifted pane leaves a visible hole. */
  slot?: number;
  bonus?: { stat: StatKey; amount: number };
  by: string;
  floor: number;
  generation: number;
  /** Bosses this pane stood on the line against when they fell. It fires a tier deeper against them. */
  slain?: FoeId[];
  /** Titles etched by what it has lived through. Shown, never counted in a fight. */
  titles?: TitleId[];
  /** Times it has fired, for life, and heirs it has outlasted in the window. */
  fires?: number;
  carried?: number;
}

export type TitleId = "avenger" | "wayfarer" | "witness" | "old" | "bloodied" | "storied";

/** A finished heir, kept as a note so a playtest can be read back. `panes` is each pane's id and tier, `*n` for n boss names etched on it. */
export interface RunNote {
  generation: number;
  age: number;
  classId: ClassId;
  floor: number;
  fellTo: string;
  won: boolean;
  panes: string[];
  temper: number;
  worn?: PaneId[];
  /** Where this heir began, which heir of its age it was, and the pane it had on the line. */
  from?: number;
  nth?: number;
  stake?: PaneId;
  /** The vow held when this heir climbed. */
  vow?: number;
  /** The heir's name, and where each pane sat in the window, so the gallery can draw it as they left it. */
  name?: string;
  slots?: number[];
}

export interface Bearer {
  name: string;
  classId: ClassId;
  generation: number;
  floor: number;
  fellTo: string;
  won: boolean;
}

export interface Heirloom {
  name: string;
  /** Slot order is window order; never more than WINDOW_SIZE. */
  panes: Pane[];
  kills: number;
  bossKills: number;
  /** Boss kills in the age being played, which is what tempers. Optional for old saves, which use `bossKills`. */
  ageBossKills?: number;
}

/** A pane taken from the window by whatever killed its bearer. */
export interface Theft {
  pane: Pane;
  floor: number;
  foe: FoeId;
  foeName: string;
  from: string;
}

export type FoeId =
  | "skeleton" | "bone_archer" | "bone_knight" | "ghoul" | "wraith"
  | "drowned_skeleton" | "drowned_ghoul" | "barnacle_brute" | "siren"
  | "ossuary_king" | "drowned_abbess" | "hollow_father" | "heart_of_crypt" | "bellwright"
  | "ashen_cantor" | "gravedigger" | "first_bearer";

export type FoeRole = "swarm" | "quick" | "armoured" | "menders" | "boss" | "thief" | "event";
export type RewardKind = "forge" | "altar" | "rest" | "claim" | "event";

/** Rooms without a fight, where the choice is about the window itself. */
export type EventId = "glazier" | "pilgrim" | "shade";

export interface Door {
  role: FoeRole;
  reward: RewardKind;
  foes: FoeId[];
  /** Set on a thief's door and on a boss holding a stolen pane. */
  theft?: Theft;
  /** Set on a room without a fight. */
  event?: EventId;
}

export type Offer =
  | { kind: "forge"; panes: Pane[] }
  | { kind: "altar"; panes: Pane[] }
  | { kind: "claim"; panes: Pane[]; from: "boss" | "thief" | "pilgrim" }
  /** A room without a fight. Each option is one thing to do; `panes` is unused and empty. */
  | { kind: "event"; event: EventId; options: EventOption[]; panes: Pane[] };

/** One choice in an event room. `slot` is the window place it acts on, if any. */
export interface EventOption {
  act: "deepen" | "lend" | "heal";
  pane?: PaneId;
}

export interface Heir {
  name: string;
  classId: ClassId;
}

export interface Run {
  heir: Heir;
  /** The floor this heir began on. Optional for runs saved before it was kept. */
  startFloor?: number;
  /** How often each pane fired, and bit, on this climb. Read by the forge; optional for old saves. */
  fired?: Partial<Record<PaneId, number>>;
  bitten?: Partial<Record<PaneId, number>>;
  floor: number;
  hp: number;
  kills: number;
  doors: Door[];
  /** Door being fought, if a fight is under way. */
  entered?: number;
  /** Rewards still to be chosen before the next floor. */
  offers: Offer[];
  /** The pane put on the line for this floor's boss: it fires a tier deeper, and is what the boss takes. */
  stake?: PaneId;
  /** Deathless saved this heir: its price may be collected at the start of the next fight. */
  debt?: boolean;
}

export interface House {
  schema: 2;
  age: number;
  generation: number;
  deepestFloor: number;
  /** Floors in the tower this save was made for. 12 since ages were shortened; absent on 20-floor saves, which are moved down on load. */
  tower?: number;
  /** The deepest boss floor the heirloom has cleared this age. New heirs start just above it. Optional for old saves. */
  waypoint?: number;
  /** The player chose to climb from floor 1 again. Optional for old saves. */
  fromFloorOne?: boolean;
  /** Panes this age has dulled: they fire a tier lower. Chosen when the age begins. Optional for old saves. */
  worn?: PaneId[];
  /** Notes on the last heirs, newest last. Optional for old saves. */
  log?: RunNote[];
  heirloom: Heirloom;
  /** Set when the fifth age first fell: the five panes that made the heirloom whole. Optional: absent until then. */
  rose?: { panes: PaneId[]; generation: number };
  /** First-time lessons already shown, so each is taught once. Optional: absent on old saves. */
  taught?: string[];
  /** The vow being held (1-8), and the highest vow kept. Optional: absent until the first is sworn. */
  vow?: number;
  vowsKept?: number;
  thefts: Theft[];
  /** A pane carried up the tower by a pilgrim: it comes home a tier deeper once an heir reaches `floor`. Optional. */
  lent?: { pane: Pane; floor: number };
  fallen: Bearer[];
  seed: number;
  run?: Run;
}

export interface BossSpecial {
  name: string;
  /** Shown on the boss door. Eight words at most. */
  line: string;
  /** What this boss fears: panes, or every pane of a kind. Fixed per boss. Set, it blunts the special; staked, it breaks it. */
  fears: (PaneId | "cursed")[];
  every: number;
  mult: number;
  heal: number;
}

export interface Combatant {
  id: string;
  name: string;
  spriteKey: string;
  isHero: boolean;
  isBoss: boolean;
  isThief: boolean;
  hp: number;
  maxHp: number;
  atb: number;
  atk: number;
  spd: number;
  armour: number;
  alive: boolean;
  turns: number;
  burn: number;
  shield: number;
  /** Seconds until a telegraphed blow lands. */
  windup: number;
  mends: boolean;
  special?: BossSpecial;
}

export type CombatEvent =
  | { type: "battle.start"; banner?: string }
  | { type: "attack"; attackerId: string; targetId: string; damage: number; crit: boolean }
  | { type: "block"; attackerId: string; targetId: string; parry?: boolean }
  | { type: "heal"; targetId: string; amount: number }
  | { type: "dot"; targetId: string; damage: number; kind: "burn" | "bite" }
  /** A pane did something. `bite` marks a curse collecting its price. */
  | { type: "pane"; pane: PaneId; bite?: boolean; fear?: boolean }
  | { type: "boss.windup"; attackerId: string; name: string }
  | { type: "boss.special"; attackerId: string; targetId: string; name: string; damage: number }
  | { type: "unit.died"; unitId: string; isBoss: boolean }
  | { type: "battle.won" }
  | { type: "battle.lost"; killer: string };
