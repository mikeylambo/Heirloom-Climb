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
  flames: THREE.Mesh[];
  halos: THREE.Sprite[];
  baseIntensity: number;
  phase: number;
}

interface SlashArcFx {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  startRot: number;
  endRot: number;
}

/**
 * Cathedral-Grade Reusable HD-2D Battle Diorama built on @slu/web-shell LookKit & FeelDirector.
 * Features normal-mapped stone & pixel billboards, embroidered battle runner, vaulted gothic arches,
 * volumetric moonlit god-ray shafts, 3-candle candelabras, dynamic slash arcs, boss telegraph runes,
 * tilt-shift bokeh DoF, and reflective Flooded Catacombs water.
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
  private readonly carpetMesh: THREE.Mesh;
  private readonly backWallMesh: THREE.Mesh;
  private readonly godRays: THREE.Mesh[] = [];
  private readonly ambientLight: THREE.HemisphereLight;
  private readonly moonLight: THREE.DirectionalLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly candles: CandleStand[] = [];
  private readonly motes: THREE.Points;
  private readonly motePhases: Float32Array;
  private readonly actors = new Map<string, PixelBillboard>();
  private readonly slashArcs: SlashArcFx[] = [];
  private readonly bossRuneRing: THREE.Mesh;
  private bossRuneTargetId: string | null = null;

  private readonly baseCameraPos = new THREE.Vector3(0, 2.85, 8.6);
  private readonly baseCameraLook = new THREE.Vector3(0, 1.25, -0.45);
  private cameraZoomTarget = 0;
  private cameraZoom = 0;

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
    this.renderer.toneMappingExposure = 1.22;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#07050f");
    this.scene.fog = new THREE.FogExp2("#0c081a", 0.022);

    this.camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.2, 60);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(this.baseCameraLook);

    this.hd2dTuned = tunables.define("hd2d", {
      fov: { min: 22, max: 48, step: 1, default: 32 },
      dofBlur: { min: 0, max: 7, step: 0.2, default: 3.0 },
      dofFocusY: { min: 0.2, max: 0.7, step: 0.02, default: 0.45 },
      candleIntensity: { min: 0.5, max: 6, step: 0.1, default: 3.3 },
      flickerAmount: { min: 0, max: 1, step: 0.05, default: 0.3 }
    });

    this.look = createLook({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      particles: 750
    });

    // Crisp gothic HD-2D post-processing calibration
    this.look.post.tuned.values.bloomThreshold = 0.62;
    this.look.post.tuned.values.bloomStrength = 0.72;
    this.look.post.tuned.values.bloomRadius = 0.56;
    this.look.post.tuned.values.vignetteAmount = 0.52;
    this.look.post.tuned.values.grainAmount = 0.016;
    this.look.post.tuned.values.saturation = 1.14;

    this.dofPass = new BokehDofPass();
    this.look.post.composer.passes.splice(2, 0, this.dofPass);

    this.feel = new FeelDirector({
      vfx: (id, ctx) => this.look.play(id, ctx),
      post: (id, amount) => this.look.pulse(id, amount),
      flash: (token, amount) => this.look.post.flashColor(token, amount),
      audio: (eventId) => options.onAudio?.(eventId)
    });

    // ─── LIGHTING ──────────────────────────────────────────────────────────
    this.ambientLight = new THREE.HemisphereLight("#7c68b8", "#161020", 0.85);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight("#ffe0b2", 1.25);
    this.keyLight.position.set(2.4, 9.0, 4.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 24;
    this.keyLight.shadow.camera.left = -8.5;
    this.keyLight.shadow.camera.right = 8.5;
    this.keyLight.shadow.camera.top = 6.5;
    this.keyLight.shadow.camera.bottom = -6.5;
    this.scene.add(this.keyLight);

    this.moonLight = new THREE.DirectionalLight("#8a70f0", 1.1);
    this.moonLight.position.set(-3.5, 6.2, -5.5);
    this.scene.add(this.moonLight);

    // ─── FLOOR & EMBROIDERED CATHEDRAL RUNNER ──────────────────────────────
    const floorTex = spriteManifest.getFlagstoneTextures("crypt");
    const floorGeo = new THREE.PlaneGeometry(20, 12);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex.map,
      normalMap: floorTex.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.78,
      metalness: 0.1
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    const carpetGeo = new THREE.PlaneGeometry(11.4, 2.35);
    carpetGeo.rotateX(-Math.PI / 2);
    const carpetMat = new THREE.MeshStandardMaterial({
      map: spriteManifest.getCarpetTexture("crypt"),
      roughness: 0.94,
      metalness: 0.04,
      transparent: true,
      opacity: 0.92
    });
    this.carpetMesh = new THREE.Mesh(carpetGeo, carpetMat);
    this.carpetMesh.position.set(0.3, 0.015, 0.25);
    this.carpetMesh.receiveShadow = true;
    this.scene.add(this.carpetMesh);

    // ─── GRAND CATHEDRAL BACKDROP WALL ─────────────────────────────────────
    const wallGeo = new THREE.PlaneGeometry(18.6, 10.4);
    const wallMat = new THREE.MeshBasicMaterial({
      map: spriteManifest.getBackdropTexture("crypt"),
      color: new THREE.Color("#e8e2ff")
    });
    this.backWallMesh = new THREE.Mesh(wallGeo, wallMat);
    this.backWallMesh.position.set(0, 3.65, -4.45);
    this.scene.add(this.backWallMesh);

    // ─── 3D GOTHIC ARCHITECTURE, SARCOPHAGI & GOD RAYS ─────────────────────
    this.buildGothicArchitecture();
    this.buildVolumetricGodRays();

    // 4 ornate multi-candle wrought-iron candelabras
    this.buildCandelabra(-4.3, -1.75, 0.3);
    this.buildCandelabra(4.5, -1.75, 1.9);
    this.buildCandelabra(-3.6, 1.95, 3.4);
    this.buildCandelabra(3.8, 1.95, 4.7);

    // Boss Telegraph Rotating Arcane Ground Rune Ring
    const runeGeo = new THREE.RingGeometry(0.95, 1.48, 32);
    runeGeo.rotateX(-Math.PI / 2);
    const runeMat = new THREE.MeshBasicMaterial({
      color: "#ff5c72",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.bossRuneRing = new THREE.Mesh(runeGeo, runeMat);
    this.bossRuneRing.position.y = 0.075;
    this.bossRuneRing.visible = false;
    this.scene.add(this.bossRuneRing);

    // Dark reflective rippling water layer (Flooded Catacombs)
    this.water = new WaterPlane(20, 12);
    this.scene.add(this.water.mesh);

    // Floating candle embers / cathedral dust motes
    const moteCount = 95;
    const positions = new Float32Array(moteCount * 3);
    this.motePhases = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 13;
      positions[i * 3 + 1] = 0.3 + Math.random() * 4.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 7;
      this.motePhases[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: "#ffd685",
      size: 0.08,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.motes = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.motes);

    this.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2));
  }

  private buildGothicArchitecture(): void {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: "#2b253a",
      roughness: 0.88,
      metalness: 0.1
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: "#433a59",
      roughness: 0.8,
      metalness: 0.18
    });
    const goldAccentMat = new THREE.MeshStandardMaterial({
      color: "#b8913b",
      roughness: 0.45,
      metalness: 0.75
    });

    // Fluted gothic columns with plinths & capitals
    const columns: [number, number, number][] = [
      [-6.0, -2.8, 1.0],
      [6.0, -2.8, 1.0],
      [-5.6, 0.3, 0.95],
      [5.8, 0.3, 0.95],
      // Foreground bokeh-framed columns
      [-5.3, 3.7, 1.25],
      [5.3, 3.7, 1.25]
    ];

    for (const [x, z, s] of columns) {
      const col = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * s, 0.46 * s, 6.8, 10), stoneMat);
      shaft.position.y = 3.4;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      col.add(shaft);

      // Stepped plinth base
      const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.25 * s, 0.38, 1.25 * s), trimMat);
      base1.position.y = 0.19;
      col.add(base1);
      const base2 = new THREE.Mesh(new THREE.BoxGeometry(1.0 * s, 0.28, 1.0 * s), stoneMat);
      base2.position.y = 0.52;
      col.add(base2);

      // Carved gold band & gothic capital
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 0.48 * s, 0.12, 10), goldAccentMat);
      ring.position.y = 4.9;
      col.add(ring);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22 * s, 0.36, 1.22 * s), trimMat);
      cap.position.y = 5.3;
      col.add(cap);

      col.position.set(x, 0, z);
      this.scene.add(col);
    }

    // Overhead gothic stone transverse vault rib framing the upper screen
    const archRib = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.28, 8, 28, Math.PI), stoneMat);
    archRib.position.set(0, 3.1, -2.8);
    this.scene.add(archRib);

    // Carved Royal Crypt Sarcophagi flanking left & right rear edges
    for (const sx of [-4.9, 5.1]) {
      const tomb = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 2.3), stoneMat);
      body.position.y = 0.36;
      body.castShadow = true;
      body.receiveShadow = true;
      tomb.add(body);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 2.42), trimMat);
      lid.position.y = 0.8;
      tomb.add(lid);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.2), goldAccentMat);
      crest.position.y = 0.91;
      tomb.add(crest);
      tomb.position.set(sx, 0, -1.2);
      tomb.rotation.y = sx < 0 ? 0.18 : -0.18;
      this.scene.add(tomb);
    }
  }

  private buildVolumetricGodRays(): void {
    const rayConfigs: { x: number; rotZ: number; width: number; opacity: number }[] = [
      { x: -1.35, rotZ: -0.22, width: 2.3, opacity: 0.11 },
      { x: 0.1, rotZ: -0.16, width: 3.1, opacity: 0.14 },
      { x: 1.55, rotZ: -0.11, width: 2.2, opacity: 0.09 }
    ];

    // Soft vertical gradient texture for volumetric shafts
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "rgba(255,255,255,0.0)");
    g.addColorStop(0.22, "rgba(255,255,255,0.85)");
    g.addColorStop(0.85, "rgba(255,255,255,0.18)");
    g.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 128);
    const hFade = ctx.createLinearGradient(0, 0, 64, 0);
    hFade.addColorStop(0, "rgba(0,0,0,1)");
    hFade.addColorStop(0.25, "rgba(0,0,0,0)");
    hFade.addColorStop(0.75, "rgba(0,0,0,0)");
    hFade.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = hFade;
    ctx.fillRect(0, 0, 64, 128);
    const rayTex = new THREE.CanvasTexture(c);

    for (const rc of rayConfigs) {
      const mat = new THREE.MeshBasicMaterial({
        map: rayTex,
        color: "#b79cff",
        transparent: true,
        opacity: rc.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rc.width, 8.2), mat);
      mesh.position.set(rc.x, 3.6, -2.2);
      mesh.rotation.z = rc.rotZ;
      this.scene.add(mesh);
      this.godRays.push(mesh);
    }
  }

  private createSoftGlowTexture(): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(255, 250, 220, 0.95)");
    g.addColorStop(0.28, "rgba(255, 196, 105, 0.45)");
    g.addColorStop(0.65, "rgba(255, 130, 45, 0.12)");
    g.addColorStop(1, "rgba(255, 100, 20, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  private buildCandelabra(x: number, z: number, phase: number): void {
    const group = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: "#1d1826", roughness: 0.55, metalness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: "#d4a942", roughness: 0.4, metalness: 0.8 });
    const waxMat = new THREE.MeshStandardMaterial({ color: "#efe6cc", roughness: 0.82 });
    const glowTex = this.createSoftGlowTexture();

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 0.22, 8), ironMat);
    foot.position.y = 0.11;
    group.add(foot);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.1, 1.55, 7), ironMat);
    stem.position.y = 0.94;
    group.add(stem);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.06), goldMat);
    crossbar.position.y = 1.68;
    group.add(crossbar);

    const flames: THREE.Mesh[] = [];
    const halos: THREE.Sprite[] = [];

    for (const [ox, oy] of [[-0.28, 1.72], [0, 1.84], [0.28, 1.72]] as const) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.08, 7), goldMat);
      cup.position.set(ox, oy, 0);
      group.add(cup);

      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.34, 7), waxMat);
      candle.position.set(ox, oy + 0.19, 0);
      group.add(candle);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.05, 0.22, 5),
        new THREE.MeshBasicMaterial({ color: "#ffe99e" })
      );
      flame.position.set(ox, oy + 0.45, 0);
      group.add(flame);
      flames.push(flame);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: "#ffb454",
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      halo.position.set(ox, oy + 0.48, 0.06);
      halo.scale.set(0.85, 0.85, 1);
      group.add(halo);
      halos.push(halo);
    }

    const light = new THREE.PointLight("#ffa447", 3.3, 12.0, 1.55);
    light.position.y = 2.45;
    group.add(light);

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.candles.push({ light, flames, halos, baseIntensity: 3.3, phase });
  }

  private spawnSlashArc(pos: THREE.Vector3, colorHex: string, heavy: boolean, fromHero: boolean): void {
    const geo = new THREE.RingGeometry(heavy ? 0.55 : 0.42, heavy ? 1.25 : 0.92, 18, 1, -0.9, 1.8);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y + 0.1, pos.z + 0.35);
    const startRot = fromHero ? 0.9 : Math.PI - 0.9;
    const endRot = fromHero ? -1.1 : Math.PI + 1.1;
    mesh.rotation.z = startRot;
    this.scene.add(mesh);
    this.slashArcs.push({ mesh, age: 0, life: heavy ? 0.28 : 0.2, startRot, endRot });
  }

  setBiome(biome: BiomeId): void {
    if (this.biome === biome) return;
    this.biome = biome;
    const isCat = biome === "catacombs";

    this.scene.background = new THREE.Color(isCat ? "#03101a" : "#07050f");
    this.scene.fog = new THREE.FogExp2(isCat ? "#06202e" : "#0c081a", isCat ? 0.028 : 0.022);

    const floorTex = spriteManifest.getFlagstoneTextures(biome);
    const floorMat = this.floorMesh.material as THREE.MeshStandardMaterial;
    floorMat.map = floorTex.map;
    floorMat.normalMap = floorTex.normalMap;
    floorMat.needsUpdate = true;

    const carpetMat = this.carpetMesh.material as THREE.MeshStandardMaterial;
    carpetMat.map = spriteManifest.getCarpetTexture(biome);
    carpetMat.opacity = isCat ? 0.5 : 0.92;
    carpetMat.needsUpdate = true;

    const wallMat = this.backWallMesh.material as THREE.MeshBasicMaterial;
    wallMat.map = spriteManifest.getBackdropTexture(biome);
    wallMat.color.set(isCat ? "#ccf7ff" : "#e8e2ff");
    wallMat.needsUpdate = true;

    this.ambientLight.color.set(isCat ? "#40a8ba" : "#7c68b8");
    this.keyLight.color.set(isCat ? "#b8f6fa" : "#ffe0b2");
    this.moonLight.color.set(isCat ? "#47f5eb" : "#8a70f0");

    for (const ray of this.godRays) {
      (ray.material as THREE.MeshBasicMaterial).color.set(isCat ? "#6ef5ed" : "#b79cff");
    }
    for (const c of this.candles) {
      c.light.color.set(isCat ? "#52f7ee" : "#ffa447");
      for (const fl of c.flames) (fl.material as THREE.MeshBasicMaterial).color.set(isCat ? "#b3fffb" : "#ffe99e");
      for (const ha of c.halos) (ha.material as THREE.SpriteMaterial).color.set(isCat ? "#5cf7ef" : "#ffb454");
    }

    (this.motes.material as THREE.PointsMaterial).color.set(isCat ? "#7afff6" : "#ffd685");
    this.water.setVisible(isCat);
  }

  setQuality(quality: "low" | "med" | "high"): void {
    this.quality = quality;
    this.look.post.tuned.values.quality = quality;
    this.look.post.tuned.values.bloom = quality !== "low";
    this.dofPass.setParams({ enabled: quality !== "low", blurRadius: quality === "high" ? 3.0 : 2.0 });
    this.renderer.shadowMap.enabled = quality !== "low";
    for (const r of this.godRays) r.visible = quality !== "low";
  }

  setAccessibility(opts: { reducedMotion: boolean; flashes: number }): void {
    this.reducedMotion = opts.reducedMotion;
    this.look.setAccessibility({ reducedMotion: opts.reducedMotion, flashes: opts.flashes });
  }

  setShowcaseActor(spriteKey: string, auraColor?: string): void {
    this.clearActors();
    this.bossRuneTargetId = null;
    this.bossRuneRing.visible = false;
    this.cameraZoomTarget = 0.45;
    const hero = new PixelBillboard({
      texture: spriteManifest.getTexture(spriteKey),
      normalMap: spriteManifest.getNormalMap(spriteKey),
      width: 2.45,
      height: 2.45,
      facing: "right",
      auraColor
    });
    hero.setHome(0, 0, 0.35);
    this.scene.add(hero.root);
    this.actors.set("hero", hero);
  }

  syncBattleActors(hero: CombatantState, enemies: CombatantState[], heroAuraColor?: string): void {
    this.clearActors();
    this.bossRuneTargetId = null;
    this.bossRuneRing.visible = false;
    this.cameraZoomTarget = enemies.some((e) => e.isBoss) ? 0.3 : 0;

    const heroActor = new PixelBillboard({
      texture: spriteManifest.getTexture(hero.spriteKey),
      normalMap: spriteManifest.getNormalMap(hero.spriteKey),
      width: 2.35,
      height: 2.35,
      facing: "right",
      auraColor: heroAuraColor
    });
    heroActor.setHome(-2.35, 0, 0.25);
    this.scene.add(heroActor.root);
    this.actors.set(hero.id, heroActor);

    const count = enemies.length;
    for (let i = 0; i < count; i++) {
      const e = enemies[i]!;
      const size = e.isBoss ? 3.5 : e.isRival ? 2.6 : 2.15;
      const aura = e.isBoss ? "#ff4d6d" : e.isRival ? "#ff7744" : e.isNemesis ? "#f5d061" : undefined;
      const actor = new PixelBillboard({
        texture: spriteManifest.getTexture(e.spriteKey),
        normalMap: spriteManifest.getNormalMap(e.spriteKey),
        width: size,
        height: size,
        facing: "left",
        auraColor: aura
      });

      let ex = 2.35;
      let ez = 0.2;
      if (count === 2) {
        ex = i === 0 ? 1.8 : 3.35;
        ez = i === 0 ? 0.65 : -0.5;
      } else if (count === 3) {
        const coords: [number, number][] = [[1.55, 0.7], [2.8, -0.45], [3.75, 0.5]];
        [ex, ez] = coords[i]!;
      } else if (count >= 4) {
        const coords: [number, number][] = [[1.35, 0.8], [2.45, -0.6], [3.25, 0.65], [4.15, -0.35]];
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

  setBossTelegraph(unitId: string | null): void {
    this.bossRuneTargetId = unitId;
    this.bossRuneRing.visible = unitId !== null;
    if (unitId) {
      const a = this.actors.get(unitId);
      if (a) {
        this.bossRuneRing.position.set(a.homePosition.x, 0.08, a.homePosition.z);
        a.triggerWindup(true);
      }
    }
  }

  playAttackVisual(attackerId: string, targetId: string, heavy: boolean, crit: boolean): void {
    if (this.bossRuneTargetId === attackerId) this.setBossTelegraph(null);
    const atk = this.actors.get(attackerId);
    const tgt = this.actors.get(targetId);
    if (atk && tgt) {
      atk.triggerLunge(tgt.homePosition, heavy || crit);
      tgt.triggerHit(crit ? "#ffe066" : "#ff3d4d");
      const impactPos = tgt.getCenterWorldPosition();
      const dir = new THREE.Vector3().subVectors(tgt.homePosition, atk.homePosition).normalize();
      const slashColor = crit ? "#ffe678" : attackerId === "hero" ? "#7df7ff" : "#ff5268";
      this.spawnSlashArc(impactPos, slashColor, heavy || crit, attackerId === "hero");

      this.look.vfx.play("fx.impact.burst", {
        position: impactPos,
        direction: dir,
        scale: crit ? 1.45 : heavy ? 1.2 : 0.85,
        tint: crit ? "highlight" : attackerId === "hero" ? "ember" : "danger"
      });
      if (crit || heavy) {
        this.feel.impact("hit.heavy", { position: impactPos, direction: dir });
        this.look.post.pulse("chromatic.hit", crit ? 0.72 : 0.38);
      } else {
        this.feel.impact("hit.light", { position: impactPos, direction: dir });
      }
    }
  }

  playTitleBurst(): void {
    const hero = this.actors.get("hero");
    if (!hero) return;
    const pos = hero.getCenterWorldPosition();
    this.look.vfx.play("fx.shockwave.ring", { position: pos, scale: 1.55, tint: "highlight" });
    this.look.post.pulse("bloom.flare", 0.85);
  }

  playDeathVisual(unitId: string, isBoss: boolean): void {
    if (this.bossRuneTargetId === unitId) this.setBossTelegraph(null);
    const actor = this.actors.get(unitId);
    if (!actor) return;
    actor.triggerDeath();
    const pos = actor.getCenterWorldPosition();
    this.look.vfx.play(isBoss ? "fx.explosion" : "fx.smoke.puff", {
      position: pos,
      scale: isBoss ? 1.9 : 1.05,
      tint: isBoss ? "highlight" : "soul"
    });
    if (isBoss || unitId === "hero") {
      this.feel.impact("hit.kill", { position: pos });
      this.look.post.pulse("vignette.squeeze", 0.75);
    }
  }

  playVictoryCelebration(): void {
    const hero = this.actors.get("hero");
    if (!hero) return;
    hero.triggerVictoryHop();
    this.look.vfx.play("fx.impact.burst", {
      position: hero.getHeadWorldPosition(),
      scale: 1.5,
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

  stepAndRender(realDt: number): { simDt: number; presentationDt: number } {
    const clampedDt = Math.min(realDt, 0.05);
    const step = this.feel.step(clampedDt);
    const dt = step.presentationDt;
    this.elapsed += dt;

    const t = this.hd2dTuned;
    const targetFov = Number(t.fov ?? 32);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
    this.dofPass.setParams({
      enabled: this.quality !== "low",
      blurRadius: Number(t.dofBlur ?? 3.0),
      focusY: Number(t.dofFocusY ?? 0.45)
    });

    // Flicker 3-candle candelabras & additive glow halos
    const baseCandle = Number(t.candleIntensity ?? 3.3);
    const flickerAmt = Number(t.flickerAmount ?? 0.3);
    for (const c of this.candles) {
      const f =
        Math.sin(this.elapsed * 9.2 + c.phase) * 0.5 +
        Math.sin(this.elapsed * 21.7 + c.phase * 2.1) * 0.35 +
        Math.sin(this.elapsed * 3.4 + c.phase) * 0.15;
      c.light.intensity = baseCandle * (1 + f * flickerAmt);
      for (let i = 0; i < c.flames.length; i++) {
        c.flames[i]!.scale.set(1 + f * 0.12, 1 + f * 0.25, 1 + f * 0.12);
        const hs = 0.82 + f * 0.16;
        c.halos[i]!.scale.set(hs, hs, 1);
      }
    }

    // Subtle volumetric god-ray breathing
    for (let i = 0; i < this.godRays.length; i++) {
      const ray = this.godRays[i]!;
      const mat = ray.material as THREE.MeshBasicMaterial;
      mat.opacity = (i === 1 ? 0.14 : 0.1) * (0.85 + Math.sin(this.elapsed * 0.8 + i * 1.4) * 0.15);
    }

    // Boss telegraph rune ring animation
    if (this.bossRuneRing.visible) {
      this.bossRuneRing.rotation.z = this.elapsed * 2.4;
      const mat = this.bossRuneRing.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.55 + Math.sin(this.elapsed * 14) * 0.28;
      this.bossRuneRing.scale.setScalar(1 + Math.sin(this.elapsed * 10) * 0.08);
    }

    // Animate 3D crescent slash arcs
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i]!;
      s.age += dt;
      if (s.age >= s.life) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.slashArcs.splice(i, 1);
        continue;
      }
      const u = s.age / s.life;
      s.mesh.rotation.z = THREE.MathUtils.lerp(s.startRot, s.endRot, u);
      s.mesh.scale.setScalar(0.85 + u * 0.45);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.95;
    }

    // Drift embers upward through light beams
    const posAttr = this.motes.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + dt * 0.24;
      if (y > 5.0) y = 0.3;
      const x = posAttr.getX(i) + Math.sin(this.elapsed * 0.95 + this.motePhases[i]!) * dt * 0.1;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    if (this.biome === "catacombs") this.water.update(this.elapsed);
    for (const actor of this.actors.values()) actor.update(dt, this.elapsed);

    // Smooth cinematic camera breathing + zoom + trauma shake
    this.cameraZoom = THREE.MathUtils.lerp(this.cameraZoom, this.cameraZoomTarget, Math.min(1, dt * 3));
    const sway = this.reducedMotion ? 0 : 1;
    const shakeX = this.feel.shake.offset.x * 0.45 * sway;
    const shakeY = this.feel.shake.offset.y * 0.45 * sway;
    this.camera.position.set(
      this.baseCameraPos.x + Math.sin(this.elapsed * 0.35) * 0.16 * sway + shakeX,
      this.baseCameraPos.y + Math.cos(this.elapsed * 0.27) * 0.06 * sway + shakeY - this.cameraZoom * 0.22,
      this.baseCameraPos.z - this.cameraZoom * 1.15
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
