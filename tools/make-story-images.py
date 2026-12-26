#!/usr/bin/env python3
"""Homepage hero + "From your blouse to hand Aari work" story images, from one transparent cut-out.

Usage:  py tools/make-story-images.py <bridal-blouse-cutout.png>
Writes images/hero/:
  bridal-aari-blouse-hero_{480,768,1024,1280}w.webp  the finished blouse (home + bridal hero, story finish)
  bridal-aari-blouse-plain_{768,1024}w.webp          the same blouse with the embroidery taken away (silk only)
  bridal-aari-blouse-mask_{768,1024}w.png            0 silk, 128 gold thread work, 255 beads/pearls/stones
The site uses only the hero sizes; the plain and mask images belonged to an earlier homepage story. Pillow only.

Tuned for the current photo (1536x1024 cut-out): the texture threshold in step 1 and the sleeve-hem
rows in below_hem() would need checking for a different picture.
"""
import sys, os, colorsys
from PIL import Image, ImageFilter, ImageChops

src = sys.argv[1]
out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'images', 'hero')
W, H = 1024, 683
source = Image.open(src).convert('RGBA')
os.makedirs(out_dir, exist_ok=True)
for w, q in ((480, 82), (768, 80), (1024, 78), (1280, 74)):     # keep the largest under 200 KB
    source.resize((w, round(w * source.height / source.width)), Image.LANCZOS).save(
        os.path.join(out_dir, f'bridal-aari-blouse-hero_{w}w.webp'), 'WEBP', quality=q, alpha_quality=80, method=6)
im = source.resize((W, H), Image.LANCZOS)
alpha = list(im.getchannel('A').get_flattened_data())
base = Image.alpha_composite(Image.new('RGBA', (W, H), (222, 178, 138, 255)), im).convert('RGB')
BASE = list(base.get_flattened_data())
N = W * H

def dist(c, d):
    return abs(c[0] - d[0]) + abs(c[1] - d[1]) + abs(c[2] - d[2])

def fill_from(mask):
    """Normalized convolution: fabric colour at masked pixels from nearby unmasked fabric."""
    weight = Image.new('L', (W, H)); weight.putdata([0 if m or alpha[i] < 200 else 255 for i, m in enumerate(mask)])
    weight = weight.filter(ImageFilter.MinFilter(7))   # skip the shadow halo right next to the embroidery
    pre = Image.composite(base, Image.new('RGB', (W, H)), weight)
    layers = []
    for r in (12, 28, 60):
        layers.append((list(pre.filter(ImageFilter.GaussianBlur(r)).get_flattened_data()), list(weight.filter(ImageFilter.GaussianBlur(r)).get_flattened_data())))
    out = []
    for i in range(N):
        for P, Wt in layers:
            w = Wt[i]
            if w > 25:
                p = P[i]; k = 255 / w
                out.append((min(255, int(p[0] * k)), min(255, int(p[1] * k)), min(255, int(p[2] * k))))
                break
        else:
            out.append((222, 178, 138))
    return out

# 1. Embroidery is grainy (beads, chain stitch); the silk is smooth even in its folds. So the
#    embroidery is wherever the fine detail (pixel minus a light blur) is strong.
hf = ImageChops.difference(base, base.filter(ImageFilter.GaussianBlur(1.6))).convert('L').filter(ImageFilter.GaussianBlur(3))
inner = im.getchannel('A').point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MinFilter(7))
region = Image.composite(hf.point(lambda v: 255 if v > 12 else 0), Image.new('L', (W, H)), inner)
region = region.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))      # drop seams and specks
region = region.filter(ImageFilter.MaxFilter(3))                                         # cover bead edges
grown = list(region.filter(ImageFilter.MaxFilter(9)).get_flattened_data())
REG = list(region.get_flattened_data()); INNER = list(inner.get_flattened_data())
# the outer few pixels at the garment edge follow the embroidery next to them (neckline, hems)
mask = [REG[i] > 0 or (alpha[i] > 60 and not INNER[i] and grown[i] > 0) for i in range(N)]

# Pearls and red drops hang below each sleeve hem (rows measured on this photo at 1024 px wide).
def below_hem(x, y):
    if x < 240: return y > 574 + x * 4 / 240
    if x > 784: return y > 578 - (x - 784) * 4 / 240
    return False
def is_red(c): return c[0] > 100 and c[0] - c[1] > 70 and c[0] - c[2] > 55
hanging = [alpha[i] > 30 and below_hem(i % W, i // W) for i in range(N)]
mask = [m or hanging[i] or (alpha[i] > 60 and is_red(BASE[i])) for i, m in enumerate(mask)]
FILL = fill_from(mask)

# 3. Classify: beads (red, or bright and pale: pearls, stones) vs gold thread work.
def lum(c): return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
cls = bytearray(N)
for i in range(N):
    if not mask[i]: continue
    r, g, b = BASE[i]
    _, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if hanging[i] or is_red(BASE[i]) or (lum(BASE[i]) > lum(FILL[i]) + 14 and s < 0.3 and v > 0.78):
        cls[i] = 2
    else:
        cls[i] = 1

def morph_open(c, value, size=3):
    img = Image.new('L', (W, H)); img.putdata([255 if x == value else 0 for x in c])
    img = img.filter(ImageFilter.MinFilter(size)).filter(ImageFilter.MaxFilter(size))
    return [p > 127 for p in img.get_flattened_data()]

gold = [c == 1 for c in cls]
bead = morph_open(cls, 2)
bead = [b or hanging[i] for i, b in enumerate(bead)]
gold = [g or (cls[i] == 2 and not bead[i]) for i, g in enumerate(gold)]
for i in range(N):
    cls[i] = 2 if bead[i] else 1 if gold[i] else 0

# 4. Plain blouse: fabric everywhere embroidery was; beads hanging below a hem (tassels) are not fabric.
plain_alpha = [0 if hanging[i] else alpha[i] for i in range(N)]
plain = Image.new('RGBA', (W, H))
# Feather the fill a few pixels past each motif: the silk right beside the embroidery carries its shadow.
m_img = Image.new('L', (W, H)); m_img.putdata([255 if c else 0 for c in cls])
feather = list(m_img.filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(3)).get_flattened_data())
def mixc(c, d, t): return tuple(int(c[k] + (d[k] - c[k]) * t) for k in range(3))
plain.putdata([(FILL[i] + (plain_alpha[i],)) if cls[i] else (mixc(BASE[i], FILL[i], feather[i] / 255) + (alpha[i],)) for i in range(N)])
maskimg = Image.new('L', (W, H)); maskimg.putdata([(0, 128, 255)[c] for c in cls])

os.makedirs(out_dir, exist_ok=True)
for w in (1024, 768):
    h = round(w * H / W)
    p = plain if w == W else plain.resize((w, h), Image.LANCZOS)
    m = maskimg if w == W else maskimg.resize((w, h), Image.NEAREST)
    p.save(os.path.join(out_dir, f'bridal-aari-blouse-plain_{w}w.webp'), 'WEBP', quality=80, alpha_quality=80, method=6)
    m.save(os.path.join(out_dir, f'bridal-aari-blouse-mask_{w}w.png'), optimize=True)
counts = [cls.count(k) for k in (0, 1, 2)]
print('fabric/gold/bead pixels:', counts)
for f in sorted(os.listdir(out_dir)):  # sizes
    print(f, os.path.getsize(os.path.join(out_dir, f)) // 1024, 'KB')
