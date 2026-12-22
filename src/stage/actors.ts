import { figureFor, type FigureEntry } from "../art/figures/roster";
import { CLIP_SECONDS, CONTACT, DEATH_HOLD, LANDING, poseFigure, rangedKind, rootPose, type Clip, type Pose, type RootPose } from "../art/figures/rig";
import type { Combatant } from "../sim/types";

/** Where a unit stands, in stage units. One adult hero is ADULT_HEIGHT tall. */
export interface Mark {
  x: number;
  z: number;
}

export const ADULT_HEIGHT = 3;
export const FIGURE_UNIT = ADULT_HEIGHT / 396;
/** Tall screens close the gap between the sides so the fighters can be drawn larger. */
export const PORTRAIT_SPREAD = 0.68;

const FORMATIONS: Mark[][] = [
  [{ x: 2.5, z: 0.1 }],
  [{ x: 1.7, z: 0.7 }, { x: 3.5, z: -0.5 }],
  [{ x: 1.35, z: 0.8 }, { x: 2.75, z: -0.6 }, { x: 3.9, z: 0.6 }],
  [{ x: 1.05, z: 0.9 }, { x: 2.15, z: -0.8 }, { x: 3.25, z: 0.8 }, { x: 4.3, z: -0.55 }]
];

export const HERO_MARK: Mark = { x: -2.5, z: 0.3 };

export function enemyMark(index: number, count: number): Mark {
  const formation = FORMATIONS[Math.min(count, FORMATIONS.length) - 1]!;
  return formation[Math.min(index, formation.length - 1)]!;
}

/** Animation state shared by both stages. */
export class Actor {
  readonly entry: FigureEntry;
  clip: Clip = "idle";
  clipTime = 0;
  /** Seconds since death; negative while alive. */
  deadFor = -1;
  flash = 0;
  heal = 0;
  lungeX = 0;
  /** True for the one frame a boss's entrance hits the floor. */
  landed = false;
  private lungeTo = 0;
  private recoil = 0;

  constructor(
    readonly id: string,
    readonly spriteKey: string,
    readonly mark: Mark,
    /** -1 turns the figure to face left. */
    readonly facing: 1 | -1,
    readonly isBoss = false
  ) {
    this.entry = figureFor(spriteKey);
  }

  static forUnit(unit: Combatant, mark: Mark): Actor {
    return new Actor(unit.id, unit.spriteKey, mark, unit.isHero ? 1 : -1, unit.isBoss);
  }

  /** Stage units from the ground to the crown. */
  get height(): number {
    return this.entry.figure.height * FIGURE_UNIT * this.entry.scale;
  }

  play(clip: Clip): void {
    // once down, nothing gets it up again
    if (this.deadFor >= 0 && clip !== "death") return;
    this.clip = clip;
    this.clipTime = 0;
  }

  /** The swing starts; the lunge arrives on the contact frame. A boss special is a leaping slam. */
  attack(target: Actor, special = false): void {
    this.play(special ? "special" : "attack");
    if (this.ranged) {
      this.lungeTo = 0;
      return;
    }
    const reach = 1.85 * (this.entry.scale + target.entry.scale) * 0.5;
    this.lungeTo = target.mark.x - this.facing * reach - this.mark.x;
  }

  /** A light blow flinches, a heavy one staggers, a critical one takes the legs out (a boss only staggers). */
  hit(strength: number): void {
    this.play(strength >= 1.5 && !this.isBoss ? "knockdown" : strength >= 1.1 ? "stagger" : "hit");
    this.flash = 1;
    this.recoil = -this.facing * strength;
  }

  /** Already down: the grave shows the heir as the fight left it, without falling again. */
  lieFallen(): void {
    this.die();
    this.clipTime = 30;
    this.deadFor = 30;
  }

  die(): void {
    if (this.deadFor >= 0) return;
    this.deadFor = 0;
    this.play("death");
  }

  /** An heir stays where it fell; a foe lies still a moment, then goes. */
  get fade(): number {
    if (this.deadFor < 0 || this.id === "hero") return 1;
    return Math.max(0, 1 - (this.deadFor - DEATH_HOLD) / 0.35);
  }

  get gone(): boolean {
    return this.fade <= 0;
  }

  /** Bows and casters shoot from where they stand. */
  get ranged(): "arrow" | "bolt" | null {
    return rangedKind(this.entry.figure);
  }

  /** A boss drops in from above when the fight opens. */
  enter(): void {
    if (this.isBoss) this.play("entrance");
  }

  /** Mid-swing: a blow reported now should not restart it. */
  get swinging(): boolean {
    return (this.clip === "attack" || this.clip === "special") && this.clipTime < CONTACT + 0.12;
  }

  step(dt: number): void {
    const before = this.clipTime;
    this.clipTime += dt;
    this.landed = this.clip === "entrance" && before < LANDING && this.clipTime >= LANDING;
    if (this.deadFor >= 0) this.deadFor += dt;
    const duration = CLIP_SECONDS[this.clip];
    // in fast on the step, held through the follow-through, then back to the mark
    const attacking = this.clip === "attack" || this.clip === "special";
    const hold = this.clip === "special" ? 0.45 : 0.3;
    const lungeGoal = attacking && this.clipTime < hold ? this.lungeTo : 0;
    const rate = attacking && this.clipTime < CONTACT ? 26 : 9;
    this.lungeX += (lungeGoal - this.lungeX) * Math.min(1, dt * rate);
    this.recoil *= Math.exp(-9 * dt);
    this.flash = Math.max(0, this.flash - dt * 5);
    this.heal = Math.max(0, this.heal - dt * 1.6);
    if (duration > 0 && this.clipTime >= duration) this.play("idle");
  }

  get x(): number {
    return this.mark.x + this.lungeX + this.recoil * 0.28;
  }

  pose(wall: number, still: boolean): Pose {
    return poseFigure(this.entry.figure, this.clip, this.clipTime, wall + this.mark.x * 1.7, still);
  }

  root(wall: number, still: boolean): RootPose {
    return rootPose(this.entry.figure, this.clip, this.clipTime, wall + this.mark.x * 1.7, still);
  }

  hover(wall: number, still: boolean): number {
    if (!this.entry.figure.floats) return 0;
    return 0.22 + (still ? 0 : Math.sin(wall * 1.8 + this.mark.x) * 0.09);
  }
}
