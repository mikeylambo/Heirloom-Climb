"""Cut a painted parts sheet into one PNG per piece.

    python3 tools/cut-parts.py sheet.png out_dir [--bg 16,11,38] [--tol 40]

Every piece must stand apart on a flat background. Pieces come out as piece-01.png, piece-02.png, ... (left to right,
top to bottom) with the background made transparent. Rename them to their part ids (head, torso, armFU, ...), then
write manifest.json with each part's pivot pixel; see src/art/figures/painted.ts.
"""
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageFilter


def main() -> None:
    sheet, out = sys.argv[1], sys.argv[2]
    args = dict(zip(sys.argv[3::2], sys.argv[4::2]))
    img = Image.open(sheet).convert("RGB")
    a = np.asarray(img).astype(int)
    bg = np.array([int(v) for v in args["--bg"].split(",")]) if "--bg" in args else a[2, 2]
    tol = int(args.get("--tol", 40))
    fg = np.abs(a - bg).sum(2) > tol
    fg = np.asarray(Image.fromarray(fg.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(5))) > 0
    seen = np.zeros_like(fg)
    pieces = []
    h, w = fg.shape
    for y in range(h):
        for x in range(w):
            if fg[y, x] and not seen[y, x]:
                q = deque([(y, x)])
                seen[y, x] = True
                ys, xs = [], []
                while q:
                    cy, cx = q.popleft()
                    ys.append(cy)
                    xs.append(cx)
                    for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            q.append((ny, nx))
                if len(ys) > 400:
                    pieces.append((min(ys), min(xs), max(ys), max(xs)))
    pieces.sort(key=lambda b: (b[0] // 200, b[1]))
    alpha = Image.fromarray((np.abs(a - bg).sum(2) > tol).astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(0.7))
    rgba = img.copy()
    rgba.putalpha(alpha)
    import os

    os.makedirs(out, exist_ok=True)
    for i, (y0, x0, y1, x1) in enumerate(pieces, 1):
        rgba.crop((x0 - 2, y0 - 2, x1 + 3, y1 + 3)).save(f"{out}/piece-{i:02d}.png")
        print(f"piece-{i:02d}.png  {x1 - x0 + 1}x{y1 - y0 + 1} at ({x0},{y0})")


if __name__ == "__main__":
    main()
