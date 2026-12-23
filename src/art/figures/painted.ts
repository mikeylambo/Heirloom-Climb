import type { PartId } from "./rig";

/**
 * Painted figures: each part of a figure's rig drawn as a painted image instead of glass panes.
 *
 * A set lives in `src/assets/painted/<sprite key>/`: one PNG per part, plus `manifest.json`:
 *
 *   { "unitsPerPx": 0.4, "parts": { "torso": { "src": "torso.png", "pivot": [212, 380] }, ... } }
 *
 * `pivot` is the pixel in that image that sits on the part's joint (its `pivot` in figure units), so the
 * existing rig turns each painting about the same point it turns the panes. `unitsPerPx` converts image pixels
 * to figure units (an adult hero is about 404 units tall). A figure with a set draws only its painted parts;
 * any part the set leaves out is not drawn, so a painting may carry two parts at once (a forearm with its hand).
 */

export interface PaintedPart {
  src: string;
  pivot: [number, number];
}

export interface PaintedSet {
  unitsPerPx: number;
  parts: Partial<Record<PartId, PaintedPart>>;
  /** The painting's own skeleton: where each part's joint sits, in figure units. Replaces the code figure's pivots,
   * so the rig bends the painting where its shoulders, elbows, hips and knees really are. */
  joints?: Partial<Record<PartId, [number, number]>>;
  /** Scales how far a part turns, for a painting whose part is longer than the code figure's (a floor-length cape). */
  damp?: Partial<Record<PartId, number>>;
  /** How much of its parent's lean a part takes back, so a long cape hangs instead of swinging out with the torso. */
  hang?: Partial<Record<PartId, number>>;
}

export interface PaintedImage {
  url: string;
  pivot: [number, number];
  unitsPerPx: number;
  image: HTMLImageElement | null;
}

const manifests = import.meta.glob<PaintedSet>("../../assets/painted/*/manifest.json", { eager: true, import: "default" });
const urls = import.meta.glob<string>("../../assets/painted/*/*.png", { eager: true, query: "?url", import: "default" });

const sets = new Map<string, Map<PartId, PaintedImage>>();
const joints = new Map<string, Partial<Record<PartId, [number, number]>>>();
const damps = new Map<string, Partial<Record<PartId, number>>>();
const hangs = new Map<string, Partial<Record<PartId, number>>>();
for (const [path, manifest] of Object.entries(manifests)) {
  const key = path.split("/").at(-2)!;
  const dir = path.slice(0, path.lastIndexOf("/") + 1);
  const parts = new Map<PartId, PaintedImage>();
  for (const [id, part] of Object.entries(manifest.parts) as [PartId, PaintedPart][]) {
    const url = urls[dir + part.src];
    if (!url) throw new Error(`painted ${key}: missing ${part.src}`);
    parts.set(id, { url, pivot: part.pivot, unitsPerPx: manifest.unitsPerPx, image: null });
  }
  sets.set(key, parts);
  if (manifest.joints) joints.set(key, manifest.joints);
  if (manifest.damp) damps.set(key, manifest.damp);
  if (manifest.hang) hangs.set(key, manifest.hang);
}

/** The painting's skeleton for a figure, if its set gives one. */
export function paintedJoints(spriteKey: string): Partial<Record<PartId, [number, number]>> | undefined {
  return joints.get(spriteKey);
}

/** How much less far each part of a painted figure turns, if its set says. */
export function paintedDamp(spriteKey: string): Partial<Record<PartId, number>> | undefined {
  return damps.get(spriteKey);
}

/** How much of its parent's lean each hanging part of a painted figure takes back, if its set says. */
export function paintedHang(spriteKey: string): Partial<Record<PartId, number>> | undefined {
  return hangs.get(spriteKey);
}

/** The painted parts of a figure, if it has a set. */
export function paintedFor(spriteKey: string): Map<PartId, PaintedImage> | undefined {
  return sets.get(spriteKey);
}

let ready: Promise<void> | null = null;

/** Load every painted image once; portraits and the ink fallback draw from the loaded images. */
export function preloadPainted(): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  ready ??= Promise.all(
    [...sets.values()].flatMap((parts) =>
      [...parts.values()].map(
        (part) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              part.image = img;
              resolve();
            };
            img.onerror = () => resolve();
            img.src = part.url;
          })
      )
    )
  ).then(() => undefined);
  return ready;
}
