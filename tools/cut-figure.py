"""Cut one painted figure into rig parts at its own joints.

    python3 tools/cut-figure.py art-source/painted/<key>/figure/cut.json [--debug out_dir]

The painting is a single full figure on flat green. cut.json says, in painting pixels:

  ground      the point between the feet on the floor (figure origin)
  unitsPerPx  painting pixels to figure units (an adult hero is about 404 units tall)
  claim       which part owns a pixel when part outlines overlap, first wins
  parts.<id>  joint   where this part turns (shoulder for an upper arm, knee for a shin, ...)
              poly    the part's outline; the part takes the painted pixels inside it
              notRed  keep only pixels that are not cape-red, so a leg comes away from the cape behind it
              fills   paint what the painting hides, so a joint can turn without opening a hole:
                      dir up/down/left/right mirrors the part's own pixels across its edge into the fill outline;
                      mirrorAt y reflects the part's rows below/above that line (folding every `band` rows) instead (keeps plates and leading);
                      dir row mirrors the part's own pixels along each row (a cape behind legs)
              grip    a weapon's handle under the fist, drawn in
  hang        optional {part: k}: that part takes back k of its parent's lean, so it hangs (a cape)
  damp        optional {part: k}: that part turns k times as far as the code figure's (a long cape swings less)

Writes one PNG per part plus manifest.json (pivots, and joints in figure units; see src/art/figures/painted.ts).
"""
import json
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def poly_mask(shape, pts):
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(m) > 0


def morph(mask, size, grow):
    f = ImageFilter.MaxFilter(size) if grow else ImageFilter.MinFilter(size)
    return np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(f)) > 0


def big_components(mask, least):
    """The mask without any piece smaller than `least` pixels (cape leading caught at a leg's edge)."""
    return components(mask, least)


def largest_component(mask):
    return components(mask, 0, only_largest=True)


def components(mask, least, only_largest=False):
    h, w = mask.shape
    seen = np.zeros_like(mask)
    best = None
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if seen[y0, x0]:
            continue
        comp = []
        q = deque([(y0, x0)])
        seen[y0, x0] = True
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        if only_largest:
            if best is None or len(comp) > len(best):
                best = [comp]
        elif len(comp) >= least:
            best = (best or []) + [comp]
    out = np.zeros_like(mask)
    for comp in best or []:
        yy, xx = zip(*comp)
        out[list(yy), list(xx)] = True
    return out


def fill_holes(mask):
    """The mask with every pocket it encloses filled in (shading inside a knee cop that reads as red)."""
    pad = Image.fromarray(np.pad(mask, 1).astype(np.uint8) * 255).copy()
    ImageDraw.floodfill(pad, (0, 0), 128)
    return (np.asarray(pad) != 128)[1:-1, 1:-1]


def mirror(i, a, b):
    """Index i folded back into the run [a, b]."""
    n = b - a + 1
    if n <= 0:
        return a
    k = (i - a) % (2 * n)
    return a + k if k < n else b - (k - n)


def fill(rgb, own, region, direction, shade, period=48):
    """Pixels in region that the part does not own, painted from the part's own pixels."""
    h, w = own.shape
    out = np.zeros_like(rgb)
    got = own.copy()
    src = np.where(own[..., None], rgb, 0)
    holes = region & ~own
    if direction == "row":
        # Tile the part's own pixels sideways at a fixed step, so folds stay upright behind what hid them.
        for k in range(1, w // period + 1):
            for sx in (k * period, -k * period):
                todo = holes & ~got
                if not todo.any():
                    break
                shifted = np.zeros_like(got)
                shifted_px = np.zeros_like(src)
                if sx > 0:
                    shifted[:, :-sx] = got[:, sx:]
                    shifted_px[:, :-sx] = src[:, sx:]
                else:
                    shifted[:, -sx:] = got[:, :sx]
                    shifted_px[:, -sx:] = src[:, :sx]
                take = todo & shifted
                src[take] = shifted_px[take]
                got |= take
    else:
        # Carry the edge pixel on into the hidden part, then soften it along the same way, like metal in shadow.
        vertical = direction in ("up", "down")
        step = 1 if direction in ("up", "left") else -1
        a = src if vertical else src.transpose(1, 0, 2)
        g = got if vertical else got.T
        hl = holes if vertical else holes.T
        a = a.copy()
        g = g.copy()
        n = a.shape[0]
        order = range(n - 1, -1, -1) if step == 1 else range(n)
        for y in order:
            nxt = y + step
            if not (0 <= nxt < n):
                continue
            take = hl[y] & ~g[y] & g[nxt]
            a[y][take] = a[nxt][take]
            g[y] |= take
        # columns the part never reaches: borrow from the neighbouring column
        for _ in range(40):
            todo = hl & ~g
            if not todo.any():
                break
            for dx in (1, -1):
                nb = np.roll(g, dx, axis=1)
                nbp = np.roll(a, dx, axis=1)
                take = todo & nb & ~g
                a[take] = nbp[take]
                g |= take
        blur = Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.BoxBlur(2))
        a = np.where((hl & g)[..., None], np.asarray(blur), a)
        src = a if vertical else a.transpose(1, 0, 2)
        got = g if vertical else g.T
    got &= holes
    out[got] = (src[got].astype(float) * shade).astype(np.uint8)
    return out, got


def mirror_fill(rgb, own, region, at, direction, shade, band=60):
    """Hidden rows painted as the part's own rows reflected about a straight line (y = at), so the plates and their
    leading carry on instead of smearing (a thigh's top under the tassets)."""
    h, w = own.shape
    holes = region & ~own
    ys, xs = np.nonzero(holes)
    d = np.abs(at - ys) % (2 * band)
    d = np.where(d < band, d, 2 * band - 1 - d)
    sy = np.where(ys < at, at + d, at - d)
    ok = (sy >= 0) & (sy < h)
    ys, xs, sy = ys[ok], xs[ok], sy[ok]
    ok = own[sy, xs]
    out = np.zeros_like(rgb)
    got = np.zeros(own.shape, bool)
    out[ys[ok], xs[ok]] = (rgb[sy[ok], xs[ok]].astype(float) * shade).astype(np.uint8)
    got[ys[ok], xs[ok]] = True
    if direction:
        rest_px, rest = fill(np.where(got[..., None], out, rgb), own | got, region, direction, shade)
        take = rest & ~got
        out[take] = rest_px[take]
        got |= take
    return out, got


def main():
    cfg_path = sys.argv[1]
    debug = sys.argv[sys.argv.index("--debug") + 1] if "--debug" in sys.argv else None
    cfg = json.load(open(cfg_path))
    img = np.asarray(Image.open(cfg["src"]).convert("RGB")).astype(int)
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    green = g - np.maximum(r, b)
    fg = green < 60
    fg = morph(morph(fg, 3, False), 3, True) & fg
    rgb = img.copy()
    spill = fg & (green > 0)
    rgb[..., 1] = np.where(spill, np.maximum(r, b), g)
    rgb = rgb.astype(np.uint8)
    red = (r > 45) & (r > 2.2 * g) & (r > 1.8 * b)

    shape = fg.shape
    claimed = np.zeros(shape, bool)
    own = {}
    for pid in cfg["claim"]:
        spec = cfg["parts"][pid]
        m = poly_mask(shape, spec["poly"]) & fg & ~claimed
        if spec.get("notRed"):
            core = big_components(morph(morph(m & ~red, 5, False), 5, True), 400)
            m = fill_holes(morph(core, 5, True) & m & ~red) & m
        own[pid] = m
        claimed |= m

    u = cfg["unitsPerPx"]
    gx, gy = cfg["ground"]
    os.makedirs(cfg["out"], exist_ok=True)
    manifest = {"unitsPerPx": u, "parts": {}, "joints": {}}
    for key in ("damp", "hang"):
        if key in cfg:
            manifest[key] = cfg[key]
    debug_layers = []
    for pid in cfg["claim"]:
        spec = cfg["parts"][pid]
        layer = np.zeros(shape + (4,), np.uint8)
        alpha = np.zeros(shape, bool)
        if "grip" in spec:
            gi = Image.new("RGBA", (shape[1], shape[0]), (0, 0, 0, 0))
            d = ImageDraw.Draw(gi)
            (x0, y0), (x1, y1), wd = spec["grip"]["from"], spec["grip"]["to"], spec["grip"]["width"]
            d.line([(x0, y0), (x1, y1)], fill=(20, 8, 8, 255), width=wd)
            d.line([(x0, y0), (x1, y1)], fill=(122, 26, 24, 255), width=wd - 8)
            ga = np.asarray(gi)
            gm = ga[..., 3] > 0
            layer[gm] = ga[gm]
            alpha |= gm
        work, have = rgb.copy(), own[pid].copy()
        for f in spec.get("fills", []):
            # each fill may build on the ones before it (a cape filled behind the legs, then up behind the torso)
            region = poly_mask(shape, f["poly"])
            if "mirrorAt" in f:
                px, got = mirror_fill(work, have, region, f["mirrorAt"], f["dir"], f.get("shade", 1.0), f.get("band", 60))
            else:
                px, got = fill(work, have, region, f["dir"], f.get("shade", 1.0), f.get("period", 48))
            got &= ~alpha & ~have
            layer[got, :3] = px[got]
            layer[got, 3] = 255
            alpha |= got
            work[got] = px[got]
            have |= got
        m = own[pid]
        layer[m, :3] = rgb[m]
        layer[m, 3] = 255
        alpha |= m
        ys, xs = np.nonzero(alpha)
        x0, x1, y0, y1 = xs.min() - 2, xs.max() + 3, ys.min() - 2, ys.max() + 3
        crop = layer[y0:y1, x0:x1]
        Image.fromarray(crop, "RGBA").save(os.path.join(cfg["out"], f"{pid}.png"))
        jx, jy = spec["joint"]
        manifest["parts"][pid] = {"src": f"{pid}.png", "pivot": [jx - int(x0), jy - int(y0)]}
        manifest["joints"][pid] = [round((jx - gx) * u, 1), round((jy - gy) * u, 1)]
        debug_layers.append((pid, layer))
    json.dump(manifest, open(os.path.join(cfg["out"], "manifest.json"), "w"), indent=1)

    if debug:
        os.makedirs(debug, exist_ok=True)
        colors = [(255, 60, 60), (60, 200, 255), (255, 200, 0), (180, 80, 255), (0, 220, 120), (255, 120, 200), (120, 255, 60),
                  (255, 140, 0), (60, 90, 255), (0, 255, 255), (200, 200, 200), (255, 0, 255), (140, 70, 20)]
        base = rgb.astype(float) * 0.45
        tint = base.copy()
        for (pid, _), c in zip(debug_layers, colors):
            tint[own[pid]] = rgb[own[pid]] * 0.5 + np.array(c) * 0.5
        Image.fromarray(tint.astype(np.uint8)).save(os.path.join(debug, "owners.png"))
        for pid, layer in debug_layers:
            canvas = Image.new("RGBA", (shape[1], shape[0]), (40, 40, 40, 255))
            canvas.alpha_composite(Image.fromarray(layer, "RGBA"))
            canvas.convert("RGB").save(os.path.join(debug, f"{pid}.png"))


if __name__ == "__main__":
    main()
