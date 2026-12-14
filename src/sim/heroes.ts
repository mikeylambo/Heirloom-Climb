import type { ClassId, Heirloom, Stats } from "./types";

export interface ClassDef {
  id: ClassId;
  name: string;
  spriteKey: string;
  /** Eight words at most. */
  line: string;
  base: Stats;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  oathknight: {
    id: "oathknight",
    name: "Oathknight",
    spriteKey: "hero.oathknight",
    line: "Strikes back. Loves Barbed and Ward.",
    base: { atk: 16, hp: 245, spd: 9.8, lck: 6 }
  },
  reaver: {
    id: "reaver",
    name: "Reaver",
    spriteKey: "hero.reaver",
    line: "Rages when wounded. Leech heals more.",
    base: { atk: 16, hp: 205, spd: 10.4, lck: 7 }
  },
  hexblade: {
    id: "hexblade",
    name: "Hexblade",
    spriteKey: "hero.hexblade",
    line: "Stronger per curse. Curses bite less.",
    base: { atk: 16, hp: 232, spd: 10.5, lck: 10 }
  }
};

/** The numbers behind each class's one-line promise. */
export const PASSIVE = {
  /** Oathknight: counter every third wound, and every wound lands softer. */
  counter: 1.6,
  guard: 0.13,
  /** Reaver: attack and speed gained as health goes, at zero health. */
  rageAttack: 0.5,
  rageSpeed: 0.3,
  /** Hexblade: attack per cursed tier. */
  conduit: 0.09
};

export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];

export const HEIR_NAMES = [
  "Aldous", "Wren", "Isolde", "Corvin", "Maren", "Tobias", "Sable", "Edric", "Linnet", "Garrick",
  "Vesper", "Rowan", "Thessaly", "Bram", "Odile", "Lucan", "Hesper", "Piers", "Ysolt", "Caspian"
] as const;

/** The most the heirloom can be tempered by the bosses it has killed in this age. */
export const TEMPER_CAP = 10;
const TEMPER = { atk: 1.5, hp: 20 };

export const temper = (heirloom: Heirloom): number => Math.min(TEMPER_CAP, heirloom.ageBossKills ?? heirloom.bossKills);

/** Class base, plus what is set in the window, plus the heirloom's temper. */
export function heroStats(classId: ClassId, heirloom: Heirloom): Stats {
  const stats: Stats = { ...CLASSES[classId].base };
  for (const pane of heirloom.panes) if (pane.bonus) stats[pane.bonus.stat] += pane.bonus.amount;
  const t = temper(heirloom);
  stats.atk += t * TEMPER.atk;
  stats.hp += t * TEMPER.hp;
  return {
    atk: Math.round(stats.atk),
    hp: Math.round(stats.hp),
    spd: Math.round(stats.spd * 10) / 10,
    lck: Math.round(stats.lck)
  };
}

/** Luck is better crits and kinder curses, and nothing else. */
export const critChance = (lck: number): number => Math.min(0.8, 0.05 + lck * 0.018);
export const critMult = (lck: number): number => Math.min(3.2, 1.6 + lck * 0.035);
export const curseOdds = (lck: number, classId: ClassId): number =>
  Math.max(0.12, 0.6 - lck * 0.013) * (classId === "hexblade" ? 0.5 : 1);
