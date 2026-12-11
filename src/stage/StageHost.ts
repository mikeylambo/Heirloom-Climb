import type { BiomeId, Combatant } from "../sim/types";
import { GlassStage } from "./GlassStage";
import { InkStage } from "./InkStage";
import type { Quality, Stage, StyleId } from "./types";

const STYLE_KEY = "heirloom-climb:style";

function readStyle(): StyleId {
  const asked = new URLSearchParams(window.location.search).get("style") ?? window.location.hash.slice(1);
  if (asked === "ink" || asked === "glass") return asked;
  try {
    return window.localStorage.getItem(STYLE_KEY) === "ink" ? "ink" : "glass";
  } catch {
    return "glass";
  }
}

/**
 * Owns one canvas per style and lets the player flip between them at any moment, including
 * mid-fight, because the simulation never knows which one is drawing.
 */
export class StageHost {
  style: StyleId;
  private readonly built: Partial<Record<StyleId, Stage>> = {};
  private scene: ((stage: Stage) => void) | null = null;
  private biome: BiomeId = "crypt";
  private quality: Quality = "high";
  private access = { reducedMotion: false, flashes: 1 };
  private speed = 1;

  constructor(
    private readonly canvases: Record<StyleId, HTMLCanvasElement>,
    private readonly onAudio: (eventId: string) => void
  ) {
    this.style = readStyle();
    this.show();
  }

  get current(): Stage {
    let stage = this.built[this.style];
    if (!stage) {
      const canvas = this.canvases[this.style];
      try {
        stage = this.style === "ink" ? new InkStage(canvas, this.onAudio) : new GlassStage(canvas, this.onAudio);
      } catch (error) {
        // No WebGL: Cut ink only needs a 2D canvas.
        console.warn("[stage] HD-2D unavailable, using Cut ink", error);
        this.style = "ink";
        this.show();
        return this.current;
      }
      this.built[this.style] = stage;
      stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    }
    return stage;
  }

  private show(): void {
    document.documentElement.dataset.style = this.style;
    for (const [id, canvas] of Object.entries(this.canvases)) canvas.hidden = id !== this.style;
  }

  setStyle(style: StyleId): void {
    if (style === this.style) return;
    this.style = style;
    this.show();
    try {
      window.localStorage.setItem(STYLE_KEY, style);
    } catch {
      /* private context */
    }
    const stage = this.current;
    stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    stage.setBiome(this.biome);
    stage.setQuality(this.quality);
    stage.setAccessibility(this.access);
    stage.setSpeed(this.speed);
    this.scene?.(stage);
  }

  setBiome(biome: BiomeId): void {
    this.biome = biome;
    this.current.setBiome(biome);
  }

  /** Scene setters are remembered so a style switch can rebuild the same moment. */
  private stageScene(build: (stage: Stage) => void): void {
    this.scene = build;
    build(this.current);
  }

  setShowcaseActor(spriteKey: string, auraColor?: string): void {
    this.stageScene((s) => s.setShowcaseActor(spriteKey, auraColor));
  }

  syncBattleActors(hero: Combatant, enemies: Combatant[], aura?: string): void {
    this.stageScene((s) => {
      s.syncBattleActors(hero, enemies, aura);
      for (const e of enemies) if (!e.alive) s.playDeathVisual(e.id, false);
    });
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.current.setQuality(quality);
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    this.current.setSpeed(speed);
  }

  setAccessibility(opts: { reducedMotion: boolean; flashes: number }): void {
    this.access = opts;
    document.documentElement.dataset.motion = opts.reducedMotion ? "reduced" : "full";
    this.current.setAccessibility(opts);
  }

  resize(width: number, height: number, dpr: number): void {
    for (const stage of Object.values(this.built)) stage.resize(width, height, dpr);
  }

  dispose(): void {
    for (const stage of Object.values(this.built)) stage.dispose();
  }
}
