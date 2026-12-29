"""The layout of every page of the booklets as a wireframe, the way a flatplan is
drawn: grey for a picture, a bar for a line of display type, a hairline for a
line of text. The page map (src/page-map.js) draws the pages that are not read
with it.

  python3 scripts/make-page-map-wires.py                      write src/page-map-wires.js
  python3 scripts/make-page-map-wires.py --inks [hohhot,…]    the pictures of the pages in black and white alone, as
                                                              dots and as cut shapes: public/assets/booklets/map/*.png
  python3 scripts/make-page-map-wires.py --look hohhot out.jpg [3,4]
                                                              the real pages with their wireframes: all of them, or
                                                              the ones named, large and with a ruler over them

Needs numpy and Pillow (the Python of the bundled Codex runtime has both). It
reads the page pictures in public/assets/booklets. What a picture cannot tell,
or was read wrongly, is said by hand in scripts/page-map-wires/<book>.json, a
page number to:

  "auto": false                        nothing is read off the picture
  "ground": "light", "dark" or "picture" (one picture fills the page)
  "clear": [[x, y, w, h], ...]         forget what was read inside these boxes
  "pictures": [[x, y, w, h], ...]      a picture; its grey is taken from the page, or is a fifth number, 0 to 1
  "titles": [[x, y, w, h], ...]        a bar
  "text": [[x, y, w, n, pitch], ...]   n lines, pitch apart; a sixth number is the width of the last one

All in thousandths of the page's WIDTH, from its top left corner. After new
pages: correct the file for that book, look, then write.
"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

REPO = Path(__file__).resolve().parent.parent
ROOT = REPO / "public" / "assets" / "booklets"
SAID = Path(__file__).resolve().parent / "page-map-wires"
W = 640
# pages, and the page's width in points: how large type is, in the hand
BOOKS = {"hohhot": (16, 396), "pitchfork": (20, 612), "specimen": (16, 666), "enlargements": (16, 612), "offscreen": (12, 396)}

def page_image(book, number):
    if book == "pitchfork":
        if number in (1, 20): return Image.open(ROOT / f"pitchfork-{1 if number == 1 else 11:02d}.jpg").convert("RGB")
        im = Image.open(ROOT / f"pitchfork-{number // 2 + 1:02d}.jpg").convert("RGB")
        half = im.width // 2
        return im.crop((0, 0, half, im.height) if number % 2 == 0 else (im.width - half, 0, im.width, im.height))
    return Image.open(ROOT / f"{book}-{number:02d}.jpg").convert("RGB")

def runs_of(mask):
    padded = np.zeros((mask.shape[0], mask.shape[1] + 2), dtype=np.int8); padded[:, 1:-1] = mask
    edges = np.diff(padded, axis=1)
    return [list(zip(np.flatnonzero(row == 1).tolist(), np.flatnonzero(row == -1).tolist())) for row in edges]

def components(mask):
    parent, boxes, previous = [], [], []
    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    for y, runs in enumerate(runs_of(mask)):
        now = []
        for x0, x1 in runs:
            label = None
            for a0, a1, other in previous:
                if a0 <= x1 and x0 <= a1:
                    root = find(other)
                    if label is None: label = root
                    elif root != label: parent[root] = label
            if label is None: label = len(parent); parent.append(label); boxes.append([x0, y, x1, y + 1])
            b = boxes[label]; b[0] = min(b[0], x0); b[1] = min(b[1], y); b[2] = max(b[2], x1); b[3] = max(b[3], y + 1)
            now.append((x0, x1, label))
        previous = now
    merged = {}
    for i, b in enumerate(boxes):
        r = find(i)
        m = merged.setdefault(r, list(b)); m[0] = min(m[0], b[0]); m[1] = min(m[1], b[1]); m[2] = max(m[2], b[2]); m[3] = max(m[3], b[3])
    return list(merged.values())

def box_mean(a, r):
    s = np.pad(a.astype(np.float64), ((r + 1, r), (r + 1, r)), mode="edge").cumsum(0).cumsum(1); n = 2 * r + 1
    return (s[n:, n:] - s[:-n, n:] - s[n:, :-n] + s[:-n, :-n]) / (n * n)

def smear(mask, gap):
    out = mask.copy()
    for y, runs in enumerate(runs_of(mask)):
        for (_, a1), (b0, _) in zip(runs, runs[1:]):
            if b0 - a1 <= gap: out[y, a1:b0] = True
    return out

def read(im, points):
    h = round(im.height * W / im.width); unit = 1000 / W
    rgb = np.asarray(im.resize((W, h), Image.LANCZOS)).astype(np.float64) / 255
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
    hist, edges = np.histogram(lum, bins=40, range=(0, 1)); peak = int(hist.argmax())
    share = hist[max(0, peak - 1):peak + 2].sum() / hist.sum(); ground = (edges[peak] + edges[peak + 1]) / 2
    kind = "picture" if share < 0.3 else "dark" if ground < 0.4 else "light"
    base = np.median(rgb[np.abs(lum - ground) < 0.05], axis=0) if share >= 0.3 else rgb.mean((0, 1))
    out = {"ground": kind, "pictures": [], "titles": [], "lines": []}
    pt = W / points
    if kind == "picture": out["pictures"].append([0, 0, W, h])
    else:
        ink = np.abs(rgb - base).max(2) > 0.14
        pictures = [[x0 - 5, y0 - 5, x1 + 5, y1 + 5] for x0, y0, x1, y1 in components(box_mean(ink, 8) > 0.74) if x1 - x0 >= 30 and y1 - y0 >= 26]
        i = 0
        while i < len(pictures):
            j = next((j for j in range(len(pictures)) if j != i and pictures[i][0] <= pictures[j][2] and pictures[j][0] <= pictures[i][2] and pictures[i][1] <= pictures[j][3] and pictures[j][1] <= pictures[i][3]), None)
            if j is None: i += 1; continue
            a, b = pictures[i], pictures[j]
            pictures[i] = [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]; pictures.pop(j); i = 0
        rest = ink.copy()
        for box in pictures:
            x0, y0, x1, y1 = max(0, box[0]), max(0, box[1]), min(W, box[2]), min(h, box[3])
            out["pictures"].append([x0, y0, x1, y1]); rest[y0:y1, x0:x1] = False
        small = 15.5 * pt  # taller than this it is not running text
        for x0, y0, x1, y1 in components(smear(rest, max(3, round(5.5 * pt)))):
            w, t = x1 - x0, y1 - y0
            if t < 2 or w < 4 * pt: continue
            if t <= small and w > t * 0.9:
                rows = rest[y0:y1, x0:x1].sum(1); middle = y0 + float((rows * np.arange(t)).sum() / max(1, rows.sum())) + 0.5
                out["lines"].append([x0, middle, x1])
            elif w > 3 * pt and t > small: out["titles"].append([x0, y0, x1, y1])
    s = lambda v: round(v * unit)
    out["pictures"] = [[s(a), s(b), s(c) - s(a), s(d) - s(b)] for a, b, c, d in out["pictures"]]
    out["titles"] = [[s(a), s(b), s(c) - s(a), s(d) - s(b)] for a, b, c, d in out["titles"]]
    out["lines"] = [[s(a), s(m), s(c) - s(a)] for a, m, c in out["lines"]]
    return out, lum, unit

def inside(box, areas):
    cx, cy = box[0] + box[2] / 2, box[1] + (box[3] / 2 if len(box) > 3 else 0)
    return any(x <= cx <= x + w and y <= cy <= y + h for x, y, w, h in areas)

def page(book, number):
    im = page_image(book, number); points = BOOKS[book][1]
    found, lum, unit = read(im, points)
    path = SAID / f"{book}.json"
    said = json.loads(path.read_text()).get(str(number), {}) if path.exists() else {}
    if said.get("auto") is False: found = {"ground": found["ground"], "pictures": [], "titles": [], "lines": []}
    if said.get("ground"): found["ground"] = said["ground"]
    clear = said.get("clear", [])
    for key in ("pictures", "titles"): found[key] = [b for b in found[key] if not inside(b, clear)]
    found["lines"] = [b for b in found["lines"] if not inside([b[0], b[1], b[2]], clear)]
    found["pictures"] += [list(b) for b in said.get("pictures", [])]; found["titles"] += [list(b) for b in said.get("titles", [])]
    for x, y, w, n, pitch, *last in said.get("text", []):
        found["lines"] += [[x, round(y + i * pitch), last[0] if last and i == n - 1 else w] for i in range(n)]
    # Each picture's own grey, light ones not lighter than can be seen.
    for b in found["pictures"]:
        if len(b) < 5:
            x0, y0, x1, y1 = [max(0, round(v / unit)) for v in (b[0], b[1], b[0] + b[2], b[1] + b[3])]
            b.append(round(float(lum[y0:max(y0 + 1, y1), x0:max(x0 + 1, x1)].mean()), 2))
    found["height"] = round(1000 * im.height / im.width)
    return found, im

def draw(found, width):
    s = width / 1000; H = round(found["height"] * s); dark = found["ground"] == "dark"
    im = Image.new("RGB", (width, H), (0, 17, 34) if dark else (255, 255, 255)); d = ImageDraw.Draw(im); ink = (255, 255, 255) if dark else (0, 17, 34)
    for x, y, w, h, tone in found["pictures"]:
        g = round(105 + 100 * tone) if not dark else round(70 + 90 * tone); d.rectangle([x * s, y * s, max(x * s, (x + w) * s - 1), max(y * s, (y + h) * s - 1)], fill=(g, g + 2, g + 5))
    for x, y, w in found["lines"]: d.line([x * s, y * s, (x + w) * s, y * s], fill=ink, width=1)
    for x, y, w, h in found["titles"]: d.rectangle([x * s, y * s, max(x * s, (x + w) * s - 1), max(y * s, (y + h) * s - 1)], fill=ink)
    return im

def sheet(book, out, numbers=None, big=False):
    numbers = numbers or list(range(1, BOOKS[book][0] + 1)); width = 560 if big else 290; cols = max(1, (1960 if big else 2000) // (width * (2 if big else 1) + 14))
    tiles = [(page(book, n), n) for n in numbers]; H = round(tiles[0][0][0]["height"] * width / 1000) + 14
    rows = -(-len(tiles) // cols); im = Image.new("RGB", (cols * (width * (2 if big else 1) + 14), rows * H * (1 if big else 2)), (150, 150, 165)); d = ImageDraw.Draw(im)
    for i, ((found, real), n) in enumerate(tiles):
        x = (i % cols) * (width * (2 if big else 1) + 14); y = (i // cols) * H * (1 if big else 2)
        small = real.resize((width, round(real.height * width / real.width)), Image.LANCZOS); wire = draw(found, width)
        if big:
            grid = ImageDraw.Draw(small)
            for v in range(0, 2100, 100):
                p = v * width / 1000; c = (255, 0, 90) if v % 500 == 0 else (255, 150, 180)
                if p < width: grid.line([p, 0, p, small.height], fill=c)
                if p < small.height: grid.line([0, p, width, p], fill=c); grid.text((2, p + 1), str(v), fill=(255, 0, 90))
                if p < width: grid.text((p + 2, 1), str(v), fill=(255, 0, 90))
        im.paste(small, (x, y)); im.paste(wire, (x + width, y) if big else (x, y + H)); d.text((x + 4, y + 4), str(n), fill=(255, 0, 0))
    im.save(out, quality=84); print(out, im.size)

def in_columns(lines):
    """Every line with its place in its column of text, so that a small drawing can leave out every other one."""
    out, columns = [], []
    for x, y, w in sorted((l for l in lines if l[2] > 6), key=lambda l: (l[1], l[0])):
        for column in columns:
            left, right, last, n = column
            if y - last < 60 and min(right, x + w) - max(left, x) > 0.5 * min(right - left, w):
                column[:] = [min(left, x), max(right, x + w), y, n + (y > last)]; break
        else: column = [x, x + w, y, 0]; columns.append(column)
        out.append((column[3], x, y, w))
    return out

def pitch(book_pages):
    """The usual distance from line to line."""
    gaps = []
    for found in book_pages:
        rows = {}
        for i, x, y, w in in_columns(found["lines"]): rows.setdefault(round(x / 40), []).append(y)
        for ys in rows.values(): gaps += [b - a for a, b in zip(ys, ys[1:]) if 6 < b - a < 60]
    return round(float(np.median(gaps)))

def weights(found):
    """Every picture as black (k), white (w), hatched (x) or an outline (o), so that it stands off what it lies on."""
    dark = found["ground"] == "dark"; layers = []
    for x, y, w, h, tone in found["pictures"]:
        cx, cy = x + w / 2, y + h / 2
        under = next((l for l in reversed(layers) if l[1][0] <= cx <= l[1][0] + l[1][2] and l[1][1] <= cy <= l[1][1] + l[1][3]), None)
        on_black = under[0] in "ko" if under else dark
        if on_black: kind = "w" if tone > (under[2] + 0.04 if under else 0.38) else "o"
        else: kind = "k" if tone < 0.62 else "x"
        layers.append((kind, (x, y, w, h), tone))
    return layers

def by_ground(box, layers, dark):
    """A bar or a line, cut where what it lies on changes: on white paper, on black paper, on a white picture, on a black one."""
    on = [[], [], [], []]; left = [box]
    for kind, (px, py, pw, ph), _ in reversed(layers):
        rest = []
        for x, y, w, h in left:
            x0, x1, y0, y1 = max(x, px), min(x + w, px + pw), max(y, py), min(y + h, py + ph)
            if x1 <= x0 or y1 < y0 or (h and y1 == y0): rest.append((x, y, w, h)); continue
            on[2 + (kind in "ko")].append((x0, y0, x1 - x0, y1 - y0))
            rest += [b for b in ((x, y, x0 - x, h), (x1, y, x + w - x1, h), (x0, y, x1 - x0, y0 - y), (x0, y1, x1 - x0, y + h - y1)) if b[2] > 0 and (b[3] > 0 or not h and b[3] == 0 and b[0] != x0)]
        left = rest
    on[dark] += left
    return on

def write(out):
    """All of it as the module the site loads."""
    books, pitches = {}, {}
    for book, (count, _) in BOOKS.items():
        books[book] = pages = []
        read_pages = [page(book, n)[0] for n in range(1, count + 1)]; pitches[book] = pitch(read_pages)
        for found in read_pages:
            H = found["height"]; dark = found["ground"] == "dark"
            cut = lambda x, y, w, h: (max(0, x), max(0, y), min(1000, x + w) - max(0, x), min(H, y + h) - max(0, y))
            rects = lambda boxes: "".join("M%d %dh%dv%dh%dz" % (x, y, w, h, -w) for x, y, w, h in boxes if w > 0 and h > 0)
            layers = [(kind, cut(*box), tone) for kind, box, tone in weights(found)]
            entry = {"h": H, "g": int(dark)}
            pictures = []
            for kind, box, _tone in layers:
                if pictures and pictures[-1][0] == kind: pictures[-1][1].append(box)
                else: pictures.append((kind, [box]))
            if pictures: entry["p"] = [[kind, rects(boxes)] for kind, boxes in pictures]
            bars = [by_ground(cut(*b[:4]), layers, dark) for b in found["titles"]]
            entry["t"] = [rects(b for on in bars for b in on[place]) for place in range(4)]
            lines = [(i, by_ground((max(0, x), y, min(1000, x + w) - max(0, x), 0), layers, dark)) for i, x, y, w in in_columns(found["lines"])]
            entry["l"] = [["".join("M%d %dh%d" % b[:3] for i, on in lines if keep(i) for b in on[place]) for keep in (lambda i: i % 4 == 0, lambda i: i % 4 == 2, lambda i: i % 2)] for place in range(4)]
            pages.append(entry)
    out.write_text("""// Written by scripts/make-page-map-wires.py. Do not edit by hand.
// The layout of every page of every booklet, as a flatplan draws it, in thousandths of the
// page's width. h: its height; g: 1 for a black page. p: its pictures in the order they lie,
// black (k), white (w), hatched (x) or an outline on black (o). t: its lines of display type,
// l: its lines of text, each in four: what lies on white paper, on black paper, on a white
// picture, on a black one. The lines of text come in three parts, every fourth line, the other even ones and the odd ones, for
// drawings too small for all of them; linePitch is the usual way from line to line.
export const linePitch = """ + json.dumps(pitches, separators=(",", ":")) + "\nexport const pageWires = " + json.dumps(books, separators=(",", ":")) + "\n")
    print(out.relative_to(REPO), out.stat().st_size // 1024, "KB")

# ---- The pictures in two colours ----

INK = (0, 17, 34)
DOTS = 72      # dots across a page
CUT = 640      # the width cut shapes are drawn at

def two_colours(mask, out):
    im = Image.fromarray(np.where(mask, 1, 0).astype(np.uint8), "P")
    im.putpalette([*INK, 255, 255, 255]); im.save(out, optimize=True, bits=1)

def otsu(a):
    """The grey that parts the dark from the light best."""
    hist, edges = np.histogram(a, bins=64, range=(0, 1)); share = hist / max(1, hist.sum()); grey = (edges[:-1] + edges[1:]) / 2
    dark = share.cumsum(); mean = (share * grey).cumsum()
    apart = (mean[-1] * dark - mean) ** 2 / np.maximum(1e-9, dark * (1 - dark))
    return float(grey[int(apart.argmax())])

def places(found, width, height):
    s = width / 1000
    for x, y, w, h, *_ in found["pictures"]:
        box = [round(max(0, x) * s), round(max(0, y) * s), min(width, round((x + w) * s)), min(height, round((y + h) * s))]
        if box[2] - box[0] > 1 and box[3] - box[1] > 1: yield box

def inks(book):
    folder = REPO / "public" / "assets" / "booklets" / "map"
    for n in range(1, BOOKS[book][0] + 1):
        found, real = page(book, n); light = found["ground"] != "dark"
        grey = ImageOps.grayscale(real)
        # Dots: Atkinson's way of passing on what is left over, as on the cards.
        W, H = DOTS, round(DOTS * found["height"] / 1000); out = np.full((H, W), light)
        for x0, y0, x1, y1 in places(found, W, H):
            f = real.width / W; crop = grey.crop((round(x0 * f), round(y0 * f), round(x1 * f), min(real.height, round(y1 * f))))
            a = np.asarray(ImageOps.autocontrast(crop.resize((x1 - x0, y1 - y0), Image.LANCZOS), cutoff=1)).astype(float) / 255
            for y in range(a.shape[0]):
                for x in range(a.shape[1]):
                    white = a[y, x] > 0.5; left = (a[y, x] - white) / 8; out[y0 + y, x0 + x] = white
                    for dx, dy in ((1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
                        if 0 <= x + dx < a.shape[1] and y + dy < a.shape[0]: a[y + dy, x + dx] += left
        two_colours(out, folder / f"{book}-{n:02d}-dots.png")
        # Cut: what is lighter than its surroundings, the small things gone.
        W, H = CUT, round(CUT * found["height"] / 1000); out = np.full((H, W), light); big = grey.resize((W, H), Image.LANCZOS)
        for x0, y0, x1, y1 in places(found, W, H):
            crop = ImageOps.autocontrast(big.crop((x0, y0, x1, y1)), cutoff=1)
            fine = np.asarray(crop.filter(ImageFilter.GaussianBlur(W * 0.0065))).astype(float) / 255
            wide = np.asarray(crop.filter(ImageFilter.GaussianBlur(W * 0.07))).astype(float) / 255
            out[y0:y1, x0:x1] = fine > 0.45 * otsu(fine) + 0.55 * wide - 0.015
        two_colours(out, folder / f"{book}-{n:02d}-cut.png")
    print(book, *(f"{kind} {sum(f.stat().st_size for f in folder.glob(f'{book}-*-{kind}.png')) // 1024} KB" for kind in ("dots", "cut")))

if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--inks"]:
        for book in args[1].split(",") if len(args) > 1 else BOOKS: inks(book)
        sys.exit()
    if args[:1] == ["--look"]:
        numbers = [int(v) for v in args[3].split(",")] if len(args) > 3 else None
        sheet(args[1], args[2], numbers, big=bool(numbers))
    else: write(REPO / "src" / "page-map-wires.js")
