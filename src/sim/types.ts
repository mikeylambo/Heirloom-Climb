export type StatKey = "vit" | "pow" | "spd" | "def" | "crit" | "res";

export type StatBlock = Record<StatKey, number>;

export type ClassId = "oathknight" | "reaver" | "hexblade" | "duelist" | "templar";

export type StanceId = "steady" | "aggressive" | "guarded" | "reckless";

export type BiomeId = "crypt" | "catacombs";

export type EnemyFamily = "skeleton" | "ghoul" | "wraith" | "knight" | "drowned" | "boss";

export type CurseId = "bloodthirst" | "brittle" | "hunted" | "hexed" | "soulbound";

export interface CurseInstance {
  id: CurseId;
  tier: 1 | 2 | 3;
  embraced?: boolean;
}

export type TitleId =
  | "bloodied"
  | "storied"
  | "mythic"
  | "bonebane"
  | "ghoulsbane"
  | "wraithcutter"
  | "knightbreaker"
  | "heirloom_of_vane"
  | "ancestral"
  | "dynastic"
  | "bossbane"
  | "avenger"
  | "sanctified";

export type AwakeningId =
  | "soul_cleave"
  | "grave_echo"
  | "crimson_tithe"
  | "aegis_of_ash"
  | "oathbreaker";

export type ItemSlot = "weapon" | "relic";

export type ItemRarity = "common" | "cursed" | "rare" | "legendary" | "awakened";

export type ItemEffectId =
  | "lifesteal"
  | "thorns"
  | "first_strike"
  | "execute"
  | "ward_burst"
  | "hex_touch";

export interface ItemEffect {
  id: ItemEffectId;
  /** Semantic magnitude, e.g. 0.18 for 18% lifesteal or 0.30 for 30% thorns. */
  value: number;
}

export interface BearerRecord {
  heirId: string;
  name: string;
  generation: number;
  classId: ClassId;
  deepestFloor: number;
  fellTo?: string;
}

/** One line of an heirloom's story: a drop that was melted into it. */
export interface ForgeRecord {
  material: string;
  heirName: string;
  generation: number;
  floor: number;
}

export interface HeirloomItem {
  id: string;
  baseName: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  icon: string;
  baseStats: Partial<StatBlock>;
  effect?: ItemEffect;
  curses: CurseInstance[];
  sanctifiedCount: number;
  titles: TitleId[];
  awakening?: AwakeningId;
  awakenedName?: string;
  kills: number;
  killsByFamily: Record<EnemyFamily, number>;
  bossKills: number;
  bearers: BearerRecord[];
  /** Traits taken from reforged drops, oldest first. Capped by traitSockets(). Optional for older saves. */
  traits?: ItemEffect[];
  forgings?: ForgeRecord[];
}

export interface RunCharm {
  id: string;
  name: string;
  icon: string;
  summary: string;
  stats?: Partial<StatBlock>;
  effect?: ItemEffect;
  cursePowBonus?: number;
  healPerFloor?: number;
  atbStartBonus?: number;
  lowHpPowBonus?: number;
}

export type BloodlineId =
  | "ironblood"
  | "ancestral_fury"
  | "keen_eyed"
  | "cursed_blood"
  | "graveborn"
  | "sanctified_vein";

export type MarriageHouseId = "ashgrove" | "corvane" | "whitlow" | "mireborn";

export type RenownUnlockId =
  | "templar_class"
  | "vault_2"
  | "vault_3"
  | "fourth_heir"
  | "fates_reroll"
  | "vane_signet";

export interface HeirCandidate {
  id: string;
  name: string;
  generation: number;
  classId: ClassId;
  bloodline: BloodlineId;
  inheritedFrom?: string;
  parentId?: string;
  spouseHouse?: MarriageHouseId;
  baseStats: StatBlock;
}

export interface FallenHeirRecord {
  id: string;
  name: string;
  generation: number;
  classId: ClassId;
  bloodline: BloodlineId;
  inheritedFrom?: string;
  parentId?: string;
  spouseHouse?: MarriageHouseId;
  deepestFloor: number;
  kills: number;
  fellTo: string;
  brokeCurse: boolean;
  heirloomPassedId?: string;
  heirloomPassedName?: string;
  renownEarned: number;
}

export interface NemesisRecord {
  id: string;
  name: string;
  enemyId: string;
  isRival: boolean;
  kills: number;
  victims: string[];
  victimIds: string[];
  taunt: string;
}

export type RouteNodeType =
  | "crypt"
  | "ossuary"
  | "shrine"
  | "reliquary"
  | "cursed_altar"
  | "boss";

export interface RouteNode {
  id: string;
  floor: number;
  biome: BiomeId;
  type: RouteNodeType;
  label: string;
  enemyPreview: string[];
  bossId?: string;
  rewardHint: string;
}

export interface RouteChoiceRow {
  floor: number;
  biome: BiomeId;
  nodes: RouteNode[];
}

export interface DynastySave {
  schemaVersion: 1;
  dynastyAge: number;
  cursesBroken: number;
  generation: number;
  deepestFloor: number;
  renown: number;
  unlocks: RenownUnlockId[];
  vault: HeirloomItem[];
  vaultCapacity: number;
  roster: FallenHeirRecord[];
  nemeses: NemesisRecord[];
  lastMarriageHouse?: MarriageHouseId;
  seenTips: string[];
  seed: number;
}

export interface ActiveRunState {
  heir: HeirCandidate;
  weapon: HeirloomItem;
  relic: HeirloomItem;
  charms: RunCharm[];
  floor: number;
  biome: BiomeId;
  stance: StanceId;
  hp: number;
  maxHp: number;
  kills: number;
  bossesSlain: number;
  routeMap: RouteChoiceRow[];
  currentNode?: RouteNode;
  rivalSpawned: boolean;
  /** Reforges this heir can still perform. */
  forgesLeft: number;
  rerollUsed?: boolean;
  /** Original vault item ID brought into this run (replaced on succession). */
  sourceVaultId?: string;
}

export interface EnemyArchetype {
  id: string;
  name: string;
  spriteKey: string;
  family: EnemyFamily;
  biome: BiomeId | "both";
  minFloor: number;
  maxFloor: number;
  isBoss?: boolean;
  isRival?: boolean;
  hpMult: number;
  powMult: number;
  spd: number;
  def: number;
  damageReduction?: number;
  poisonOnHit?: number;
  healsAlliesEvery?: number;
  specialEvery?: number;
  specialName?: string;
  specialKind?: "bone_storm" | "lament" | "unmaking" | "heartbeat" | "rival_cleave";
  taunt?: string;
}

export interface CombatantState {
  id: string;
  archetypeId: string;
  name: string;
  spriteKey: string;
  isHero: boolean;
  isBoss: boolean;
  isRival: boolean;
  isNemesis: boolean;
  family: EnemyFamily;
  slotIndex: number;
  hp: number;
  maxHp: number;
  atb: number;
  stats: StatBlock;
  alive: boolean;
  turnsTaken: number;
  hitsTaken: number;
  poisonStacks: number;
  hexStacks: number;
  guardShield: number;
  damageReduction: number;
  phaseTriggered: boolean;
  windupTimer: number;
  pendingSpecial?: string;
  nemesisName?: string;
  archetype?: EnemyArchetype;
}

export type CombatEvent =
  | { type: "battle.start"; floor: number; biome: BiomeId; isBoss: boolean; nemesisBanner?: string; rivalBanner?: string }
  | { type: "attack"; attackerId: string; targetId: string; damage: number; crit: boolean; label?: string; heavy?: boolean }
  | { type: "counter"; attackerId: string; targetId: string; damage: number; label: string }
  | { type: "thorns"; sourceId: string; targetId: string; damage: number }
  | { type: "heal"; targetId: string; amount: number; label?: string }
  | { type: "dot"; targetId: string; damage: number; kind: "bloodthirst" | "poison" | "hex" }
  | { type: "status"; targetId: string; label: string; color: string }
  | { type: "boss.windup"; attackerId: string; specialName: string }
  | { type: "boss.special"; attackerId: string; targetId: string; specialName: string; damage: number; heal?: number }
  | { type: "title.earned"; itemId: string; titleId: TitleId; titleLabel: string }
  | { type: "awakening"; itemId: string; awakenedName: string; awakeningLabel: string }
  | { type: "unit.died"; unitId: string; killerId: string; isBoss: boolean; isRival: boolean }
  | { type: "battle.won"; floor: number; isBoss: boolean; bossName?: string; curseBroken: boolean }
  | { type: "battle.lost"; floor: number; killerName: string; killerArchetypeId: string; killerIsBoss: boolean; killerIsRival: boolean };

export interface LootOption {
  id: string;
  kind: "item" | "charm" | "dark_pact" | "keep" | "purify" | "embrace" | "heal";
  title: string;
  subtitle: string;
  item?: HeirloomItem;
  charm?: RunCharm;
  targetSlot?: ItemSlot;
  curseToAdd?: CurseId;
  badge: string;
  cursed?: boolean;
}
