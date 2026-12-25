"""Where two pictures of the same view differ.

python diff.py before.png after.png [--tolerance 8]     the tolerance is for each color channel, 0 to 255
"""
from pictures import Image, arguments, np, pixels, same_size, save

parser = arguments(__doc__)
parser.add_argument("before")
parser.add_argument("after")
parser.add_argument("--tolerance", type=int, default=8)
args = parser.parse_args()
a, b = pixels(args.before), pixels(args.after)
same_size(a, b)
changed = np.abs(a - b).max(axis=2) > args.tolerance
print(f"{changed.sum()} of {changed.size} pixels changed ({100 * changed.mean():.3f}%)")
if changed.any():
    ys, xs = np.where(changed)
    print(f"changed area: x {xs.min()}-{xs.max()}, y {ys.min()}-{ys.max()}")
a[changed] = (255, 0, 255)
save(Image.fromarray(a.astype(np.uint8)), args.out, "diff.png")
