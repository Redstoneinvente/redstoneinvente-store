#!/usr/bin/env python3
"""
Builds the skin layers used by the on-site phone renders.

Reads the printable PDFs in public/printables (the artwork as drawn, at true
scale), cuts each design page down to the phone outline, makes everything
outside the outline and inside the camera cutout transparent, and writes:

  public/renders/<device>/<finish>.webp   skin layers (RGBA)
  src/config/render-data.json             outline aspect, corner radius and
                                          camera cutout box per device

Prototype Glow (the glow-in-the-dark special edition) is the Prototype light
artwork with its white LED strips printed in glow material. The strips are
the only thick pure-white shapes on the page named in ART (the 1 VI dark page
draws them grey, so 1 VI uses its light page).
It writes a day layer (strips tinted like phosphor) and a night layer (the
artwork dimmed, strips glowing). Models without artwork (1 VII) get no
layers; render-data still records their outline from device-art.tsx.

Needs poppler (pdftoppm) and Pillow.  Usage: python3 scripts/make-skins.py
"""
import json
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRINT = os.path.join(ROOT, "public", "printables")
OUT = os.path.join(ROOT, "public", "renders")
DATA = os.path.join(ROOT, "src", "config", "render-data.json")
HEIGHT = 1400  # output height in px

# page number in the PDF -> finish name. Camera seed = a point inside the cutout (fractions).
ART = {
    "xperia-1-iv": {"pdf": "xperia-1-iv.pdf", "pages": {2: "prototype-light", 3: "prototype-red"}, "seed": (0.17, 0.207), "cut": True, "strips": ("prototype-red", 240)},
    # 1 V: its PDF's page labels still read "Xperia 1 VI" (copied from the 1 VI file); the artwork is the 1 V's.
    "xperia-1-v": {"pdf": "xperia-1-v.pdf", "pages": {2: "prototype-light", 3: "prototype-dark"}, "seed": (0.185, 0.2), "cut": True, "strips": ("prototype-light", 250)},
    "xperia-1-vi": {"pdf": "xperia-1-vi.pdf", "pages": {2: "prototype-light", 3: "prototype-dark"}, "seed": (0.185, 0.2), "cut": True, "strips": ("prototype-light", 250)},
    # 1 VIII: the artwork marks the square camera island as a solid block; it is
    # cut out, and the render draws the island in its place (see phone-render.tsx).
    "xperia-1-viii": {"pdf": "xperia-1-viii.pdf", "pages": {2: "prototype-light", 3: "prototype-dark"}, "seed": (0.18, 0.21), "cut": True, "island": True, "strips": ("prototype-dark", 240)},
}

# From src/components/device-art.tsx GEOMETRY, for models without artwork.
GEOM = {
    "xperia-1-vii": {"w": 271, "h": 584, "module": (18.5, 20.5, 60, 197, 29)},
}


def runs(flags):
    r, s = [], None
    for i, f in enumerate(flags + [False]):
        if f and s is None:
            s = i
        if not f and s is not None:
            r.append((s, i))
            s = None
    return r


def crop_phone(page):
    im = page.convert("RGB")
    w, h = im.size
    g = im.convert("L").point(lambda p: 255 if p < 240 else 0)
    top = int(h * 0.17)
    body = g.crop((0, top, w, int(h * 0.9)))
    cols = [body.crop((x, 0, x + 1, body.height)).getbbox() is not None for x in range(w)]
    c = max(runs(cols), key=lambda r: r[1] - r[0])
    strip = body.crop((c[0], 0, c[1], body.height))
    rows = [strip.crop((0, y, strip.width, y + 1)).getbbox() is not None for y in range(strip.height)]
    r = max(runs(rows), key=lambda r: r[1] - r[0])
    return im.crop((c[0], top + r[0], c[1], top + r[1]))


def flood_mask(im, seed, thresh):
    """Mask (L, 255 = filled) of the region flood-filled from seed."""
    t = im.copy()
    ImageDraw.floodfill(t, seed, (255, 0, 255), thresh=thresh)
    return ImageChops.difference(t, im).convert("L").point(lambda p: 255 if p else 0)


def outside_mask(im):
    w, h = im.size
    m = Image.new("L", im.size, 0)
    for corner in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if sum(im.getpixel(corner)) > 700:
            m = ImageChops.lighter(m, flood_mask(im, corner, 30))
    return m


def body_and_radius(alpha):
    """Opaque outline box (fractions) and corner radius (fraction of body width).
    The radius comes from the diagonal: a corner of radius r is first hit at r(1 - 1/sqrt 2)."""
    bb = alpha.getbbox()
    d = 0
    while d < (bb[2] - bb[0]) // 2 and alpha.getpixel((bb[0] + d, bb[1] + d)) < 128:
        d += 1
    r = d / (1 - 0.70710678)
    w, h = alpha.size
    box = {"x": bb[0] / w, "y": bb[1] / h, "w": (bb[2] - bb[0]) / w, "h": (bb[3] - bb[1]) / h}
    return box, r / (bb[2] - bb[0])


def norm_box(mask, size):
    bb = mask.getbbox()
    w, h = size
    return {"x": bb[0] / w, "y": bb[1] / h, "w": (bb[2] - bb[0]) / w, "h": (bb[3] - bb[1]) / h}


def save(img, device, finish):
    os.makedirs(os.path.join(OUT, device), exist_ok=True)
    scale = HEIGHT / img.height
    img = img.resize((round(img.width * scale), HEIGHT), Image.LANCZOS)
    img.save(os.path.join(OUT, device, f"{finish}.webp"), quality=88, method=6)
    return img.size


def odd(n):
    n = max(3, int(n))
    return n if n % 2 else n + 1


def strip_mask(coloured, thresh):
    """L mask (255 = LED strip) from a coloured-page layer: thick near-white shapes.
    An opening (erode, then dilate) removes thin lines, text and dots."""
    r, g, b, a = coloured.split()
    lo = ImageChops.darker(ImageChops.darker(r, g), b).point(lambda p: 255 if p >= thresh else 0)
    m = ImageChops.multiply(lo, a.point(lambda p: 255 if p > 200 else 0))
    k = odd(coloured.width * 0.014)
    m = m.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k + 2))
    return m.filter(ImageFilter.GaussianBlur(1.2))


def glow_layers(light, strips):
    """light: RGBA Prototype light layer; strips: L mask the same size. Returns (day, night)."""
    w, h = light.size
    alpha = light.getchannel("A")
    base = light.convert("RGB")
    # Day: the artwork as printed, strips in pale phosphor vinyl.
    phosphor = Image.new("RGB", (w, h), (222, 238, 208))
    day = Image.composite(phosphor, base, strips)
    # Night: artwork barely visible, strips glowing with a soft bloom.
    dim = ImageChops.multiply(base, Image.new("RGB", (w, h), (34, 40, 38)))
    bloom = strips.filter(ImageFilter.GaussianBlur(w * 0.02)).point(lambda p: min(255, int(p * 1.6)))
    halo = Image.composite(Image.new("RGB", (w, h), (46, 190, 110)), dim, bloom.point(lambda p: int(p * 0.55)))
    night = Image.composite(Image.new("RGB", (w, h), (170, 255, 200)), halo, strips)
    out = []
    for im in (day, night):
        rgba = im.convert("RGBA")
        rgba.putalpha(alpha)
        out.append(rgba)
    return out


def main():
    data = {}
    with tempfile.TemporaryDirectory() as tmp:
        for device, spec in ART.items():
            pdf = os.path.join(PRINT, spec["pdf"])
            if not os.path.exists(pdf):
                print(f"skip {device}: {pdf} missing", file=sys.stderr)
                continue
            entry = None
            layers = {}
            for page, finish in spec["pages"].items():
                prefix = os.path.join(tmp, f"{device}-{page}")
                subprocess.run(["pdftoppm", "-r", "300", "-png", "-f", str(page), "-l", str(page), pdf, prefix],
                               check=True, stderr=subprocess.DEVNULL)
                png = [f for f in os.listdir(tmp) if f.startswith(f"{device}-{page}")][0]
                phone = crop_phone(Image.open(os.path.join(tmp, png)))
                outside = outside_mask(phone)
                seed = (int(spec["seed"][0] * phone.width), int(spec["seed"][1] * phone.height))
                alpha = ImageChops.invert(outside)
                if entry is None:
                    # Light page has the cleanest cutout edge; measure everything from it.
                    cam = flood_mask(phone, seed, 40)
                    body, radius = body_and_radius(alpha)
                    entry = {
                        "aspect": phone.width / phone.height,
                        "body": body,
                        "radius": radius,
                        "camera": norm_box(cam, phone.size) if spec["cut"] else None,
                        "cameraBlock": None if spec["cut"] else norm_box(cam, phone.size),
                        "art": True,
                        "island": bool(spec.get("island")),
                    }
                    cut_mask = cam
                if spec["cut"]:
                    alpha = ImageChops.subtract(alpha, cut_mask.filter(ImageFilter.MaxFilter(3)))
                rgba = phone.convert("RGBA")
                rgba.putalpha(alpha)
                layers[finish] = rgba
                save(rgba, device, finish)
                print(device, finish, rgba.size)
            light = layers["prototype-light"]
            src, thresh = spec["strips"]
            strips = strip_mask(layers[src], thresh).resize(light.size)
            day, night = glow_layers(light, strips)
            save(day, device, "glow-day")
            save(night, device, "glow-night")
            data[device] = entry

        for device, g in GEOM.items():
            W = 900
            H = round(W * g["h"] / g["w"])
            s = W / g["w"]
            r = 18 * s
            shape = Image.new("L", (W, H), 0)
            d = ImageDraw.Draw(shape)
            d.rounded_rectangle((2 * s, 2 * s, W - 2 * s, H - 2 * s), r, fill=255)
            x, y, w, h, rx = g["module"]
            m = 3
            box = ((x - m) * s, (y - m) * s, (x + w + m) * s, (y + h + m) * s)
            d.rounded_rectangle(box, (rx + m) * s, fill=0)
            data[device] = {
                "aspect": W / H,
                "body": {"x": 2 * s / W, "y": 2 * s / H, "w": (W - 4 * s) / W, "h": (H - 4 * s) / H},
                "radius": r / (W - 4 * s),
                "camera": {"x": box[0] / W, "y": box[1] / H, "w": (box[2] - box[0]) / W, "h": (box[3] - box[1]) / H},
                "cameraBlock": None,
                "art": False,
                "island": False,
            }
            print(device, "outline only", (W, H))

    with open(DATA, "w") as f:
        json.dump(data, f, indent=2, sort_keys=True)
        f.write("\n")
    print("wrote", os.path.relpath(DATA, ROOT))


if __name__ == "__main__":
    main()
