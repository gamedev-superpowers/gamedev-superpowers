"""Measure one frame: value, color and the three places that differ most from their surroundings.

python look.py frame.png [reference.png ...]

The picture it writes holds six views: the frame, the strongest places marked, gray, three tones,
a tenth of the size, and color strength (white is vivid).
"""
from pathlib import Path

from PIL import ImageDraw, ImageFilter

from pictures import Image, arguments, load, np, oklab, save


def gray(a):                                       # 0-1 array to an RGB picture
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).convert("RGB")


def spots(img, count=3):                           # places that differ most from their surroundings
    small = img.resize((96, max(1, round(96 * img.height / img.width))), Image.BOX)
    d = np.linalg.norm(oklab(small.filter(ImageFilter.GaussianBlur(1.5)))
                       - oklab(small.filter(ImageFilter.GaussianBlur(9))), axis=2)
    h, w = d.shape
    yy, xx = np.mgrid[:h, :w]
    found, top = [], max(d.max(), 1e-6)
    for _ in range(count):
        y, x = np.unravel_index(d.argmax(), d.shape)
        found.append((x / w, y / h, d[y, x] / top))
        d[(xx - x) ** 2 + (yy - y) ** 2 < (w * 0.12) ** 2] = 0
    return found


def look(path, out):
    img = load(path)
    lab = oklab(img)
    L, C = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2])
    hue = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    lo, mid, hi = np.percentile(L, [5, 50, 95])
    strong = np.histogram(hue[C > 0.1], 12, (0, 360))[0] / L.size
    print(f"{path}  {img.width}x{img.height}")
    print(f"  value   p5 {lo:.2f}  median {mid:.2f}  p95 {hi:.2f}  spread {hi - lo:.2f}"
          f"  | black {np.mean(L < 0.02):.1%}  white {np.mean(L > 0.98):.1%}")
    print(f"  chroma  mean {C.mean():.3f}  vivid (over 0.15) {np.mean(C > 0.15):.1%}"
          f"  | strong hues (30 degree bins over 2% of the frame): {np.sum(strong > 0.02)}")
    found = spots(img)
    print("  spots   " + "   ".join(f"{i}: x {x:.2f} y {y:.2f} strength {s:.2f}" for i, (x, y, s) in enumerate(found, 1)))
    marked, r = img.copy(), img.width // 25
    for i, (x, y, s) in enumerate(found, 1):
        px, py = x * img.width, y * img.height
        ImageDraw.Draw(marked).ellipse((px - r, py - r, px + r, py + r), outline=(255, 0, 255), width=5 - i)
    tiny = img.resize((max(1, img.width // 10), max(1, img.height // 10)), Image.BOX)
    views = [marked, gray(L), gray(np.digitize(L, [0.4, 0.7]) / 2),
             tiny.resize(img.size, Image.BICUBIC), gray(C / 0.3)]
    sheet = Image.new("RGB", (img.width * 2, img.height * 3))
    for i, view in enumerate([img] + views):
        sheet.paste(view, (img.width * (i % 2), img.height * (i // 2)))
    save(sheet, out, f"{Path(path).stem}.look.png")


parser = arguments(__doc__)
parser.add_argument("frames", nargs="+")
args = parser.parse_args()
for frame in args.frames:
    look(frame, args.out)
