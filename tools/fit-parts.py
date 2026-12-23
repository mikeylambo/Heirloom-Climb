"""Fit cut painted pieces onto a figure's rig and write its painted set.

    python3 tools/fit-parts.py tools/fits/hero.oathknight.json

The fit file names the cut pieces (from tools/cut-parts.py), the rig's joints in figure units, and for each part
the pieces it is made of. Each piece gives two points in its own pixels, `from` (the end that sits on the part's
pivot) and `to` (the end that points along the bone), and is turned so that line runs from the part's pivot
toward `aim`, then scaled by `scale` (pixels per figure unit, default the file's `scale`). The result is one PNG
per part plus manifest.json in src/assets/painted/<key>/, which src/art/figures/painted.ts loads.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance


def main() -> None:
    fit = json.load(open(sys.argv[1]))
    pieces_dir = fit["pieces"]
    out_dir = fit["out"]
    S = fit["scale"]  # sheet pixels per figure unit
    R = fit.get("resolution", S)  # output pixels per figure unit
    os.makedirs(out_dir, exist_ok=True)
    manifest = {"unitsPerPx": 1 / R, "parts": {}}

    for part_id, spec in fit["parts"].items():
        pivot = spec["pivot"]
        aim = spec.get("aim")
        layers = []  # (image, offset in output px relative to pivot)
        for layer in spec["layers"]:
            img = Image.open(os.path.join(pieces_dir, layer["piece"])).convert("RGBA")
            for fx in layer.get("fill", []):
                fill_hole(img, fx)
            k = R / layer.get("scale", S)
            fx_, fy_ = layer["from"]
            tx_, ty_ = layer["to"]
            src_angle = math.atan2(ty_ - fy_, tx_ - fx_)
            target = layer.get("at", pivot)
            direction = layer.get("aim", aim)
            if direction is None:
                rot = 0.0
            else:
                dst_angle = math.atan2(direction[1] - target[1], direction[0] - target[0])
                rot = dst_angle - src_angle
            rot += math.radians(layer.get("turn", 0))
            # scale, then rotate about the `from` point
            w, h = img.size
            img = img.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
            fx, fy = fx_ * k, fy_ * k
            deg = -math.degrees(rot)
            big = Image.new("RGBA", (img.width * 3, img.height * 3), (0, 0, 0, 0))
            ox, oy = img.width, img.height
            big.paste(img, (ox, oy))
            cx, cy = ox + fx, oy + fy
            big = big.rotate(deg, resample=Image.BICUBIC, center=(cx, cy))
            bbox = big.getbbox()
            big = big.crop(bbox)
            cx -= bbox[0]
            cy -= bbox[1]
            if layer.get("dim"):
                rgb = ImageEnhance.Brightness(big.convert("RGB")).enhance(layer["dim"])
                rgb.putalpha(big.getchannel("A"))
                big = rgb
            # where `from` lands, relative to the pivot, in output pixels
            dx = (target[0] - pivot[0]) * R
            dy = (target[1] - pivot[1]) * R
            layers.append((big, dx - cx, dy - cy))
        x0 = min(l[1] for l in layers)
        y0 = min(l[2] for l in layers)
        x1 = max(l[1] + l[0].width for l in layers)
        y1 = max(l[2] + l[0].height for l in layers)
        canvas = Image.new("RGBA", (math.ceil(x1 - x0), math.ceil(y1 - y0)), (0, 0, 0, 0))
        for img, ox, oy in layers:
            canvas.alpha_composite(img, (round(ox - x0), round(oy - y0)))
        canvas.save(os.path.join(out_dir, f"{part_id}.png"))
        manifest["parts"][part_id] = {"src": f"{part_id}.png", "pivot": [round(-x0, 1), round(-y0, 1)]}
        print(part_id, canvas.size)
    json.dump(manifest, open(os.path.join(out_dir, "manifest.json"), "w"), indent=1)


def fill_hole(img: Image.Image, spec: dict) -> None:
    """Paint over a dark opening (an empty arm hole) inside a box, with the painting found at `from` (same-size
    box elsewhere on the piece) so the patch keeps the glass texture, or with a flat `color`."""
    a = np.asarray(img).copy()
    x0, y0, x1, y1 = spec["box"]
    region = a[y0:y1, x0:x1]
    dark = (region[..., :3].astype(int).sum(-1) < spec.get("below", 110)) & (region[..., 3] > 0)
    if "from" in spec:
        sx, sy = spec["from"]
        src = np.asarray(img)[sy:sy + (y1 - y0), sx:sx + (x1 - x0), :3]
        solid = np.asarray(img)[sy:sy + (y1 - y0), sx:sx + (x1 - x0), 3] > 250
        flat = np.array(spec.get("color", [92, 94, 108]), dtype=np.uint8)
        patch = np.where(solid[..., None], (src.astype(float) * spec.get("dim", 0.8)).astype(np.uint8), flat)
        region[dark, :3] = patch[dark]
    else:
        region[dark, :3] = spec["color"]
    a[y0:y1, x0:x1] = region
    img.paste(Image.fromarray(a))


if __name__ == "__main__":
    main()
