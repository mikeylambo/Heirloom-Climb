import type { BiomeId, Combatant, PaneId } from "../sim/types";

export type StyleId = "ink" | "glass";
export type Quality = "low" | "med" | "high";

/**
 * Presentation only. The controller reports what happened; a stage decides how it looks.
 * Nothing here may feed back into the simulation.
 */
export interface Stage {
  setBiome(biome: BiomeId): void;
  /** Menus: one heir standing alone. */
  setShowcaseActor(spriteKey: string, auraColor?: string, fallen?: boolean): void;
  /** The forge strike when a pane is set into the window. */
  playForge(): void;
  syncBattleActors(hero: Combatant, enemies: Combatant[], heroAuraColor?: string): void;
  setBossTelegraph(unitId: string | null): void;
  /** The swing starts; the blow lands CONTACT seconds later, when playAttackVisual reports it. */
  beginAttack(attackerId: string, targetId: string, special: boolean): void;
  playAttackVisual(attackerId: string, targetId: string, heavy: boolean, crit: boolean): void;
  playHeal(unitId: string): void;
  /** A pane fired (or a curse bit): show it on the stage, on the foe in the blow and any others it reaches. */
  playPane(pane: PaneId, bite: boolean, foeId: string | null, otherFoeIds: string[]): void;
  /** A pane fired: kick the screen and hold the frame by its own amount. */
  paneImpact(trauma: number, hitstopMs: number): void;
  playTitleBurst(): void;
  playDeathVisual(unitId: string, isBoss: boolean): void;
  playVictoryCelebration(): void;
  projectUnitHeadToScreen(unitId: string): { x: number; y: number } | null;
  resize(width: number, height: number, dpr?: number): void;
  stepAndRender(realDt: number): { simDt: number; presentationDt: number };
  setQuality(quality: Quality): void;
  setAccessibility(opts: { reducedMotion: boolean; flashes: number }): void;
  /** Fight speed, so hit-stop shortens at 2x and 3x. */
  setSpeed(speed: number): void;
  dispose(): void;
}
