"""Makes the copies the pages need: 800 px versions of the large pictures, and 1200x630 share pictures of the projects."""
import glob
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "img"))
for path in glob.glob(ROOT + "/work/*.webp") + glob.glob(ROOT + "/gallery/*.webp") + glob.glob(ROOT + "/services/*.webp") + glob.glob(ROOT + "/story/*.webp") + glob.glob(ROOT + "/walk/*.webp") + glob.glob(ROOT + "/projects/*-full.webp"):
    if path.endswith("-800.webp"):
        continue
    im = Image.open(path).convert("RGB")
    if im.width > 900:
        im.resize((800, round(im.height * 800 / im.width)), Image.LANCZOS).save(path[:-5] + "-800.webp", quality=74, method=6)
os.makedirs(ROOT + "/og", exist_ok=True)
for path in glob.glob(ROOT + "/work/???.webp"):
    im = Image.open(path).convert("RGB")
    h = round(im.width * 630 / 1200)
    top = round((im.height - h) * (.45 if im.height > im.width else .6))
    im.crop((0, top, im.width, top + h)).resize((1200, 630), Image.LANCZOS).save(f"{ROOT}/og/{os.path.basename(path)[:3]}.jpg", quality=80)
