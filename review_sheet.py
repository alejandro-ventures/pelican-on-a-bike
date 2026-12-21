#!/usr/bin/env python
"""Build a hero-crop review sheet from a run directory: hero-crops.png (2x2 crops at native res)."""
import sys, pathlib
from PIL import Image, ImageDraw
RUN = pathlib.Path(__file__).resolve().parent
rd = RUN / sys.argv[1]
crops = [("t0.png", (330, 20, 970, 700), "t0 hero"), ("t8.png", (240, 20, 1000, 700), "t8 hero"),
         ("t30.png", (0, 0, 1280, 720), "t30 village"), ("t36.png", (0, 0, 1280, 720), "t36 lighthouse")]
W, H = 660, 520
sheet = Image.new("RGB", (W * 2, H * 2), (16, 16, 20)); d = ImageDraw.Draw(sheet)
for i, (fn, box, label) in enumerate(crops):
    fp = rd / fn
    if not fp.exists(): continue
    im = Image.open(fp).convert("RGB").crop(box).resize((W, H), Image.LANCZOS)
    x, y = (i % 2) * W, (i // 2) * H; sheet.paste(im, (x, y)); d.rectangle([x, y, x + 110, y + 18], fill=(0, 0, 0)); d.text((x + 4, y + 3), label, fill=(255, 230, 150))
sheet.save(rd / "hero-crops.png"); print("saved", rd / "hero-crops.png")
