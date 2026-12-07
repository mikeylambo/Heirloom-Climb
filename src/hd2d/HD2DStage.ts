import * as THREE from "three";
import { createLook, type LookKit } from "@slu/web-shell/look/three";
import { FeelDirector } from "@slu/web-shell/feel";
import { tunables } from "@slu/web-shell/tuning";
import { spriteManifest } from "../art/SpriteManifest";
import type { BiomeId, CombatantState } from "../sim/types";
import { BokehDofPass } from "./BokehDofPass";
import { PixelBillboard } from "./PixelBillboard";
import { WaterPlane } from "./WaterPlane";

export interface HD2DStageOptions {
  canvas: HTMLCanvasElement;
  onAudio?: (eventId: string) => void;
}

interface CandleStand {
  light: THREE.PointLight;
  flame: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

/**
 * Reusable HD-2D Battle Diorama Stage built directly on @slu/web-shell's LookKit & FeelDirector.
 * Designed so future SLU games can reuse src/hd2d/ as a drop-in HD-2D renderer module.
 */
export class HD2DStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly look: LookKit;
  readonly feel: FeelDirector;

  private readonly dofPass: BokehDofPass;
  private readonly water: WaterPlane;
  private readonly floorMesh: THREE.Mesh;
  private readonly backWallMesh: THREE.Mesh;
  private readonly ambientLight: THREE.HemisphereLight;
  private readonly moonLight: THREE.DirectionalLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly candles: CandleStand[] = [];
  private readonly motes: THREE.Points;
  private readonly motePhases: Float32Array;
  private readonly actors = new Map<string, PixelBillboard>();
  private readonly baseCameraPos = new THREE.Vector3(0, 3.05, 8.9);
  private readonly baseCameraLook = new THREE.Vector3(0, 1.15, -0.3);

  private biome: BiomeId = "crypt";
  private elapsed = 0;
  private quality: "low" | "med" | "high" = "high";
  private reducedMotion = false;
  private readonly hd2dTuned: {
    fov: number;
    dofBlur: number;
    dofFocusY: number;
    candleIntensity: number;
    flickerAmount: number;
  };

  constructor(options: HD2DStageOptions) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: false,
      powerPreference: "high-performance"
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#090712");
    this.scene.fog = new THREE.FogExp2("#0d0a1a", 0.048);

    this.camera = new THREE.PerspectiveCamera(33, 16 / 9, 0.2, 60);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(this.baseCameraLook);

    // Register live HD-2D tunables for ?tune panel
    this.hd2dTuned = tunables.define("hd2d", {
      fov: { min: 22, max: 50, step: 1, default: 33 },
      dofBlur: { min: 0, max: 7, step: 0.2, default: 3.4 },
      dofFocusY: { min: 0.2, max: 0.7, step: 0.02, default: 0.44 },
      candleIntensity: { min: 0.5, max: 6, step: 0.1, default: 2.9 },
      flickerAmount: { min: 0, max: 1, step: 0.05, default: 0.32 }
    });

    // Wire @slu/web-shell LookKit (PostStack + GPU instanced VfxRuntime)
    this.look = createLook({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      particles: 600
    });

    // Tune SLU post stack for gothic HD-2D clarity
    this.look.post.tuned.values.bloomThreshold = 0.68;
    this.look.post.tuned.values.bloomStrength = 0.62;
    this.look.post.tuned.values.bloomRadius = 0.52;
    this.look.post.tuned.values.vignetteAmount = 0.48;
    this.look.post.tuned.values.grainAmount = 0.018;
    this.look.post.tuned.values.saturation = 1.12;

    // Insert our reusable Tilt-Shift Bokeh DoF pass into LookKit's composer
    this.dofPass = new BokehDofPass();
    this.look.post.composer.passes.splice(2, 0, this.dofPass);

    // Wire @slu/web-shell FeelDirector (hitstop + trauma shake + VFX + post + audio)
    this.feel = new FeelDirector({
      vfx: (id, ctx) => this.look.play(id, ctx),
      post: (id, amount) => this.look.pulse(id, amount),
      flash: (token, amount) => this.look.post.flashColor(token, amount),
      audio: (eventId) => options.onAudio?.(eventId)
    });

    // ─── LIGHTING ──────────────────────────────────────────────────────────
    this.ambientLight = new THREE.HemisphereLight("#6a5a9e", "#140e1c", 0.75);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight("#ffd9a8", 1.15);
    this.keyLight.position.set(2.5, 8.5, 4.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 22;
    this.keyLight.shadow.camera.left = -8;
    this.keyLight.shadow.camera.right = 8;
    this.keyLight.shadow.camera.top = 6;
    this.keyLight.shadow.camera.bottom = -6;
    this.scene.add(this.keyLight);

    this.moonLight = new THREE.DirectionalLight("#7b62d9", 0.95);
    this.moonLight.position.set(-4, 5.5, -5.5);
    this.scene.add(this.moonLight);

    // ─── ARCHITECTURE ──────────────────────────────────────────────────────
    const floorGeo = new THREE.PlaneGeometry(18, 11);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: spriteManifest.getFlagstoneTexture("crypt"),
      roughness: 0.92,
      metalness: 0.04
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    const wallGeo = new THREE.PlaneGeometry(18, 8.4);
    const wallMat = new THREE.MeshStandardMaterial({
      map: spriteManifest.getBackdropTexture("crypt"),
      roughness: 0.95,
      metalness: 0.04,
      emissive: new THREE.Color("#2a1d4d"),
      emissiveIntensity: 0.25
    });
    this.backWallMesh = new THREE.Mesh(wallGeo, wallMat);
    this.backWallMesh.position.set(0, 4.15, -3.9);
    this.scene.add(this.backWallMesh);

    // Carved gothic stone pillars (midground + foreground bokeh-framing pillars)
    this.buildPillars();

    // 4 ornate candle stands with flickering flames & real PointLights
    this.buildCandleStand(-4.4, -1.6, 0.3);
    this.buildCandleStand(4.4, -1.6, 1.9);
    this.buildCandleStand(-3.2, 1.85, 3.4);
    this.buildCandleStand(3.2, 1.85, 4.7);

    // Reflective dark water layer (shown in Flooded Catacombs)
    this.water = new WaterPlane(18, 11);
    this.scene.add(this.water.mesh);

    // Floating candle embers / atmospheric dust motes
    const moteCount = 65;
    const positions = new Float32Array(moteCount * 3);
    this.motePhases = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 1] = 0.4 + Math.random() * 4.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;
      this.motePhases[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: "#ffcf78",
      size: 0.075,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.motes = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.motes);

    this.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2));
  }

  private buildPillars(): void {
    const pillarMat = new THREE.MeshStandardMaterial({
      color: "#2a2538",
      roughness: 0.9,
      metalness: 0.08
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: "#3d3652",
      roughness: 0.85,
      metalness: 0.12
    });

    const placements: [number, number, number][] = [
      [-6.1, -2.5, 0.95],
      [6.1, -2.5, 0.95],
      [-2.5, -3.2, 0.72],
      [2.5, -3.2, 0.72],
      // Foreground corner pillars that catch crisp bokeh blur
      [-5.1, 3.6, 1.15],
      [5.1, 3.6, 1.15]
    ];

    for (const [x, z, scale] of placements) {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.85 * scale, 6.5, 0.85 * scale), pillarMat);
      shaft.position.y = 3.25;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      g.add(shaft);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15 * scale, 0.45, 1.15 * scale), capMat);
      base.position.y = 0.225;
      g.add(base);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18 * scale, 0.4, 1.18 * scale), capMat);
      cap.position.y = 5.6;
      g.add(cap);

      g.position.set(x, 0, z);
      this.scene.add(g);
    }
  }

  private buildCandleStand(x: number, z: number, phase: number): void {
    const group = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: "#221e2b", roughness: 0.65, metalness: 0.7 });
    const waxMat = new THREE.MeshStandardMaterial({ color: "#e8dfc5", roughness: 0.85 });

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.55, 6), ironMat);
    stem.position.y = 0.78;
    group.add(stem);

    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.12, 8), ironMat);
    dish.position.y = 1.56;
    group.add(dish);

    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.42, 7), waxMat);
    candle.position.y = 1.82;
    group.add(candle);

    const flameMat = new THREE.MeshBasicMaterial({ color: "#ffcf6e" });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), flameMat);
    flame.position.y = 2.15;
    group.add(flame);

    const light = new THREE.PointLight("#ff9f45", 2.9, 10.5, 1.7);
    light.position.y = 2.35;
    group.add(light);

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.candles.push({ light, flame, baseIntensity: 2.9, phase });
  }

  setBiome(biome: BiomeId): void {
    if (this.biome === biome) return;
    this.biome = biome;
    const isCat = biome === "catacombs";

    this.scene.background = new THREE.Color(isCat ? "#04111a" : "#090712");
    this.scene.fog = new THREE.FogExp2(isCat ? "#07202b" : "#0d0a1a", isCat ? 0.056 : 0.048);

    const floorMat = this.floorMesh.material as THREE.MeshStandardMaterial;
    floorMat.map = spriteManifest.getFlagstoneTexture(biome);
    floorMat.needsUpdate = true;

    const wallMat = this.backWallMesh.material as THREE.MeshStandardMaterial;
    wallMat.map = spriteManifest.getBackdropTexture(biome);
    wallMat.emissive.set(isCat ? "#114857" : "#2a1d4d");
    wallMat.needsUpdate = true;

    this.ambientLight.color.set(isCat ? "#3c99a8" : "#6a5a9e");
    this.keyLight.color.set(isCat ? "#a8f0f5" : "#ffd9a8");
    this.moonLight.color.set(isCat ? "#38e8df" : "#7b62d9");

    for (const c of this.candles) {
      c.light.color.set(isCat ? "#4af2ea" : "#ff9f45");
      (c.flame.material as THREE.MeshBasicMaterial).color.set(isCat ? "#8ffffa" : "#ffcf6e");
    }

    (this.motes.material as THREE.PointsMaterial).color.set(isCat ? "#7afff6" : "#ffcf78");
    this.water.setVisible(isCat);
  }

  setQuality(quality: "low" | "med" | "high"): void {
    this.quality = quality;
    this.look.post.tuned.values.quality = quality;
    this.look.post.tuned.values.bloom = quality !== "low";
    this.dofPass.setParams({ enabled: quality !== "low", blurRadius: quality === "high" ? 3.5 : 2.3 });
    this.renderer.shadowMap.enabled = quality !== "low";
  }

  setAccessibility(opts: { reducedMotion: boolean; flashes: number }): void {
    this.reducedMotion = opts.reducedMotion;
    this.look.setAccessibility({ reducedMotion: opts.reducedMotion, flashes: opts.flashes });
  }

  /** Spawns / replaces the active diorama actors for a battle or showcase (Title/Vane Hall). */
  setShowcaseActor(spriteKey: string, auraColor?: string): void {
    this.clearActors();
    const hero = new PixelBillboard({
      texture: spriteManifest.getTexture(spriteKey),
      width: 2.1,
      height: 2.1,
      facing: "right",
      auraColor
    });
    hero.setHome(0, 0, 0.25);
    this.scene.add(hero.root);
    this.actors.set("hero", hero);
  }

  syncBattleActors(hero: CombatantState, enemies: CombatantState[], heroAuraColor?: string): void {
    this.clearActors();

    const heroActor = new PixelBillboard({
      texture: spriteManifest.getTexture(hero.spriteKey),
      width: 2.05,
      height: 2.05,
      facing: "right",
      auraColor: heroAuraColor
    });
    heroActor.setHome(-2.45, 0, 0.25);
    this.scene.add(heroActor.root);
    this.actors.set(hero.id, heroActor);

    const count = enemies.length;
    for (let i = 0; i < count; i++) {
      const e = enemies[i]!;
      const size = e.isBoss ? 3.15 : e.isRival ? 2.4 : 1.95;
      const aura = e.isBoss ? "#ff4d6d" : e.isRival ? "#ff7744" : e.isNemesis ? "#f5d061" : undefined;
      const actor = new PixelBillboard({
        texture: spriteManifest.getTexture(e.spriteKey),
        width: size,
        height: size,
        facing: "left",
        auraColor: aura
      });

      // Stagger enemy formation cleanly in 3D depth so silhouettes never overlap
      let ex = 2.3;
      let ez = 0.2;
      if (count === 2) {
        ex = i === 0 ? 1.85 : 3.25;
        ez = i === 0 ? 0.55 : -0.55;
      } else if (count === 3) {
        const coords: [number, number][] = [[1.65, 0.65], [2.75, -0.35], [3.65, 0.45]];
        [ex, ez] = coords[i]!;
      } else if (count >= 4) {
        const coords: [number, number][] = [[1.45, 0.75], [2.45, -0.55], [3.2, 0.6], [4.0, -0.35]];
        [ex, ez] = coords[Math.min(i, 3)]!;
      }
      actor.setHome(ex, 0, ez);
      this.scene.add(actor.root);
      this.actors.set(e.id, actor);
    }
  }

  clearActors(): void {
    for (const actor of this.actors.values()) {
      this.scene.remove(actor.root);
      actor.dispose();
    }
    this.actors.clear();
  }

  getActor(id: string): PixelBillboard | undefined {
    return this.actors.get(id);
  }

  playAttackVisual(attackerId: string, targetId: string, heavy: boolean, crit: boolean): void {
    const atk = this.actors.get(attackerId);
    const tgt = this.actors.get(targetId);
    if (atk && tgt) {
      atk.triggerLunge(tgt.homePosition, heavy || crit);
      tgt.triggerHit(crit ? "#ffe066" : "#ff3d4d");
      const impactPos = tgt.getCenterWorldPosition();
      const dir = new THREE.Vector3().subVectors(tgt.homePosition, atk.homePosition).normalize();
      this.look.vfx.play("fx.impact.burst", {
        position: impactPos,
        direction: dir,
        scale: crit ? 1.35 : heavy ? 1.15 : 0.8,
        tint: crit ? "highlight" : attackerId === "hero" ? "ember" : "danger"
      });
      if (crit || heavy) {
        this.feel.impact("hit.heavy", { position: impactPos, direction: dir });
        this.look.post.pulse("chromatic.hit", crit ? 0.65 : 0.35);
      } else {
        this.feel.impact("hit.light", { position: impactPos, direction: dir });
      }
    }
  }

  playTitleBurst(): void {
    const hero = this.actors.get("hero");
    if (!hero) return;
    const pos = hero.getCenterWorldPosition();
    this.look.vfx.play("fx.shockwave.ring", { position: pos, scale: 1.4, tint: "highlight" });
    this.look.post.pulse("bloom.flare", 0.75);
  }

  playDeathVisual(unitId: string, isBoss: boolean): void {
    const actor = this.actors.get(unitId);
    if (!actor) return;
    actor.triggerDeath();
    const pos = actor.getCenterWorldPosition();
    this.look.vfx.play(isBoss ? "fx.explosion" : "fx.smoke.puff", {
      position: pos,
      scale: isBoss ? 1.8 : 1.0,
      tint: isBoss ? "highlight" : "soul"
    });
    if (isBoss || unitId === "hero") {
      this.feel.impact("hit.kill", { position: pos });
      this.look.post.pulse("vignette.squeeze", 0.7);
    }
  }

  playVictoryCelebration(): void {
    const hero = this.actors.get("hero");
    if (!hero) return;
    hero.triggerVictoryHop();
    this.look.vfx.play("fx.impact.burst", {
      position: hero.getHeadWorldPosition(),
      scale: 1.4,
      tint: "highlight"
    });
  }

  projectUnitHeadToScreen(unitId: string): { x: number; y: number } | null {
    const actor = this.actors.get(unitId);
    if (!actor) return null;
    const p = actor.getHeadWorldPosition().project(this.camera);
    if (p.z > 1) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: (p.x * 0.5 + 0.5) * rect.width,
      y: (-p.y * 0.5 + 0.5) * rect.height
    };
  }

  resize(width: number, height: number, dpr = 1): void {
    const clampedDpr = Math.min(dpr, this.quality === "low" ? 1 : 2);
    this.look.resize(width, height, clampedDpr);
    this.dofPass.setResolution(width * clampedDpr, height * clampedDpr);
  }

  /** Steps FeelDirector (returning simDt for combat) and renders the HD-2D frame. */
  stepAndRender(realDt: number): { simDt: number; presentationDt: number } {
    const clampedDt = Math.min(realDt, 0.05);
    const step = this.feel.step(clampedDt);
    const dt = step.presentationDt;
    this.elapsed += dt;

    // Apply live ?tune HD-2D values
    const t = this.hd2dTuned;
    const targetFov = Number(t.fov ?? 33);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
    this.dofPass.setParams({
      enabled: this.quality !== "low",
      blurRadius: Number(t.dofBlur ?? 3.4),
      focusY: Number(t.dofFocusY ?? 0.44)
    });

    // Flicker candles organically
    const baseCandle = Number(t.candleIntensity ?? 2.9);
    const flickerAmt = Number(t.flickerAmount ?? 0.32);
    for (const c of this.candles) {
      const f =
        Math.sin(this.elapsed * 9.5 + c.phase) * 0.5 +
        Math.sin(this.elapsed * 21.3 + c.phase * 2.1) * 0.35 +
        Math.sin(this.elapsed * 3.7 + c.phase) * 0.15;
      c.light.intensity = baseCandle * (1 + f * flickerAmt);
      c.flame.scale.set(1 + f * 0.12, 1 + f * 0.24, 1 + f * 0.12);
    }

    // Drift ambient embers gently upward
    const posAttr = this.motes.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + dt * 0.22;
      if (y > 4.6) y = 0.35;
      const x = posAttr.getX(i) + Math.sin(this.elapsed * 0.9 + this.motePhases[i]!) * dt * 0.08;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    // Animate water & all actors
    if (this.biome === "catacombs") this.water.update(this.elapsed);
    for (const actor of this.actors.values()) actor.update(dt, this.elapsed);

    // Subtle diorama sway + FeelDirector trauma shake
    const sway = this.reducedMotion ? 0 : 1;
    const shakeX = this.feel.shake.offset.x * 0.42 * sway;
    const shakeY = this.feel.shake.offset.y * 0.42 * sway;
    this.camera.position.set(
      this.baseCameraPos.x + Math.sin(this.elapsed * 0.38) * 0.14 * sway + shakeX,
      this.baseCameraPos.y + Math.cos(this.elapsed * 0.29) * 0.06 * sway + shakeY,
      this.baseCameraPos.z
    );
    this.camera.lookAt(this.baseCameraLook.x + shakeX * 0.4, this.baseCameraLook.y + shakeY * 0.4, this.baseCameraLook.z);

    this.look.update(dt);
    this.look.render();

    return { simDt: step.simDt, presentationDt: step.presentationDt };
  }

  dispose(): void {
    this.clearActors();
    this.water.dispose();
    this.look.dispose();
    this.renderer.dispose();
  }
}
