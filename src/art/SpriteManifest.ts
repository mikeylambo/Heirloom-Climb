import * as THREE from "three";
import { createCryptBackdropCanvas, createFlagstoneCanvas, createProceduralSpriteCanvas } from "./ProceduralSprites";

/**
 * Semantic Sprite Registry.
 * Gameplay & HD-2D reference stable semantic IDs (e.g. "hero.oathknight", "boss.ossuary_king").
 * Drop a custom PNG into `public/sprites/<key>.png` (replacing dots with hyphens, e.g. `hero-oathknight.png`)
 * to replace any procedural sprite with zero code edits.
 */
class SpriteManifestStore {
  private readonly textureCache = new Map<string, THREE.Texture>();
  private readonly dataUrlCache = new Map<string, string>();
  private readonly canvasCache = new Map<string, HTMLCanvasElement>();

  getCanvas(key: string): HTMLCanvasElement {
    let canvas = this.canvasCache.get(key);
    if (!canvas) {
      canvas = createProceduralSpriteCanvas(key);
      this.canvasCache.set(key, canvas);
    }
    return canvas;
  }

  getTexture(key: string): THREE.Texture {
    let tex = this.textureCache.get(key);
    if (tex) return tex;

    const canvas = this.getCanvas(key);
    tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.textureCache.set(key, tex);

    // Opportunistically check for optional user-authored PNG override in public/sprites/
    const fileSlug = key.replace(/\./g, "-");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      tex!.image = img;
      tex!.needsUpdate = true;
      this.dataUrlCache.set(key, img.src);
    };
    img.onerror = () => {
      /* Procedural sprite remains active — expected when no custom override is present. */
    };
    img.src = `./sprites/${fileSlug}.png`;

    return tex;
  }

  getPortraitDataUrl(key: string): string {
    let url = this.dataUrlCache.get(key);
    if (!url) {
      url = this.getCanvas(key).toDataURL("image/png");
      this.dataUrlCache.set(key, url);
    }
    return url;
  }

  getFlagstoneTexture(biome: "crypt" | "catacombs"): THREE.CanvasTexture {
    const cacheKey = `stage.floor.${biome}`;
    const existing = this.textureCache.get(cacheKey);
    if (existing) return existing as THREE.CanvasTexture;

    const canvas = createFlagstoneCanvas(biome);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 4);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(cacheKey, tex);
    return tex;
  }

  getBackdropTexture(biome: "crypt" | "catacombs"): THREE.CanvasTexture {
    const cacheKey = `stage.wall.${biome}`;
    const existing = this.textureCache.get(cacheKey);
    if (existing) return existing as THREE.CanvasTexture;

    const canvas = createCryptBackdropCanvas(biome);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(cacheKey, tex);
    return tex;
  }
}

export const spriteManifest = new SpriteManifestStore();
