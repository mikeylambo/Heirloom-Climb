import { FeelDirector } from "@slu/web-shell/feel";
import { applyMotion } from "./motion";
import { INK, paintFigure } from "../art/figures/paint";
import { paintedFor } from "../art/figures/painted";
import type { BiomeId, Combatant } from "../sim/types";
import { Actor, FIGURE_UNIT, HERO_MARK, enemyMark, PORTRAIT_SPREAD } from "./actors";
import type { Quality, Stage } from "./types";

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  color: string;
  age: number;
  life: number;
}

interface Slash {
  x: number;
  y: number;
  angle: number;
  length: number;
  color: string;
  age: number;
}

const SKY: Record<BiomeId, { base: string; deep: string; stripe: string }> = {
  crypt: { base: INK.blue, deep: "#222a9e", stripe: INK.coral },
  catacombs: { base: "#0e7c80", deep: "#0a5a66", stripe: INK.gold },
  belfry: { base: "#6b3f8f", deep: "#3c2160", stripe: INK.gold }
};

/** Cut ink: flat planes, heavy outlines, everything on a slant. Plain 2D canvas. */
export class InkStage implements Stage {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly feel: FeelDirector;
  private readonly actors = new Map<string, Actor>();
  private shards: Shard[] = [];
  private slashes: Slash[] = [];
  private mode: "showcase" | "battle" = "showcase";
  private telegraph: string | null = null;
  private biome: BiomeId = "crypt";
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private elapsed = 0;
  private punch = 0;
  private speedLines = 0;
  private burst = 0;
  private reducedMotion = false;
  private flashes = 1;
  private quality: Quality = "high";

  constructor(
    private readonly canvas: HTMLCanvasElement,
    onAudio: (eventId: string) => void
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.feel = new FeelDirector({ vfx: () => {}, post: () => {}, flash: () => {}, audio: onAudio });
  }

  setBiome(biome: BiomeId): void {
    this.biome = biome;
  }

  private reset(mode: "showcase" | "battle"): void {
    this.mode = mode;
    this.actors.clear();
    this.shards = [];
    this.slashes = [];
    this.telegraph = null;
  }

  setShowcaseActor(spriteKey: string, _aura?: string, fallen = false): void {
    this.reset("showcase");
    const actor = new Actor("hero", spriteKey, { x: 0, z: 0.3 }, 1);
    this.actors.set("hero", actor);
    if (fallen) actor.lieFallen();
  }

  playForge(): void {
    this.punch = this.reducedMotion ? 0 : 1;
    const hero = this.actors.get("hero");
    const p = this.place(hero?.x ?? 0, hero?.mark.z ?? 0);
    const u = this.unit() * p.scale;
    this.spray(p.x, p.y - (hero?.height ?? 3) * u * 0.55, 46, [INK.gold, INK.bone, INK.coral], this.unit() * 3);
  }

  syncBattleActors(hero: Combatant, enemies: Combatant[]): void {
    this.reset("battle");
    this.actors.set(hero.id, Actor.forUnit(hero, HERO_MARK));
    enemies.forEach((e, i) => this.actors.set(e.id, Actor.forUnit(e, enemyMark(i, enemies.length))));
    for (const a of this.actors.values()) a.enter();
  }

  setBossTelegraph(unitId: string | null): void {
    if (this.telegraph) this.actors.get(this.telegraph)?.play("idle");
    this.telegraph = unitId;
    if (unitId) this.actors.get(unitId)?.play("windup");
  }

  beginAttack(attackerId: string, targetId: string, special: boolean): void {
    if (special && this.telegraph === attackerId) this.setBossTelegraph(null);
    const target = this.actors.get(targetId);
    if (target) this.actors.get(attackerId)?.attack(target, special);
  }

  /** A boss hits the floor: dust out to both sides and the room jolts. */
  private land(actor: Actor): void {
    const p = this.place(actor.x, actor.mark.z);
    const u = this.unit() * p.scale;
    this.spray(p.x, p.y - u * 0.2, 34, [INK.bone, INK.black, INK.gold], u * 3.2);
    if (!this.reducedMotion) this.punch = 1;
    this.feel.impact("hit.heavy");
  }

  playAttackVisual(attackerId: string, targetId: string, heavy: boolean, crit: boolean): void {
    if (this.telegraph === attackerId) this.setBossTelegraph(null);
    const attacker = this.actors.get(attackerId);
    const target = this.actors.get(targetId);
    if (!attacker || !target) return;
    if (!attacker.swinging) attacker.attack(target);
    target.hit(crit ? 1.5 : heavy ? 1.1 : 0.6);
    const p = this.place(target.x, target.mark.z);
    const u = this.unit() * p.scale;
    const y = p.y - target.height * u * 0.62;
    const big = crit || heavy;
    this.slashes.push({
      x: p.x,
      y,
      angle: attacker.facing === 1 ? -0.55 : 0.55 + Math.PI,
      length: u * (big ? 4.2 : 2.8),
      color: big ? INK.gold : attackerId === "hero" ? INK.bone : INK.coral,
      age: 0
    });
    this.spray(p.x, y, big ? 22 : 10, [INK.bone, INK.coral, INK.black], u * 2.4);
    if (!this.reducedMotion) {
      this.punch = Math.max(this.punch, big ? 1 : 0.4);
      if (big) this.speedLines = 1;
    }
    this.feel.impact(big ? "hit.heavy" : "hit.light");
  }

  playHeal(unitId: string): void {
    const actor = this.actors.get(unitId);
    if (actor) actor.heal = 1;
  }

  playTitleBurst(): void {
    this.burst = 1;
  }

  playDeathVisual(unitId: string, isBoss: boolean): void {
    if (this.telegraph === unitId) this.setBossTelegraph(null);
    const actor = this.actors.get(unitId);
    if (!actor) return;
    actor.die();
    const p = this.place(actor.x, actor.mark.z);
    const u = this.unit() * p.scale;
    this.spray(p.x, p.y - actor.height * u * 0.5, isBoss ? 60 : 24, [INK.bone, INK.coral, INK.black, INK.gold], u * 3);
    if (isBoss || unitId === "hero") {
      this.feel.impact("hit.kill");
      this.speedLines = this.reducedMotion ? 0 : 1;
    }
  }

  playVictoryCelebration(): void {
    this.actors.get("hero")?.play("victory");
    this.burst = 1;
  }

  projectUnitHeadToScreen(unitId: string): { x: number; y: number } | null {
    const actor = this.actors.get(unitId);
    if (!actor) return null;
    const p = this.place(actor.x, actor.mark.z);
    return { x: p.x, y: p.y - actor.height * this.unit() * p.scale - 6 };
  }

  resize(width: number, height: number, dpr = 1): void {
    this.width = width;
    this.height = height;
    this.dpr = Math.min(dpr, this.quality === "low" ? 1 : 2);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.resize(this.width, this.height, window.devicePixelRatio || 1);
  }

  /** The fallback style shows panes through the HUD alone. */
  playPane(): void {}

  paneImpact(trauma: number, hitstopMs: number): void {
    if (trauma > 0 && !this.reducedMotion) this.feel.addTrauma(trauma);
    if (hitstopMs > 0) this.feel.hitstop(hitstopMs);
  }

  setSpeed(speed: number): void {
    applyMotion(this.feel, { speed });
  }

  setAccessibility(opts: { reducedMotion: boolean; flashes: number }): void {
    this.reducedMotion = opts.reducedMotion;
    applyMotion(this.feel, { reduced: opts.reducedMotion });
    this.flashes = opts.flashes;
  }

  dispose(): void {
    this.actors.clear();
  }

  /* ── layout ─────────────────────────────────────────────────────────── */

  /** Pixels per stage unit. The fight needs about 10.4 units of width, less when spread is tightened. */
  private unit(): number {
    return Math.min(this.width / (this.height > this.width ? 7.7 : 10.4), this.height / 6.1);
  }

  private floorY(): number {
    // Portrait screens lift the action so menus and HUD can sit underneath it.
    if (this.height > this.width) return this.height * (this.mode === "battle" ? 0.56 : 0.34);
    return this.height * (this.mode === "showcase" ? 0.84 : 0.75);
  }

  private place(x: number, z: number): { x: number; y: number; scale: number } {
    const u = this.unit();
    // Menus stand the heir to the left of the panels.
    const centre = this.mode === "showcase" && this.width > this.height ? this.width * 0.43 : this.width / 2;
    const tall = this.height > this.width;
    const size = this.mode === "showcase" ? 1.25 : 1;
    return { x: centre + x * u * (tall ? PORTRAIT_SPREAD : 1), y: this.floorY() + z * u * 0.32, scale: (1 + z * 0.05) * size };
  }

  private spray(x: number, y: number, count: number, colors: string[], speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.5 + Math.random() * 2);
      this.shards.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.6,
        rot: a,
        spin: (Math.random() - 0.5) * 16,
        size: speed * (0.05 + Math.random() * 0.13),
        color: colors[i % colors.length]!,
        age: 0,
        life: 0.35 + Math.random() * 0.45
      });
    }
  }

  /* ── frame ──────────────────────────────────────────────────────────── */

  stepAndRender(realDt: number): { simDt: number; presentationDt: number } {
    const step = this.feel.step(Math.min(realDt, 0.05));
    const dt = step.presentationDt;
    this.elapsed += dt;
    this.punch = Math.max(0, this.punch - dt * 5);
    this.speedLines = Math.max(0, this.speedLines - dt * 3.2);
    this.burst = Math.max(0, this.burst - dt * 1.4);
    for (const a of this.actors.values()) {
      a.step(dt);
      if (a.landed) this.land(a);
    }

    const g = this.ctx;
    const { width: w, height: h } = this;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const shake = this.reducedMotion ? 0 : 1;
    g.translate(this.feel.shake.offset.x * 22 * shake, this.feel.shake.offset.y * 22 * shake);
    const zoom = 1 + this.punch * 0.035;
    g.translate(w / 2, h / 2);
    g.scale(zoom, zoom);
    g.translate(-w / 2, -h / 2);

    this.paintBackdrop();
    this.paintActors();
    this.paintFx(dt);
    return { simDt: step.simDt, presentationDt: dt };
  }

  private poly(points: number[], color: string): void {
    const g = this.ctx;
    g.beginPath();
    g.moveTo(points[0]!, points[1]!);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }

  private paintBackdrop(): void {
    const g = this.ctx;
    const { width: w, height: h } = this;
    const sky = SKY[this.biome];
    const drift = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.4) * w * 0.008;
    g.fillStyle = sky.base;
    g.fillRect(-40, -40, w + 80, h + 80);
    this.poly([w * 0.44 + drift, -40, w + 40, -40, w + 40, h, w * 0.24 + drift, h], sky.deep);

    // cathedral arches cut as flat silhouettes
    for (let i = 0; i < 5; i++) {
      const aw = w * 0.15;
      const x = w * (0.02 + i * 0.205) + drift * 0.5;
      const top = h * (0.1 + (i % 2) * 0.05);
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x, top + aw * 0.8);
      g.quadraticCurveTo(x, top + aw * 0.25, x + aw / 2, top);
      g.quadraticCurveTo(x + aw, top + aw * 0.25, x + aw, top + aw * 0.8);
      g.lineTo(x + aw, h);
      g.strokeStyle = "rgba(11,10,20,0.28)";
      g.lineWidth = w * 0.012;
      g.stroke();
      g.beginPath();
      g.moveTo(x + aw / 2, top);
      g.lineTo(x + aw / 2, h);
      g.lineWidth = w * 0.004;
      g.stroke();
    }

    const stripeColor = this.telegraph && Math.sin(this.elapsed * 22) > 0 && this.flashes > 0.5 ? INK.gold : sky.stripe;
    const sx = (this.mode === "battle" ? w * 0.6 : w * 0.7) + drift * 2;
    this.poly([sx, -40, sx + w * 0.11, -40, sx - w * 0.19, h, sx - w * 0.3, h], stripeColor);

    if (this.burst > 0) {
      const cx = w * 0.3;
      const cy = h * 0.45;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + this.elapsed * 0.5;
        const r = Math.max(w, h) * (1 - this.burst * 0.25);
        this.poly([cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a + 0.16) * r, cy + Math.sin(a + 0.16) * r], `rgba(255,210,63,${this.burst * 0.55})`);
      }
    }

    const fy = this.floorY() + this.unit() * 0.2;
    this.poly([-40, fy + h * 0.045, w + 40, fy - h * 0.075, w + 40, h + 40, -40, h + 40], INK.black);
    this.poly([-40, fy + h * 0.06, w + 40, fy - h * 0.06, w + 40, fy - h * 0.045, -40, fy + h * 0.075], sky.deep);
  }

  private paintActors(): void {
    const g = this.ctx;
    const still = this.reducedMotion;
    const ordered = [...this.actors.values()].sort((a, b) => a.mark.z - b.mark.z);
    for (const actor of ordered) {
      if (actor.gone) continue;
      const p = this.place(actor.x, actor.mark.z);
      const u = this.unit() * p.scale;
      const k = u * FIGURE_UNIT * actor.entry.scale;
      const lift = actor.hover(this.elapsed, still) * u;
      const pose = actor.pose(this.elapsed, still);
      const root = actor.root(this.elapsed, still);
      const { figure, tint } = actor.entry;
      const place = (x: number, y: number) => {
        g.translate(x, y);
        g.scale(k * actor.facing, k);
        // falls and heavy idles turn the whole figure about its feet
        g.translate(root.dx, root.dy);
        g.rotate(root.rot);
      };

      g.save();
      // hard offset shadow: the figure lifted off the page
      place(p.x + u * 0.16, p.y - lift + u * 0.07);
      g.globalAlpha = 0.5 * actor.fade;
      paintFigure(g, figure, "ink", tint ?? "hero", pose, { flat: INK.black, painted: paintedFor(actor.spriteKey) });
      g.restore();

      g.save();
      g.globalAlpha = actor.fade;
      place(p.x, p.y - lift);
      paintFigure(g, figure, "ink", tint ?? "hero", pose, { painted: paintedFor(actor.spriteKey) });
      // A brief tint, not a white-out: big figures filled solid strobe on every hit.
      if (actor.flash > 0.65 && this.flashes > 0.5 && actor.deadFor < 0) {
        g.globalAlpha = actor.entry.scale > 1.3 ? 0.2 : 0.35;
        paintFigure(g, figure, "ink", tint ?? "hero", pose, { flat: INK.bone, painted: paintedFor(actor.spriteKey) });
      }
      g.restore();

      if (actor.heal > 0) {
        for (let i = 0; i < 5; i++) {
          const rise = (1 - actor.heal) * u * 2.2 + i * u * 0.35;
          const x = p.x + Math.sin(i * 2.4) * u * 0.7;
          const s = u * 0.14 * actor.heal;
          this.poly([x, p.y - rise - s * 2, x + s, p.y - rise, x, p.y - rise + s * 2, x - s, p.y - rise], "#6ee7a8");
        }
      }
    }
  }

  private paintFx(dt: number): void {
    const g = this.ctx;
    for (const s of this.slashes) {
      s.age += dt;
      const t = s.age / 0.22;
      if (t >= 1) continue;
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.angle);
      const len = s.length * (0.6 + t * 0.7);
      const thick = s.length * 0.09 * (1 - t);
      this.poly([-len / 2, 0, 0, -thick, len / 2, 0, 0, thick * 0.4], s.color);
      g.restore();
    }
    this.slashes = this.slashes.filter((s) => s.age < 0.22);

    for (const s of this.shards) {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += this.unit() * 9 * dt;
      s.rot += s.spin * dt;
      if (s.age >= s.life) continue;
      const r = s.size * (1 - s.age / s.life) * 1.6;
      this.poly(
        [s.x + Math.cos(s.rot) * r * 1.8, s.y + Math.sin(s.rot) * r * 1.8, s.x + Math.cos(s.rot + 2.4) * r, s.y + Math.sin(s.rot + 2.4) * r, s.x + Math.cos(s.rot - 2.4) * r, s.y + Math.sin(s.rot - 2.4) * r],
        s.color
      );
    }
    this.shards = this.shards.filter((s) => s.age < s.life);

    if (this.speedLines > 0) {
      const { width: w, height: h } = this;
      const cx = w / 2;
      const cy = h / 2;
      const far = Math.hypot(w, h) / 2;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.05;
        const inner = far * (0.62 + ((i * 7) % 5) * 0.05);
        this.poly(
          [cx + Math.cos(a) * inner, cy + Math.sin(a) * inner, cx + Math.cos(a - 0.018) * far * 1.2, cy + Math.sin(a - 0.018) * far * 1.2, cx + Math.cos(a + 0.018) * far * 1.2, cy + Math.sin(a + 0.018) * far * 1.2],
          `rgba(11,10,20,${this.speedLines * 0.7})`
        );
      }
    }
  }
}
