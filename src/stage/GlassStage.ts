import * as THREE from "three";
import { createLook, type LookKit } from "@slu/web-shell/look/three";
import { FeelDirector } from "@slu/web-shell/feel";
import { applyMotion } from "./motion";
import { boundsOf, glassGrad, paintPart } from "../art/figures/paint";
import { PANE_FX } from "../ui/paneFx";
import type { PaneId } from "../sim/types";
import { paintedFor, type PaintedImage } from "../art/figures/painted";
import { CONTACT, hitKind, type HitKind, type Part, type PartId } from "../art/figures/rig";
import { BIOME_GLASS, windowCanvas } from "../art/glassArt";
import type { BiomeId, Combatant } from "../sim/types";
import { Actor, FIGURE_UNIT, HERO_MARK, enemyMark, PORTRAIT_SPREAD } from "./actors";
import { BokehDofPass } from "./BokehDofPass";
import type { Quality, Stage } from "./types";
import { WaterPlane } from "./WaterPlane";

/** Texture pixels per figure unit. */
const TEX = 1.7;
const PAD = 8;

interface PartTexture {
  map: THREE.CanvasTexture;
  width: number;
  height: number;
  /** Centre of the cut-out, in figure units. */
  cx: number;
  cy: number;
}

let halo: THREE.CanvasTexture | null = null;
function haloTexture(): THREE.CanvasTexture {
  if (halo) return halo;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(4,3,10,0.85)");
  grad.addColorStop(0.55, "rgba(4,3,10,0.45)");
  grad.addColorStop(1, "rgba(4,3,10,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  halo = new THREE.CanvasTexture(c);
  return halo;
}

interface ActorView {
  actor: Actor;
  root: THREE.Group;
  joints: Map<PartId, THREE.Group>;
  rest: Map<PartId, THREE.Vector3>;
  materials: THREE.MeshStandardMaterial[];
  /** Set once a fallen foe has burst into shards. */
  shattered?: boolean;
  blob: THREE.Mesh;
}

/** A mark a blow leaves in the air: an arc, a streak, a ring. Glows, grows a little, fades. */
interface Mark {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  grow: number;
  /** Slides while it lives (a thrust carrying through, a drop falling). */
  drift: number;
  driftY: number;
  /** Seconds before it shows. */
  delay: number;
}

/** An arrow or a bolt in the air; it reaches its target on the contact frame. */
interface Missile {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
  /** Seconds before it leaves the hand, then seconds in the air. */
  wait: number;
  flight: number;
  arc: number;
}

interface Shard {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  age: number;
  life: number;
}

const partCache = new Map<string, PartTexture>();

/** How bright the window beams are, before each one's slow breathing. */
const SHAFT_OPACITY = 0.17;

function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function drawTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  return canvasTexture(canvas);
}

function partTexture(spriteKey: string, tint: Parameters<typeof paintPart>[3], part: Part): PartTexture {
  const key = `${spriteKey}:${part.id}`;
  let found = partCache.get(key);
  if (!found) {
    const b = boundsOf(part.panes);
    const w = b.x1 - b.x0 + PAD * 2;
    const h = b.y1 - b.y0 + PAD * 2;
    const map = drawTexture(Math.ceil(w * TEX), Math.ceil(h * TEX), (g) => {
      g.scale(TEX, TEX);
      g.translate(PAD - b.x0, PAD - b.y0);
      paintPart(g, part, "glass", tint, true);
      paintPart(g, part, "glass", tint, false);
    });
    found = { map, width: w, height: h, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 };
    partCache.set(key, found);
  }
  return found;
}

const paintedTextures = new Map<string, THREE.Texture>();

/** A painted part's image as a texture, made once per image. */
function paintedTexture(img: PaintedImage): THREE.Texture {
  let tex = paintedTextures.get(img.url);
  if (!tex) {
    tex = new THREE.Texture(img.image!);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    paintedTextures.set(img.url, tex);
  }
  return tex;
}

/** HD-2D: jointed stained-glass figures in a real room, lit through the windows. */
export class GlassStage implements Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.2, 90);
  private readonly look: LookKit;
  private readonly feel: FeelDirector;
  private readonly dof = new BokehDofPass();
  private readonly water = new WaterPlane(30, 16);
  private readonly views = new Map<string, ActorView>();
  private shards: Shard[] = [];
  private readonly room = new THREE.Group();
  private readonly windows: THREE.Mesh[] = [];
  private readonly shafts: THREE.Mesh[] = [];
  private readonly spots: THREE.SpotLight[] = [];
  private readonly candles: { light: THREE.PointLight | null; flame: THREE.Mesh; phase: number }[] = [];
  private readonly motes: THREE.Points;
  private readonly mist: THREE.Mesh[] = [];
  private readonly foreground: THREE.Group = new THREE.Group();
  private readonly hemi: THREE.HemisphereLight;
  private readonly rim: THREE.DirectionalLight;
  private readonly flare: THREE.PointLight;
  private readonly telegraphRing: THREE.Mesh;
  private mode: "showcase" | "battle" = "showcase";
  private telegraph: string | null = null;
  private biome: BiomeId = "crypt";
  private elapsed = 0;
  private punch = 0;
  private width = 1280;
  private height = 720;
  private quality: Quality = "high";
  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement, onAudio: (eventId: string) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene.background = new THREE.Color("#06060c");
    this.scene.fog = new THREE.Fog("#090916", 16, 44);

    this.look = createLook({ renderer: this.renderer, scene: this.scene, camera: this.camera, particles: 500 });
    const post = this.look.post.tuned.values;
    post.bloomThreshold = 0.82;
    post.bloomStrength = 0.5;
    post.bloomRadius = 0.5;
    post.vignetteAmount = 0.58;
    post.vignetteSoftness = 0.6;
    post.grainAmount = 0.022;
    post.saturation = 1.04;
    // Grade: cool, inky shadows and warm candle-gold highlights, like a nave lit from its windows.
    post.lift = 0.008;
    post.liftColor = "#283070";
    post.gain = 1.04;
    post.gainColor = "#fff6ec";
    post.gamma = 1;
    // the colour split on a blow was smearing the figures at 2x and 3x; keep a trace of it
    post.chromaticHit = 0.8;
    // a blow's bloom flare whited out both fighters; the marks carry the impact now
    post.bloomFlare = 0.15;
    this.look.post.composer.passes.splice(2, 0, this.dof);

    this.feel = new FeelDirector({
      // the shell's generic impact burst is a white sun over the target; each weapon draws its own mark instead
      vfx: (id, ctx) => {
        if (id !== "fx.impact.burst") this.look.play(id, ctx);
      },
      post: (id, amount) => this.look.pulse(id, amount),
      // a screen-wide colour flash on every heavy blow washed the hall out; keep a hint of it
      flash: (token, amount) => this.look.post.flashColor(token, amount * 0.35),
      audio: onAudio
    });

    this.hemi = new THREE.HemisphereLight("#4a548f", "#0c0910", 0.8);
    this.rim = new THREE.DirectionalLight("#8fa8ff", 2.1);
    this.rim.position.set(-3, 5, -4);
    const key = new THREE.DirectionalLight("#ffe6c4", 1.9);
    key.position.set(4, 6, 8);
    this.flare = new THREE.PointLight("#ffd98a", 0, 6);
    this.scene.add(this.hemi, this.rim, key, this.flare);

    this.buildRoom();
    this.scene.add(this.room, this.water.mesh);

    const ring = new THREE.RingGeometry(1.0, 1.35, 8);
    ring.rotateX(-Math.PI / 2);
    this.telegraphRing = new THREE.Mesh(
      ring,
      new THREE.MeshBasicMaterial({ color: "#ff3b52", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.telegraphRing.visible = false;
    this.scene.add(this.telegraphRing);

    const count = 260;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = Math.random() * 6.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 9 - 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: "#e6d3a4",
        size: 0.055,
        map: drawTexture(32, 32, (g) => {
          const dot = g.createRadialGradient(16, 16, 0, 16, 16, 16);
          dot.addColorStop(0, "rgba(255,255,255,1)");
          dot.addColorStop(0.35, "rgba(255,255,255,0.45)");
          dot.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = dot;
          g.fillRect(0, 0, 32, 32);
        }),
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.scene.add(this.motes);
    this.applyBiome();
  }

  /* ── room ───────────────────────────────────────────────────────────── */

  private buildRoom(): void {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const stone = drawTexture(1024, 1024, (g) => {
      g.fillStyle = "#07070b";
      g.fillRect(0, 0, 1024, 1024);
      for (let y = 0; y < 8; y++) {
        for (let x = -1; x < 6; x++) {
          const v = 66 + rnd() * 36;
          const left = x * 204 + (y % 2) * 102 + 4;
          g.fillStyle = `rgb(${v},${v},${v + 12})`;
          g.fillRect(left, y * 128 + 4, 196, 120);
          for (let i = 0; i < 120; i++) {
            g.fillStyle = `rgba(0,0,0,${rnd() * 0.25})`;
            g.fillRect(left + 2 + rnd() * 190, y * 128 + 6 + rnd() * 114, 2 + rnd() * 5, 2 + rnd() * 3);
          }
        }
      }
    });
    stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
    stone.repeat.set(4, 6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 60), new THREE.MeshStandardMaterial({ map: stone, roughness: 0.55, metalness: 0.15 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 12;
    floor.receiveShadow = true;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshStandardMaterial({ color: "#161624", roughness: 0.92 }));
    wall.position.set(0, 10, -6);
    wall.receiveShadow = true;
    this.room.add(floor, wall);

    const pillarMat = new THREE.MeshStandardMaterial({ color: "#2a2a3c", roughness: 0.75 });
    const pillar = (x: number, z: number, r: number) => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, 14, 8), pillarMat);
      shaft.position.set(x, 7, z);
      shaft.castShadow = shaft.receiveShadow = true;
      this.room.add(shaft);
      for (const y of [0.18, 5.4]) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.5, r * 1.5, 0.34, 8), pillarMat);
        collar.position.set(x, y, z);
        this.room.add(collar);
      }
    };
    for (const x of [-10.5, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.5]) pillar(x, -5.4, 0.34);
    pillar(-6.6, 1.2, 0.44);
    pillar(6.8, 1.0, 0.44);

    const shaftTex = drawTexture(64, 256, (g) => {
      const v = g.createLinearGradient(0, 0, 0, 256);
      v.addColorStop(0, "rgba(255,255,255,0.9)");
      v.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = v;
      g.fillRect(0, 0, 64, 256);
      g.globalCompositeOperation = "destination-in";
      const h = g.createLinearGradient(0, 0, 64, 0);
      h.addColorStop(0, "rgba(0,0,0,0)");
      h.addColorStop(0.5, "rgba(0,0,0,1)");
      h.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = h;
      g.fillRect(0, 0, 64, 256);
      // dusty streaks running down the beam
      g.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 14; i++) {
        g.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.35})`;
        g.fillRect(rnd() * 64, 0, 1 + rnd() * 4, 256);
      }
    });

    [-9, -6, -3, 0, 3, 6, 9].forEach((x) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.95, 4.4),
        new THREE.MeshBasicMaterial({ transparent: true, color: new THREE.Color(0.78, 0.78, 0.86), fog: false })
      );
      mesh.position.set(x, 2.7, -5.88);
      this.windows.push(mesh);
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 8.5),
        new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: SHAFT_OPACITY, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      shaft.position.set(x * 0.88, 2.4, -3.3);
      shaft.rotation.x = -0.65;
      shaft.rotation.z = x * 0.012;
      this.shafts.push(shaft);
      this.room.add(mesh, shaft);
    });

    for (const [x, target] of [[-3.5, -2.2], [3.5, 2.4], [0, 0]] as const) {
      const spot = new THREE.SpotLight("#ffffff", x === 0 ? 48 : 85, 30, x === 0 ? 0.52 : 0.46, 0.5, 1.2);
      spot.position.set(x, 7.2, -4);
      spot.target.position.set(target, 0, x === 0 ? 1.6 : 0.7);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.bias = -0.0005;
      this.spots.push(spot);
      this.scene.add(spot, spot.target);
    }

    const wax = new THREE.MeshStandardMaterial({ color: "#d9ccaa", emissive: "#3a2a10" });
    const candle = (x: number, z: number, h: number, lit: boolean) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, h, 8), wax);
      body.position.set(x, h / 2, z);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.1, 0.7) }));
      flame.scale.y = 2;
      flame.position.set(x, h + 0.12, z);
      let light: THREE.PointLight | null = null;
      if (lit) {
        light = new THREE.PointLight("#ff9a3c", 8, 7);
        light.position.set(x, h + 0.4, z);
        this.room.add(light);
      }
      this.room.add(body, flame);
      this.candles.push({ light, flame, phase: x * 3 + z });
    };
    candle(-4.9, 2.6, 0.9, true);
    candle(-4.5, 3.1, 0.55, false);
    candle(5.0, 2.4, 0.85, true);
    candle(4.6, 3.0, 0.5, false);
    candle(-4.4, -3.8, 1.1, false);
    candle(4.4, -3.8, 1.1, false);

    // Low mist along the floor, in three slow layers.
    const mistTex = drawTexture(512, 128, (g) => {
      for (let i = 0; i < 60; i++) {
        const x = rnd() * 512;
        const y = 70 + rnd() * 50;
        const r = 30 + rnd() * 60;
        for (const dx of [-512, 0, 512]) {
          const grad = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
          grad.addColorStop(0, "rgba(255,255,255,0.16)");
          grad.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = grad;
          g.fillRect(x + dx - r, y - r, r * 2, r * 2);
        }
      }
      g.globalCompositeOperation = "destination-in";
      const fade = g.createLinearGradient(0, 0, 0, 128);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(0.55, "rgba(0,0,0,1)");
      fade.addColorStop(1, "rgba(0,0,0,0.6)");
      g.fillStyle = fade;
      g.fillRect(0, 0, 512, 128);
    });
    mistTex.wrapS = THREE.RepeatWrapping;
    [-3.6, -1.2, 1.6].forEach((z, i) => {
      const tex = mistTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(1.6 + i * 0.4, 1);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 1.5),
        new THREE.MeshBasicMaterial({ map: tex, color: "#7d88d0", transparent: true, opacity: 0.2 - i * 0.04, depthWrite: false })
      );
      mesh.position.set(0, 0.55, z);
      mesh.renderOrder = 2;
      this.mist.push(mesh);
      this.room.add(mesh);
    });

    // Foreground: the nearest pair of pillars, dark against the light, framing the fight. Placed by frame().
    const nearMat = new THREE.MeshStandardMaterial({ color: "#0b0b12", roughness: 0.9 });
    for (const side of [-1, 1]) {
      const near = new THREE.Group();
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 16, 10), nearMat);
      column.position.y = 7;
      near.add(column);
      for (const y of [0.25, 5.2]) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.36, 10), nearMat);
        collar.position.y = y;
        near.add(collar);
      }
      near.userData.side = side;
      this.foreground.add(near);
    }
    this.scene.add(this.foreground);
  }

  private applyBiome(): void {
    const palette = BIOME_GLASS[this.biome];
    const flooded = this.biome === "catacombs";
    const maps = this.windows.map((_, i) => canvasTexture(windowCanvas(256, 578, palette, i + (flooded ? 40 : this.biome === "belfry" ? 77 : 3))));
    this.windows.forEach((w, i) => {
      const mat = w.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.map = maps[i]!;
      mat.needsUpdate = true;
    });
    this.spots.forEach((spot, i) => {
      // The light thrown on the floor is brighter than the glass itself.
      const source = maps[i * 2 + 1]!.image as HTMLCanvasElement;
      const bright = drawTexture(source.width, source.height, (g) => {
        g.filter = "brightness(2) saturate(0.85)";
        g.drawImage(source, 0, 0);
      });
      spot.map?.dispose();
      spot.map = bright;
    });
    const hues = flooded ? ["#3fd0b8", "#4a7de0", "#7fe0c8"] : ["#4a6bff", "#ff4560", "#e8a838"];
    this.shafts.forEach((s, i) => (s.material as THREE.MeshBasicMaterial).color.set(hues[i % 3]!));
    this.hemi.color.set(flooded ? "#2f7d8c" : "#4a548f");
    this.rim.color.set(flooded ? "#6ee8dc" : "#8fa8ff");
    this.scene.fog!.color.set(flooded ? "#041419" : "#090916");
    for (const m of this.mist) (m.material as THREE.MeshBasicMaterial).color.set(flooded ? "#7fc8c4" : "#9aa4d8");
    this.water.setVisible(flooded);
  }

  /* ── actors ─────────────────────────────────────────────────────────── */

  private mount(actor: Actor): ActorView {
    const { figure, tint, scale } = actor.entry;
    const k = FIGURE_UNIT * scale;
    const root = new THREE.Group();
    const joints = new Map<PartId, THREE.Group>();
    const rest = new Map<PartId, THREE.Vector3>();
    const materials: THREE.MeshStandardMaterial[] = [];
    const byId = new Map(figure.parts.map((p) => [p.id, p]));
    for (const part of figure.parts) joints.set(part.id, new THREE.Group());

    figure.parts.forEach((part, order) => {
      const joint = joints.get(part.id)!;
      const parent = part.parent ? byId.get(part.parent)! : null;
      const origin = parent ? parent.pivot : [0, 0];
      const local = new THREE.Vector3(part.pivot[0] - origin[0]!, -(part.pivot[1] - origin[1]!), 0);
      joint.position.copy(local);
      rest.set(part.id, local);
      (part.parent ? joints.get(part.parent)! : root).add(joint);
      const painted = paintedFor(actor.spriteKey);
      if (painted) {
        const img = painted.get(part.id);
        if (!img?.image) return;
        const map = paintedTexture(img);
        const w = img.image.naturalWidth * img.unitsPerPx;
        const h = img.image.naturalHeight * img.unitsPerPx;
        const material = new THREE.MeshStandardMaterial({
          map,
          emissive: "#ffffff",
          emissiveMap: map,
          emissiveIntensity: 0.6,
          roughness: 0.5,
          metalness: 0.1,
          transparent: true,
          alphaTest: 0.08,
          side: THREE.DoubleSide
        });
        materials.push(material);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
        mesh.position.set(w / 2 - img.pivot[0] * img.unitsPerPx, -(h / 2 - img.pivot[1] * img.unitsPerPx), order * 1.6);
        // No cast shadow: the painted planes' shadow came out as a pale strip under the feet. The blob grounds them.
        joint.add(mesh);
        return;
      }
      if (part.panes.length === 0) return;

      const tex = partTexture(actor.spriteKey, tint ?? "hero", part);
      const material = new THREE.MeshStandardMaterial({
        map: tex.map,
        emissive: "#ffffff",
        emissiveMap: tex.map,
        emissiveIntensity: 0.6,
        roughness: 0.42,
        metalness: 0.15,
        alphaTest: 0.5,
        side: THREE.DoubleSide
      });
      materials.push(material);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(tex.width, tex.height), material);
      mesh.position.set(tex.cx - part.pivot[0], -(tex.cy - part.pivot[1]), order * 1.6);
      mesh.castShadow = true;
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.map, alphaTest: 0.5 });
      joint.add(mesh);
    });

    // A dim halo behind each figure keeps it off the lit windows (it fades with the figure).
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(figure.height * 0.95, figure.height * 1.15),
      new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })
    );
    halo.position.set(0, figure.height * 0.5, -30);
    root.add(halo);

    root.scale.set(k * actor.facing, k, k);
    root.position.set(actor.mark.x * this.spread, 0, actor.mark.z);
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.7 * scale, 24),
      new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.55, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.scale.y = 0.36;
    blob.position.set(actor.mark.x * this.spread, 0.055, actor.mark.z);
    this.scene.add(root, blob);
    return { actor, root, joints, rest, materials, blob };
  }

  private clearActors(): void {
    for (const m of this.missiles) m.age = Infinity;
    this.flyMissiles(0);
    for (const m of this.marks) m.age = Infinity;
    this.fadeMarks(0);
    for (const view of this.views.values()) {
      this.scene.remove(view.root, view.blob);
      view.root.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          o.customDepthMaterial?.dispose();
          if (o.material instanceof THREE.MeshBasicMaterial) o.material.dispose();
        }
      });
      for (const m of view.materials) m.dispose();
      view.blob.geometry.dispose();
      (view.blob.material as THREE.Material).dispose();
    }
    this.views.clear();
  }

  private reset(mode: "showcase" | "battle"): void {
    this.mode = mode;
    this.clearActors();
    this.telegraph = null;
    this.telegraphRing.visible = false;
    this.frame();
  }

  setBiome(biome: BiomeId): void {
    if (biome === this.biome) return;
    this.biome = biome;
    this.applyBiome();
  }

  setShowcaseActor(spriteKey: string, _aura?: string, fallen = false): void {
    this.reset("showcase");
    const view = this.mount(new Actor("hero", spriteKey, { x: 0, z: 0.5 }, 1));
    this.views.set("hero", view);
    // the grave: the heir goes down where it stands and stays there
    if (fallen) view.actor.lieFallen();
    this.frame();
  }

  playForge(): void {
    const hero = this.views.get("hero");
    const at = new THREE.Vector3((hero?.actor.mark.x ?? 0) * this.spread, 1.6, 1.4);
    this.burst(at, ["#ffd23f", "#ff8a2a", "#fff1bd"], 46, 4.2, 0.09);
    this.flare.position.copy(at);
    this.flare.intensity = 40;
    if (!this.reducedMotion) this.punch = 1;
    this.feel.impact("hit.heavy", { position: at });
  }

  syncBattleActors(hero: Combatant, enemies: Combatant[]): void {
    this.reset("battle");
    this.views.set(hero.id, this.mount(Actor.forUnit(hero, HERO_MARK)));
    enemies.forEach((e, i) => this.views.set(e.id, this.mount(Actor.forUnit(e, enemyMark(i, enemies.length)))));
    for (const view of this.views.values()) view.actor.enter();
  }

  setBossTelegraph(unitId: string | null): void {
    if (this.telegraph) this.views.get(this.telegraph)?.actor.play("idle");
    this.telegraph = unitId;
    const view = unitId ? this.views.get(unitId) : undefined;
    this.telegraphRing.visible = !!view;
    if (view) {
      view.actor.play("windup");
      this.telegraphRing.position.set(view.actor.mark.x * this.spread, 0.07, view.actor.mark.z);
    }
  }

  private chest(view: ActorView, at = 0.62): THREE.Vector3 {
    return new THREE.Vector3(view.root.position.x, view.actor.height * at, view.actor.mark.z + 0.35);
  }

  private shardColors(view: ActorView): string[] {
    const tint = view.actor.entry.tint ?? "hero";
    return [glassGrad("cloth", tint)[0], glassGrad("metalHi", tint)[0], glassGrad("accent", tint)[0], glassGrad("glow", tint)[1], glassGrad("bone", tint)[0]];
  }

  /** Broken glass. */
  private burst(at: THREE.Vector3, colors: string[], count: number, speed: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const s = size * (0.5 + Math.random() * 1.6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute([0, s * 1.5, 0, -s * 0.7, -s * 0.5, 0, s * 0.8, -s * 0.2, 0], 3));
      const color = new THREE.Color(colors[i % colors.length]!).multiplyScalar(1.5);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true }));
      mesh.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.3));
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random());
      this.shards.push({
        mesh,
        velocity: new THREE.Vector3(Math.cos(a) * v, Math.sin(a) * v + speed * 0.35, (Math.random() - 0.3) * v * 0.6),
        spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
        age: 0,
        life: 0.55 + Math.random() * 0.6
      });
      this.scene.add(mesh);
    }
  }

  beginAttack(attackerId: string, targetId: string, special: boolean): void {
    if (special && this.telegraph === attackerId) this.setBossTelegraph(null);
    const target = this.views.get(targetId);
    const attacker = this.views.get(attackerId);
    if (!target || !attacker) return;
    attacker.actor.attack(target.actor, special);
    const kind = attacker.actor.ranged;
    if (kind) this.loose(attacker, target, kind, special);
  }

  private readonly missiles: Missile[] = [];

  private loose(from: ActorView, to: ActorView, kind: "arrow" | "bolt", big: boolean): void {
    const start = this.chest(from, kind === "arrow" ? 0.6 : 0.7).add(new THREE.Vector3(from.actor.facing * 0.35, 0, 0));
    const end = this.chest(to, 0.6);
    let mesh: THREE.Mesh;
    if (kind === "arrow") {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: new THREE.Color("#f3e6c8").multiplyScalar(1.6) }));
    } else {
      const glow = glassGrad("glow", from.actor.entry.tint ?? "hero")[1];
      mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(big ? 0.32 : 0.2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(2.2) }));
    }
    mesh.position.copy(start);
    mesh.visible = false;
    this.scene.add(mesh);
    const wait = kind === "arrow" ? 0.045 : 0.08;
    this.missiles.push({ mesh, from: start, to: end, age: 0, wait, flight: Math.max(0.04, CONTACT - wait), arc: kind === "arrow" ? 0.25 : 0.1 });
  }

  private flyMissiles(dt: number): void {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i]!;
      m.age += dt;
      const t = (m.age - m.wait) / m.flight;
      m.mesh.visible = t >= 0 && t < 1;
      if (t >= 1) {
        this.scene.remove(m.mesh);
        m.mesh.geometry.dispose();
        (m.mesh.material as THREE.Material).dispose();
        this.missiles.splice(i, 1);
        continue;
      }
      if (t < 0) continue;
      const p = m.from.clone().lerp(m.to, t);
      p.y += Math.sin(Math.PI * t) * m.arc;
      const dir = m.to.clone().sub(m.from);
      m.mesh.rotation.z = Math.atan2(dir.y + Math.cos(Math.PI * t) * m.arc * Math.PI, dir.x);
      m.mesh.rotation.x += dt * 14;
      m.mesh.position.copy(p);
    }
  }

  playAttackVisual(attackerId: string, targetId: string, heavy: boolean, crit: boolean): void {
    if (this.telegraph === attackerId) this.setBossTelegraph(null);
    const attacker = this.views.get(attackerId);
    const target = this.views.get(targetId);
    if (!attacker || !target) return;
    const big = crit || heavy;
    if (!attacker.actor.swinging) attacker.actor.attack(target.actor);
    target.actor.hit(crit ? 1.5 : heavy ? 1.1 : 0.6);
    const at = this.chest(target);
    const kind = hitKind(attacker.actor.entry.figure);
    this.boltTint = attacker.actor.entry.tint ?? "spectral";
    this.impact(kind, at, target, attacker.actor.facing, big, crit);
    this.burst(at, this.shardColors(target), big ? 22 : 9, big ? 4 : 2.6, big ? 0.11 : 0.08);
    this.flare.position.copy(at).add(new THREE.Vector3(0, 0, 0.6));
    // kept low: a white bloom over the target hid the figures it was meant to show
    this.flare.intensity = big ? 7 : 4;
    if (!this.reducedMotion) this.punch = Math.max(this.punch, kind === "crush" ? 1 : big ? 0.8 : 0.3);
    this.feel.impact(big || kind === "crush" ? "hit.heavy" : "hit.light", { position: at });
  }

  private readonly marks: Mark[] = [];

  private mark(geo: THREE.BufferGeometry, color: string, at: THREE.Vector3, rot: number, life: number, grow: number, drift = 0, flat = false, driftY = 0, delay = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.95), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    );
    mesh.position.copy(at);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rot;
    this.scene.add(mesh);
    mesh.visible = delay <= 0;
    this.marks.push({ mesh, age: -delay, life, grow, drift, driftY, delay });
    return mesh;
  }

  /** Each weapon lands its own way, so a fight reads with the sound off. */
  private impact(kind: HitKind, at: THREE.Vector3, target: ActorView, facing: 1 | -1, big: boolean, crit: boolean): void {
    const s = (big ? 1.35 : 1) * Math.min(1.3, target.actor.entry.scale);
    const front = at.clone().add(new THREE.Vector3(0, 0, 0.5));
    const hot = crit ? "#ffe680" : "#fff4dc";
    switch (kind) {
      case "slash": {
        // a crescent cut through the body, the way the blade travelled
        const arc = new THREE.RingGeometry(0.75 * s, 0.95 * s, 28, 1, Math.PI * 0.15, Math.PI * 0.7);
        this.mark(arc, hot, front, facing === 1 ? -0.5 : Math.PI + 0.5, 0.2, 0.35);
        break;
      }
      case "crush": {
        // the floor takes it: a ring along the ground and a flat burst at the chest
        const feet = new THREE.Vector3(target.root.position.x, 0.08, target.actor.mark.z + 0.2);
        this.mark(new THREE.RingGeometry(0.3, 0.45, 32), "#ffd9a0", feet, 0, 0.32, 3.2 * s, 0, true);
        this.mark(new THREE.RingGeometry(0.3 * s, 0.4 * s, 6), hot, front, Math.random(), 0.16, 1.4);
        this.burst(feet.clone().add(new THREE.Vector3(0, 0.1, 0)), ["#3a3040", "#8a7c70", "#d9c8a8"], big ? 18 : 10, 2.2, 0.09);
        break;
      }
      case "pierce": {
        // a streak straight through, carrying on out of the back
        const streak = new THREE.PlaneGeometry(1.6 * s, 0.07 * s);
        this.mark(streak, hot, front.clone().add(new THREE.Vector3(facing * 0.3, 0, 0)), 0, 0.16, 0.2, facing * 5);
        this.mark(new THREE.CircleGeometry(0.16 * s, 12), hot, front, 0, 0.1, 2.2);
        break;
      }
      case "claw": {
        // three rakes, top to bottom
        for (let i = -1; i <= 1; i++) {
          const rake = new THREE.PlaneGeometry(1.1 * s, 0.06 * s);
          const m = this.mark(rake, "#ffb8a8", front.clone().add(new THREE.Vector3(i * 0.16 * s, i * 0.12 * s, 0)), facing === 1 ? -1.0 : 1.0, 0.18, 0.15);
          m.position.y -= i * 0.05;
        }
        break;
      }
      case "arrow": {
        // splinters and a small hard spark where it went in
        this.mark(new THREE.CircleGeometry(0.12 * s, 5), hot, front, 0, 0.09, 2.6);
        this.burst(at, ["#cdb48a", "#f3e6c8", "#6b5a44"], 8, 2.2, 0.05);
        break;
      }
      case "bolt": {
        // it breaks over the target in its caster's own light
        const glow = glassGrad("glow", this.boltTint)[1];
        this.mark(new THREE.CircleGeometry(0.4 * s, 20), glow, front, 0, 0.22, 1.8);
        this.mark(new THREE.RingGeometry(0.45 * s, 0.55 * s, 28), glow, front, 0, 0.3, 1.6);
        break;
      }
    }
    if (crit) {
      // a four-point star: the blow found the gap
      const star = new THREE.PlaneGeometry(1.8 * s, 0.09 * s);
      this.mark(star, "#ffe680", front.clone().add(new THREE.Vector3(0, 0, 0.05)), Math.PI / 4, 0.24, 0.5);
      this.mark(star.clone(), "#ffe680", front.clone().add(new THREE.Vector3(0, 0, 0.05)), -Math.PI / 4, 0.24, 0.5);
    }
  }

  private boltTint: NonNullable<ActorView["actor"]["entry"]["tint"]> = "spectral";

  private fadeMarks(dt: number): void {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i]!;
      m.age += dt;
      if (m.age < 0) continue;
      m.mesh.visible = true;
      const t = m.age / m.life;
      if (t >= 1) {
        this.scene.remove(m.mesh);
        m.mesh.geometry.dispose();
        (m.mesh.material as THREE.Material).dispose();
        this.marks.splice(i, 1);
        continue;
      }
      const k = 1 + m.grow * t;
      m.mesh.scale.set(k, k, k);
      m.mesh.position.x += m.drift * dt;
      m.mesh.position.y += m.driftY * dt;
      (m.mesh.material as THREE.MeshBasicMaterial).opacity = ((m.mesh.userData.peak as number | undefined) ?? 0.9) * (1 - t) * (1 - t);
    }
  }

  playHeal(unitId: string): void {
    const view = this.views.get(unitId);
    if (!view) return;
    view.actor.heal = 1;
    this.look.vfx.play("fx.shockwave.ring", { position: this.chest(view, 0.3), scale: 0.7, tint: "soul" });
  }

  playTitleBurst(): void {
    const hero = this.views.get("hero");
    if (!hero) return;
    this.look.vfx.play("fx.shockwave.ring", { position: this.chest(hero), scale: 1.6, tint: "highlight" });
    this.look.post.pulse("bloom.flare", 0.8);
  }

  /** The figure comes apart pane by pane. */
  playDeathVisual(unitId: string, isBoss: boolean): void {
    if (this.telegraph === unitId) this.setBossTelegraph(null);
    const view = this.views.get(unitId);
    if (!view) return;
    view.actor.die();
    // the killing blow chips the glass; the figure shatters once it has fallen (see update)
    this.burst(this.chest(view, 0.55), this.shardColors(view), isBoss ? 16 : 6, isBoss ? 3.4 : 2.4, isBoss ? 0.13 : 0.1);
    // the killing blow rings out in the fallen one's own light
    const glow = glassGrad("glow", view.actor.entry.tint ?? "hero")[1];
    const at = this.chest(view, 0.55).add(new THREE.Vector3(0, 0, 0.55));
    this.mark(new THREE.RingGeometry(0.5, 0.62, 32), glow, at, 0, isBoss ? 0.7 : 0.4, isBoss ? 4 : 2);
    if (isBoss) this.mark(new THREE.RingGeometry(0.5, 0.58, 32), "#fff4dc", at, 0, 0.9, 6);
    if (isBoss || unitId === "hero") this.feel.impact("hit.kill", { position: this.chest(view) });
  }

  playVictoryCelebration(): void {
    this.views.get("hero")?.actor.play("victory");
    this.playTitleBurst();
  }

  projectUnitHeadToScreen(unitId: string): { x: number; y: number } | null {
    const view = this.views.get(unitId);
    if (!view) return null;
    const p = new THREE.Vector3(view.root.position.x, view.actor.height + 0.12, view.actor.mark.z).project(this.camera);
    if (p.z > 1) return null;
    return { x: (p.x * 0.5 + 0.5) * this.width, y: (-p.y * 0.5 + 0.5) * this.height };
  }

  /* ── camera ─────────────────────────────────────────────────────────── */

  private spread = 1;
  private cameraBase = new THREE.Vector3(0, 3.1, 12);
  private cameraTarget = new THREE.Vector3(0, 1.55, 0);

  /** Fit the fight (about 10.4 units wide, 6 tall) into whatever shape the screen is. */
  private frame(): void {
    const aspect = this.width / this.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.spread = aspect < 1 ? PORTRAIT_SPREAD : 1;
    const distance = Math.max(3.05 / tan, (aspect < 1 ? 3.9 : 5.3) / (tan * aspect));
    this.cameraBase.set(0, 1.55 + distance * 0.135, distance);
    this.camera.aspect = aspect;
    // Portrait screens push the action up so menus and HUD sit underneath it.
    if (aspect < 1) this.camera.setViewOffset(this.width, this.height, 0, this.height * (this.mode === "battle" ? 0.06 : 0.34), this.width, this.height);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    if (this.scene.fog) {
      (this.scene.fog as THREE.Fog).near = distance + 5;
      (this.scene.fog as THREE.Fog).far = distance + 32;
    }

    const halfH = distance * tan;
    const halfW = halfH * aspect;
    const wide = aspect > 1;
    // The near pillars stand just inside the edges of a wide screen; a tall screen has no room for them.
    const nearZ = distance * 0.5;
    const nearHalfW = (distance - nearZ) * tan * aspect;
    this.foreground.visible = wide;
    for (const near of this.foreground.children) near.position.set(near.userData.side * (nearHalfW + 0.42), 0, nearZ);
    // Menus stand the heir between the window and the choices.
    const x = wide ? -halfW * 0.14 : 0;
    if (this.mode === "showcase") {
      const hero = this.views.get("hero");
      if (hero) {
        hero.actor.mark.x = x;
        hero.blob.position.x = x;
      }
    }
  }

  resize(width: number, height: number, dpr = 1): void {
    this.width = width;
    this.height = height;
    const ratio = Math.min(dpr, this.quality === "high" ? 1.75 : this.quality === "med" ? 1.25 : 1);
    this.look.resize(width, height, ratio);
    this.dof.setResolution(width * ratio, height * ratio);
    this.frame();
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.look.post.tuned.values.quality = quality;
    this.look.post.tuned.values.bloom = quality !== "low";
    this.renderer.shadowMap.enabled = quality !== "low";
    for (const s of this.shafts) s.visible = quality !== "low";
    for (const m of this.mist) m.visible = quality !== "low";
    this.resize(this.width, this.height, window.devicePixelRatio || 1);
  }

  /** A thread of light between two points, drawn as a run of beads that travel along it. */
  private thread(from: THREE.Vector3, to: THREE.Vector3, color: string, beads = 6, life = 0.35, arc = 0.4): void {
    for (let i = 0; i < beads; i++) {
      const t = i / (beads - 1);
      const p = from.clone().lerp(to, t);
      p.y += Math.sin(Math.PI * t) * arc;
      this.mark(new THREE.CircleGeometry(0.06, 8), color, p, 0, life * 0.6, 0.6, 0, false, 0, (i / beads) * life * 0.5);
    }
  }

  /**
   * Every pane shows itself on the stage when it fires, in its own colour and shape, so a fight teaches
   * what is in the window. A curse biting shows on the heir in its own colour, inward.
   */
  playPane(pane: PaneId, bite: boolean, foeId: string | null, otherFoeIds: string[]): void {
    const hero = this.views.get("hero");
    if (!hero) return;
    const foe = foeId ? this.views.get(foeId) : undefined;
    const color = PANE_FX[pane].color;
    const heroAt = this.chest(hero).add(new THREE.Vector3(0, 0, 0.5));
    const foeAt = foe ? this.chest(foe).add(new THREE.Vector3(0, 0, 0.5)) : heroAt.clone().add(new THREE.Vector3(3, 0, 0));
    const feet = (v: ActorView) => new THREE.Vector3(v.root.position.x, 0.09, v.actor.mark.z + 0.2);
    const ring = (inner: number, outer: number, sides = 32) => new THREE.RingGeometry(inner, outer, sides);
    if (bite) {
      // the curse takes its price: a ring closing in on the heir
      this.mark(ring(0.9, 1.0), "#ff425e", heroAt, 0, 0.45, -0.7);
      this.mark(ring(0.6, 0.66), color, heroAt, 0, 0.4, -0.6, 0, false, 0, 0.08);
      return;
    }
    switch (pane) {
      case "keen":
        // the second strike: a crossing cut
        this.mark(new THREE.RingGeometry(0.7, 0.86, 28, 1, Math.PI * 0.15, Math.PI * 0.7), color, foeAt, 0.6, 0.22, 0.3, 0, false, 0, 0.06);
        break;
      case "flurry":
        for (let i = 0; i < 2; i++) this.mark(new THREE.PlaneGeometry(1.2, 0.05), color, foeAt.clone().add(new THREE.Vector3(0, (i - 0.5) * 0.3, 0)), -0.25, 0.18, 0.25, 0, false, 0, i * 0.07);
        break;
      case "cleave":
        // the cut carries on into every other foe
        for (const id of otherFoeIds) {
          const other = this.views.get(id);
          if (!other) continue;
          const at = this.chest(other).add(new THREE.Vector3(0, 0, 0.5));
          this.thread(foeAt, at, color, 5, 0.25, 0.15);
          this.mark(new THREE.RingGeometry(0.65, 0.8, 28, 1, Math.PI * 0.15, Math.PI * 0.7), color, at, Math.PI + 0.5, 0.22, 0.3, 0, false, 0, 0.12);
        }
        break;
      case "firstblood":
        this.mark(new THREE.CircleGeometry(0.3, 5), color, foeAt, 0.3, 0.25, 1.6);
        this.burst(foeAt, [color, "#8b0016", "#ffd0d0"], 12, 2.6, 0.07);
        break;
      case "headsman": {
        // a blade-shaped bar drops onto the wounded foe
        const top = foeAt.clone().add(new THREE.Vector3(0, 1.4, 0));
        this.mark(new THREE.PlaneGeometry(0.9, 0.12), color, top, 0, 0.2, 0.1, 0, false, -6);
        this.mark(ring(0.2, 0.28, 4), "#ffffff", foeAt, Math.PI / 4, 0.2, 2, 0, false, 0, 0.18);
        break;
      }
      case "barbed":
        // thorns out of the heir into whoever struck it
        this.burst(heroAt, [color, "#ffd0b0", "#6b2a10"], 10, 3, 0.06);
        if (foe) this.thread(heroAt, foeAt, color, 5, 0.22, 0.05);
        break;
      case "hollow":
        this.mark(ring(0.8, 0.9), color, foeAt, 0, 0.35, -0.6);
        break;
      case "pyre":
        // the foe catches: embers rising
        for (let i = 0; i < 5; i++) this.mark(new THREE.CircleGeometry(0.12, 6), color, foeAt.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, -0.4, 0)), 0, 0.5, 0.2, 0, false, 1.6 + Math.random(), i * 0.05);
        break;
      case "leech":
        // a red thread drawn from the foe back into the heir
        if (foe) this.thread(foeAt, heroAt, color, 7, 0.4, 0.35);
        this.mark(ring(0.35, 0.42), color, heroAt, 0, 0.25, 1.2, 0, false, 0, 0.25);
        break;
      case "ward":
        // a six-sided shield takes the blow
        this.mark(ring(0.85, 0.95, 6), color, heroAt.clone().add(new THREE.Vector3(0.35, 0, 0.1)), Math.PI / 6, 0.35, 0.15);
        this.mark(new THREE.CircleGeometry(0.85, 6), color, heroAt.clone().add(new THREE.Vector3(0.35, 0, 0.05)), Math.PI / 6, 0.2, 0.1).userData.peak = 0.3;
        break;
      case "crown":
        this.mark(ring(0.5, 0.6), color, feet(hero), 0, 0.6, 0.4, 0, true, 2.2);
        break;
      case "tear": {
        // a drop falls onto the heir and spreads
        const drop = heroAt.clone().add(new THREE.Vector3(0, 1.3, 0));
        this.mark(new THREE.CircleGeometry(0.14, 12), color, drop, 0, 0.18, 0, 0, false, -7);
        this.mark(ring(0.3, 0.38), color, heroAt, 0, 0.45, 2.2, 0, false, 0, 0.17);
        break;
      }
      case "heart":
        for (let i = 0; i < 2; i++) this.mark(ring(0.4, 0.48), color, heroAt, 0, 0.3, 1.4, 0, false, 0, i * 0.22);
        break;
      case "young":
        // the shallow panes show as light frames around the heir
        for (let i = 0; i < 3; i++) this.mark(ring(0.32, 0.38, 4), color, heroAt.clone().add(new THREE.Vector3((i - 1) * 0.55, 0.9, 0)), Math.PI / 4, 0.45, 0.3, 0, false, 0, i * 0.08);
        break;
      case "kindred":
        // deepened panes lend a shield: stacked plates settle over the heir
        for (let i = 0; i < 3; i++) this.mark(ring(0.7 - i * 0.12, 0.78 - i * 0.12, 6), color, heroAt, Math.PI / 6, 0.5, 0.1, 0, false, -0.4, i * 0.1);
        break;
      case "saint":
        // a halo comes down and takes the bite
        this.mark(ring(0.42, 0.5), color, heroAt.clone().add(new THREE.Vector3(0, 1.1, 0)), 0, 0.4, 0.2, 0, false, -1.4);
        this.mark(ring(0.6, 0.66), "#ff425e", heroAt, 0, 0.3, -0.8, 0, false, 0, 0.12);
        break;
      case "deathless":
        // a pale column: the heir rises
        this.mark(new THREE.PlaneGeometry(0.9, 3.2), color, feet(hero).add(new THREE.Vector3(0, 1.6, 0.3)), 0, 0.9, 0.2, 0, false, 0.4).userData.peak = 0.4;
        this.mark(ring(0.6, 0.7), color, feet(hero), 0, 0.8, 2.5, 0, true);
        break;
      default:
        this.mark(ring(0.5, 0.58), color, heroAt, 0, 0.35, 1.4);
    }
  }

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
    this.look.setAccessibility({ reducedMotion: opts.reducedMotion, flashes: opts.flashes });
  }

  /* ── frame ──────────────────────────────────────────────────────────── */

  stepAndRender(realDt: number): { simDt: number; presentationDt: number } {
    const step = this.feel.step(Math.min(realDt, 0.05));
    const dt = step.presentationDt;
    this.elapsed += dt;
    const still = this.reducedMotion;
    this.punch = Math.max(0, this.punch - dt * 4);
    this.flare.intensity *= Math.exp(-14 * dt);

    this.flyMissiles(dt);
    this.fadeMarks(dt);
    for (const view of this.views.values()) {
      const { actor } = view;
      actor.step(dt);
      if (actor.landed) {
        const at = new THREE.Vector3(actor.x * this.spread, 0.15, actor.mark.z + 0.3);
        this.burst(at, this.shardColors(view), 40, 4.2, 0.11);
        this.flare.position.copy(at).add(new THREE.Vector3(0, 0.8, 0.6));
        this.flare.intensity = 16;
        if (!this.reducedMotion) this.punch = 1;
        this.feel.impact("hit.heavy", { position: at });
      }
      const pose = actor.pose(this.elapsed, still);
      for (const [id, joint] of view.joints) {
        const rest = view.rest.get(id)!;
        const pp = pose[id];
        // Figure space has y down; the scene has y up, so offsets and turns invert.
        joint.position.set(rest.x + (pp?.dx ?? 0), rest.y - (pp?.dy ?? 0), 0);
        joint.rotation.z = -(pp?.rot ?? 0);
      }
      const root = actor.root(this.elapsed, still);
      const k = FIGURE_UNIT * actor.entry.scale;
      // Figure space is mirrored by facing and has y down; turn and slide the whole figure about its feet.
      view.root.rotation.z = -root.rot * actor.facing;
      view.root.position.x = actor.x * this.spread + root.dx * k * actor.facing;
      view.root.position.y = actor.hover(this.elapsed, still) - root.dy * k;
      view.blob.position.x = actor.x * this.spread;
      // A fallen foe lies still a moment, then shatters into its own glass.
      if (actor.fade < 1 && !view.shattered) {
        view.shattered = true;
        const colors = this.shardColors(view);
        const big = actor.isBoss;
        for (const at of [0.15, 0.35, 0.55]) this.burst(this.chest(view, at), colors, big ? 30 : 12, big ? 4.2 : 2.8, big ? 0.15 : 0.11);
      }
      const gone = view.shattered;
      view.root.visible = !gone;
      view.blob.visible = !gone;
      for (const m of view.materials) {
        m.emissiveIntensity = 0.6 + actor.flash * 0.3 + actor.heal * 0.4;
        m.emissive.setRGB(1 - actor.heal * 0.5, 1, 1 - actor.heal * 0.35);
      }
    }

    for (const s of this.shards) {
      s.age += dt;
      s.velocity.y -= 9 * dt;
      s.mesh.position.addScaledVector(s.velocity, dt);
      if (s.mesh.position.y < 0.07) {
        s.mesh.position.y = 0.07;
        s.velocity.set(s.velocity.x * 0.4, Math.abs(s.velocity.y) * 0.25, s.velocity.z * 0.4);
        s.spin.multiplyScalar(0.5);
      }
      s.mesh.rotation.x += s.spin.x * dt;
      s.mesh.rotation.y += s.spin.y * dt;
      s.mesh.rotation.z += s.spin.z * dt;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (s.life - s.age) * 3);
      if (s.age >= s.life) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
      }
    }
    this.shards = this.shards.filter((s) => s.age < s.life);

    for (const c of this.candles) {
      const f = still ? 0 : Math.sin(this.elapsed * 9 + c.phase) * 0.6 + Math.sin(this.elapsed * 23 + c.phase * 2) * 0.4;
      c.flame.scale.set(1 + f * 0.12, 2 + f * 0.4, 1);
      if (c.light) c.light.intensity = 8 * (1 + f * 0.16);
    }
    if (this.telegraphRing.visible) {
      this.telegraphRing.rotation.y = this.elapsed * 2.2;
      this.telegraphRing.scale.setScalar(1 + Math.sin(this.elapsed * 11) * 0.1);
    }
    if (!still) {
      const pos = this.motes.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * 0.16;
        if (y > 6.5) y = 0.2;
        pos.setXY(i, pos.getX(i) + Math.sin(this.elapsed + i) * dt * 0.07, y);
      }
      pos.needsUpdate = true;
    }
    if (!still) {
      this.shafts.forEach((shaft, i) => {
        (shaft.material as THREE.MeshBasicMaterial).opacity = SHAFT_OPACITY * (0.8 + 0.2 * Math.sin(this.elapsed * 0.35 + i * 1.7));
      });
      this.mist.forEach((m, i) => {
        (m.material as THREE.MeshBasicMaterial).map!.offset.x = this.elapsed * (0.006 + i * 0.004) * (i % 2 ? -1 : 1);
      });
    }
    if (this.biome === "catacombs") this.water.update(this.elapsed);

    const sway = still ? 0 : 1;
    const sx = this.feel.shake.offset.x * 0.4 * sway;
    const sy = this.feel.shake.offset.y * 0.4 * sway;
    this.camera.position.set(
      this.cameraBase.x + Math.sin(this.elapsed * 0.31) * 0.14 * sway + sx,
      this.cameraBase.y + Math.cos(this.elapsed * 0.23) * 0.05 * sway + sy,
      this.cameraBase.z * (1 - this.punch * 0.03)
    );
    this.camera.lookAt(this.cameraTarget.x + sx * 0.4, this.cameraTarget.y + sy * 0.4, this.cameraTarget.z);

    this.dof.setParams({ enabled: this.quality === "high", blurRadius: 2.6, focusY: 0.42, focusBand: 0.24 });
    this.look.update(dt);
    this.look.render();
    return { simDt: step.simDt, presentationDt: dt };
  }

  dispose(): void {
    this.clearActors();
    this.water.dispose();
    this.look.dispose();
    this.renderer.dispose();
  }
}
