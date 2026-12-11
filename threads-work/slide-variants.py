"""Make distinct slides from the three real slide photos only.

Each variant keeps a real slide (glass, frost, edges) and a real smear, then
changes what a lab would actually vary: how far the blood was dragged
(smear length), which way the slide lies (vertical flip), how thick the
film is (density), and the stain (unstained red-orange, dried brown, Wright
pink-purple, Giemsa blue-purple). The smear's own median colour becomes the
ink colour its writings are listed in.

usage: python3 variants.py <threads.json> <outdir>
"""
import colorsys
import json
import random
import sys

from PIL import Image, ImageChops, ImageFilter

SRC = {
    "unstained": ("slide-unstained.jpg", 0.265, 0.71, 0.125),  # file, smear start, smear end, label x
    "stained": ("slide-stained.jpg", 0.265, 0.71, 0.125),
    "stained-clean": ("slide-stained-clean.jpg", 0.265, 0.71, 0.125),
    "wide": ("slide-wide.jpg", 0.035, 0.71, 0.83),
}
# stains as (hue in degrees, saturation scale, value scale)
STAINS = {
    "fresh": (8, 1.25, 0.92),
    "unstained": (18, 1.0, 1.0),
    "dried": (14, 0.75, 0.72),
    "wright": (318, 0.62, 0.97),
    "giemsa": (268, 0.55, 0.9),
    "original": None,
}
W_OUT = 1100
ORIGINALS = {
    "womb": dict(src="unstained", stain="original", flip=False, length=1.0, density=1.0),
    "atone": dict(src="stained", stain="original", flip=False, length=1.0, density=1.0),
    "ink": dict(src="wide", stain="original", flip=False, length=1.0, density=1.0),
}


def smear_mask(im):
    s = im.convert("HSV").getchannel("S")
    return s.point(lambda v: 0 if v < 22 else min(255, (v - 22) * 4)).filter(ImageFilter.GaussianBlur(2))


def restain(im, mask, hue, sat, val):
    h, s, v = im.convert("HSV").split()
    h2 = h.point(lambda _: int(hue / 360 * 255))
    s2 = s.point(lambda x: min(255, int(x * sat)))
    v2 = v.point(lambda x: min(255, int(x * val)))
    re = Image.merge("HSV", (h2, s2, v2)).convert("RGB")
    return Image.composite(re, im, mask)


def densify(im, mask, d, bg=(236, 233, 228)):
    # thicker or thinner film: push the smear away from / toward clean glass
    bands = []
    for band, b in zip(im.split(), bg):
        bands.append(band.point(lambda v, b=b: max(0, min(255, int(b - (b - v) * d)))))
    return Image.composite(Image.merge("RGB", bands), im, mask)


def resmear(im, x0, x1, scale):
    """Drag the blood shorter or longer: rescale the smear region along x."""
    W, H = im.size
    a, b = int(W * x0), int(W * x1)
    region = im.crop((a, 0, b, H))
    mask = smear_mask(region)
    # clean glass to lay down first, stretched from the empty end of the slide
    clean = im.crop((int(W * 0.73), 0, int(W * 0.87), H)).resize((b - a, H))
    out = im.copy()
    out.paste(clean, (a, 0))
    nw = max(10, min(int((b - a) * scale), int(W * 0.9) - a))
    out.paste(region.resize((nw, H)), (a, 0), mask.resize((nw, H)))
    return out


def median_color(im, mask):
    px = [p for p, m in zip(im.resize((220, 80)).getdata(), mask.resize((220, 80)).getdata()) if m > 160]
    if not px:
        return (150, 40, 40)
    px.sort(key=lambda p: sum(p))
    return px[len(px) // 3]  # a little toward the dense end


def ink(rgb):
    # legible on cream: keep the hue, pull lightness down, keep it saturated
    h, l, s = colorsys.rgb_to_hls(*(c / 255 for c in rgb))
    r, g, b = colorsys.hls_to_rgb(h, 0.33, min(1, s * 1.1 + 0.15))
    return "#%02x%02x%02x" % (int(r * 255), int(g * 255), int(b * 255))


def make(seed, src, stain, flip, length, density):
    file, x0, x1, label_x = SRC[src]
    im = Image.open(file).convert("RGB")
    if abs(length - 1) > 0.02:
        im = resmear(im, x0, x1, length)
    if flip:
        im = im.transpose(Image.FLIP_TOP_BOTTOM)
    mask = smear_mask(im)
    if STAINS[stain]:
        hue, sat, val = STAINS[stain]
        random.seed(seed)
        # the wide photo's film is far more saturated than the others; meet them halfway
        sat *= 0.7 if src == "wide" else 1
        im = restain(im, mask, (hue + random.uniform(-6, 6)) % 360, sat * random.uniform(0.92, 1.08), val)
    if abs(density - 1) > 0.01:
        im = densify(im, mask, density)
    im = im.resize((W_OUT, int(im.height * W_OUT / im.width)), Image.LANCZOS)
    return im, ink(median_color(im, smear_mask(im))), label_x


def main():
    threads, out = sys.argv[1], sys.argv[2]
    ids = json.load(open(threads))
    plan = {}
    stains = ["unstained", "fresh", "wright", "dried", "giemsa", "unstained", "fresh"]
    for i, tid in enumerate(ids):
        rnd = random.Random(tid)
        src = "wide" if i % 5 == 2 else ("stained-clean" if i % 3 == 1 else "unstained")
        spec = dict(
            src=src,
            stain=stains[(i * 3 + rnd.randint(0, 6)) % len(stains)],
            flip=rnd.random() < 0.5,
            # the label sits at the far end of a wide slide; don't drag blood over it
            length=round(rnd.uniform(0.72, 1.0 if src == "wide" else 1.22), 2),
            density=round(rnd.uniform(0.7, 1.45), 2),
        )
        # the three the user chose stay exactly as photographed
        spec = ORIGINALS.get(tid, spec)
        im, color, label_x = make(tid, **spec)
        im.save(f"{out}/{tid}.jpg", quality=84, optimize=True, progressive=True)
        plan[tid] = dict(spec, ink=color, labelX=label_x, w=im.width, h=im.height)
        print(tid, spec, color)
    json.dump(plan, open(f"{out}/slides.json", "w"), indent=1)


if __name__ == "__main__":
    main()
