import * as THREE from "three";

export interface BillboardOptions {
  texture: THREE.Texture;
  normalMap?: THREE.Texture;
  width: number;
  height: number;
  facing: "right" | "left";
  auraColor?: string;
}

/**
 * Crisp NearestFilter lit 3D pixel-art character actor with ground shadow,
 * optional mythic/curse aura ring, and combat animation state machine.
 */
export class PixelBillboard {
  readonly root = new THREE.Group();
  readonly spriteMesh: THREE.Mesh;
  readonly material: THREE.MeshStandardMaterial;
  readonly shadowMesh: THREE.Mesh;
  private auraMesh: THREE.Mesh | null = null;

  readonly homePosition = new THREE.Vector3();
  private readonly width: number;
  private readonly height: number;
  private readonly facingSign: number;

  private phase = Math.random() * Math.PI * 2;
  private lungeTimer = 0;
  private lungeDuration = 0.28;
  private lungeTarget = new THREE.Vector3();
  private hurtTimer = 0;
  private flashTimer = 0;
  private flashColor = new THREE.Color("#ff4242");
  private windupActive = false;
  private hopTimer = 0;
  private dead = false;
  private deathTimer = 0;

  constructor(options: BillboardOptions) {
    this.width = options.width;
    this.height = options.height;
    this.facingSign = options.facing === "right" ? 1 : -1;

    const geo = new THREE.PlaneGeometry(options.width, options.height);
    // Anchor bottom of sprite directly on ground plane (y = 0)
    geo.translate(0, options.height * 0.5, 0);

    this.material = new THREE.MeshStandardMaterial({
      map: options.texture,
      normalMap: options.normalMap ?? null,
      normalScale: new THREE.Vector2(1.15, 1.15),
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.16,
      emissive: new THREE.Color("#000000"),
      emissiveIntensity: 0
    });

    this.spriteMesh = new THREE.Mesh(geo, this.material);
    this.spriteMesh.castShadow = true;
    this.spriteMesh.receiveShadow = false;
    this.root.add(this.spriteMesh);

    // Soft grounded contact shadow
    const shadowGeo = new THREE.CircleGeometry(options.width * 0.36, 18);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x05030a,
      transparent: true,
      opacity: 0.52,
      depthWrite: false
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.position.y = 0.05;
    this.root.add(this.shadowMesh);

    if (options.auraColor) {
      this.setAura(options.auraColor);
    }
  }

  setHome(x: number, y: number, z: number): void {
    this.homePosition.set(x, y, z);
    this.root.position.copy(this.homePosition);
  }

  setTexture(texture: THREE.Texture): void {
    this.material.map = texture;
    this.material.needsUpdate = true;
  }

  setAura(hexColor: string | null): void {
    if (!hexColor) {
      if (this.auraMesh) {
        this.root.remove(this.auraMesh);
        this.auraMesh.geometry.dispose();
        (this.auraMesh.material as THREE.Material).dispose();
        this.auraMesh = null;
      }
      return;
    }
    if (!this.auraMesh) {
      const geo = new THREE.RingGeometry(this.width * 0.34, this.width * 0.47, 24);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hexColor),
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this.auraMesh = new THREE.Mesh(geo, mat);
      this.auraMesh.position.y = 0.065;
      this.root.add(this.auraMesh);
    } else {
      (this.auraMesh.material as THREE.MeshBasicMaterial).color.set(hexColor);
    }
  }

  getHeadWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.root.position.x, this.root.position.y + this.height * 1.05, this.root.position.z);
  }

  getCenterWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.root.position.x, this.root.position.y + this.height * 0.52, this.root.position.z);
  }

  triggerLunge(targetWorld: THREE.Vector3, heavy = false): void {
    if (this.dead) return;
    this.windupActive = false;
    this.lungeDuration = heavy ? 0.34 : 0.25;
    this.lungeTimer = this.lungeDuration;
    this.lungeTarget.copy(targetWorld);
  }

  triggerHit(color = "#ff3d4d"): void {
    if (this.dead) return;
    this.hurtTimer = 0.22;
    this.flashTimer = 0.16;
    this.flashColor.set(color);
  }

  triggerHeal(): void {
    if (this.dead) return;
    this.flashTimer = 0.24;
    this.flashColor.set("#4dff9a");
  }

  triggerWindup(active: boolean): void {
    this.windupActive = active;
  }

  triggerVictoryHop(): void {
    if (this.dead) return;
    this.hopTimer = 0.55;
  }

  triggerDeath(): void {
    if (this.dead) return;
    this.dead = true;
    this.deathTimer = 0;
    this.windupActive = false;
    this.flashTimer = 0.22;
    this.flashColor.set("#ff2e4d");
  }

  update(dt: number, elapsed: number): void {
    if (this.auraMesh) {
      const pulse = 0.5 + 0.3 * Math.sin(elapsed * 4.2 + this.phase);
      (this.auraMesh.material as THREE.MeshBasicMaterial).opacity = this.dead ? 0 : pulse;
      this.auraMesh.rotation.z = elapsed * 0.6;
    }

    if (this.dead) {
      this.deathTimer += dt;
      const t = Math.min(1, this.deathTimer / 0.55);
      // Tip over & squash smoothly into shadow
      this.spriteMesh.rotation.z = -this.facingSign * t * 1.42;
      this.spriteMesh.scale.set(1 + t * 0.12, Math.max(0.15, 1 - t * 0.72), 1);
      this.material.opacity = Math.max(0, 1 - Math.max(0, (this.deathTimer - 0.35) / 0.45));
      (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.52 * (1 - t);
      this.material.emissiveIntensity = Math.max(0, 0.8 * (1 - t * 2));
      return;
    }

    // Idle breathing squash-stretch
    const breathe = Math.sin(elapsed * 3.1 + this.phase);
    let scaleX = 1 - breathe * 0.025;
    let scaleY = 1 + breathe * 0.032;
    let offsetX = 0;
    let offsetY = 0;
    let offsetZ = 0;
    let rotZ = 0;

    // Boss windup anticipation
    if (this.windupActive) {
      const shiver = Math.sin(elapsed * 36) * 0.06;
      offsetX -= this.facingSign * 0.22 + shiver;
      scaleX = 1.08;
      scaleY = 0.92;
      this.material.emissive.set("#ff9f38");
      this.material.emissiveIntensity = 0.45 + Math.sin(elapsed * 18) * 0.25;
    } else if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      this.material.emissive.copy(this.flashColor);
      this.material.emissiveIntensity = (this.flashTimer / 0.16) * 0.9;
    } else {
      this.material.emissiveIntensity = 0;
    }

    // Attack lunge toward target
    if (this.lungeTimer > 0) {
      this.lungeTimer = Math.max(0, this.lungeTimer - dt);
      const u = 1 - this.lungeTimer / this.lungeDuration;
      // Anticipation back-step then snappy strike then return
      let lungeAmt: number;
      if (u < 0.22) {
        lungeAmt = -0.18 * (u / 0.22);
      } else if (u < 0.55) {
        const s = (u - 0.22) / 0.33;
        lungeAmt = -0.18 + 1.18 * Math.sin(s * Math.PI * 0.5);
      } else {
        const r = (u - 0.55) / 0.45;
        lungeAmt = 1 - r * r;
      }
      const dx = (this.lungeTarget.x - this.homePosition.x) * 0.52;
      const dz = (this.lungeTarget.z - this.homePosition.z) * 0.45;
      offsetX += dx * lungeAmt;
      offsetZ += dz * lungeAmt;
      offsetY += Math.max(0, Math.sin(u * Math.PI)) * 0.26;
      rotZ = -this.facingSign * lungeAmt * 0.14;
    }

    // Hurt recoil
    if (this.hurtTimer > 0) {
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      const k = this.hurtTimer / 0.22;
      offsetX -= this.facingSign * 0.28 * k;
      rotZ += this.facingSign * 0.18 * k;
      scaleX = 0.92;
      scaleY = 1.08;
    }

    // Victory celebration hop
    if (this.hopTimer > 0) {
      this.hopTimer = Math.max(0, this.hopTimer - dt);
      const u = 1 - this.hopTimer / 0.55;
      offsetY += Math.abs(Math.sin(u * Math.PI * 2)) * 0.48;
      scaleY = 1.06;
    }

    this.root.position.set(
      this.homePosition.x + offsetX,
      this.homePosition.y + offsetY,
      this.homePosition.z + offsetZ
    );
    this.spriteMesh.scale.set(scaleX, scaleY, 1);
    this.spriteMesh.rotation.z = rotZ;
  }

  dispose(): void {
    this.spriteMesh.geometry.dispose();
    this.material.dispose();
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
    this.setAura(null);
  }
}
