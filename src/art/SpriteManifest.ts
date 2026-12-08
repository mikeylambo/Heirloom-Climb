import * as THREE from "three";
import {
  forgeCarpetCanvas,
  forgeCathedralBackdropCanvas,
  forgeCharacterCanvas,
  forgeFlagstoneCanvas,
  generateNormalMapCanvas
} from "./ArtForge";

/**
 * Semantic Sprite & Surface Manifest.
 * Uses high-craft painted HD-2D pixel sprites + auto-derived Normal Maps so real 3D candles
 * wrap light across every armor plate, cloak, and stone block.
 * Drop a custom PNG into `public/sprites/<key>.png` (dots -> hyphens) to override any sprite.
 */
const SHIPPED_PNG_SPRITES = new Set<string>([
  "hero.oathknight",
  "hero.duelist"
]);

class SpriteManifestStore {
  private readonly textureCache = new Map<string, THREE.Texture>();
  private readonly normalCache = new Map<string, THREE.Texture>();
  private readonly dataUrlCache = new Map<string, string>();
  private readonly canvasCache = new Map<string, HTMLCanvasElement>();

  getCanvas(key: string): HTMLCanvasElement {
    let canvas = this.canvasCache.get(key);
    if (!canvas) {
      canvas = forgeCharacterCanvas(key);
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

    // Load authored PNG override from public/sprites/ when present
    const fileSlug = key.replace(/\./g, "-");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      tex!.image = img;
      tex!.needsUpdate = true;
      this.dataUrlCache.set(key, img.src);
      // Rebuild normal map from the authored PNG so candle lights sculpt real pixel contours
      const norm = this.normalCache.get(key);
      if (norm) {
        const tmp = document.createElement("canvas");
        tmp.width = img.naturalWidth || 192;
        tmp.height = img.naturalHeight || 192;
        const tctx = tmp.getContext("2d")!;
        tctx.drawImage(img, 0, 0, tmp.width, tmp.height);
        norm.image = generateNormalMapCanvas(tmp, 2.0);
        norm.needsUpdate = true;
      }
    };
    img.onerror = () => {
      /* ArtForge sprite remains active when no custom PNG override is present. */
    };
    img.src = `./sprites/${fileSlug}.png`;

    return tex;
  }

  getNormalMap(key: string): THREE.Texture {
    let norm = this.normalCache.get(key);
    if (norm) return norm;
    const canvas = this.getCanvas(key);
    const nCanvas = generateNormalMapCanvas(canvas, 2.1);
    norm = new THREE.CanvasTexture(nCanvas);
    norm.magFilter = THREE.NearestFilter;
    norm.minFilter = THREE.NearestFilter;
    norm.generateMipmaps = false;
    norm.needsUpdate = true;
    this.normalCache.set(key, norm);
    return norm;
  }

  getPortraitDataUrl(key: string): string {
    if (SHIPPED_PNG_SPRITES.has(key)) {
      return `./sprites/${key.replace(/\./g, "-")}.png`;
    }
    let url = this.dataUrlCache.get(key);
    if (!url) {
      url = this.getCanvas(key).toDataURL("image/png");
      this.dataUrlCache.set(key, url);
    }
    return url;
  }

  getFlagstoneTextures(biome: "crypt" | "catacombs"): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
    const cacheKey = `stage.floor.${biome}`;
    let map = this.textureCache.get(cacheKey) as THREE.CanvasTexture | undefined;
    let normalMap = this.normalCache.get(cacheKey) as THREE.CanvasTexture | undefined;
    if (!map || !normalMap) {
      const canvas = forgeFlagstoneCanvas(biome);
      const nCanvas = generateNormalMapCanvas(canvas, 2.8);
      map = new THREE.CanvasTexture(canvas);
      normalMap = new THREE.CanvasTexture(nCanvas);
      for (const t of [map, normalMap]) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(5, 3.5);
        t.magFilter = THREE.NearestFilter;
        t.minFilter = THREE.NearestFilter;
        t.generateMipmaps = false;
      }
      map.colorSpace = THREE.SRGBColorSpace;
      this.textureCache.set(cacheKey, map);
      this.normalCache.set(cacheKey, normalMap);
    }
    return { map, normalMap };
  }

  getBackdropTexture(biome: "crypt" | "catacombs"): THREE.Texture {
    const cacheKey = `stage.wall.${biome}`;
    const existing = this.textureCache.get(cacheKey);
    if (existing) return existing;

    const canvas = forgeCathedralBackdropCanvas(biome);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(cacheKey, tex);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      tex.image = img;
      tex.needsUpdate = true;
    };
    img.onerror = () => {};
    img.src = `./sprites/backdrop-${biome}.jpg`;
    return tex;
  }

  getCarpetTexture(biome: "crypt" | "catacombs"): THREE.CanvasTexture {
    const cacheKey = `stage.carpet.${biome}`;
    const existing = this.textureCache.get(cacheKey);
    if (existing) return existing as THREE.CanvasTexture;

    const canvas = forgeCarpetCanvas(biome);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(cacheKey, tex);
    return tex;
  }
}

export const spriteManifest = new SpriteManifestStore();
