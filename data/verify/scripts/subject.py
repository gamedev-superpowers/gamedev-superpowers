"""One object or effect: its silhouette, how well its outline separates, and straight cuts in it.

python subject.py with.png without.png     the same frozen frame, with the object and without it
"""
import sys

from pictures import Image, arguments, load, np, oklab, same_size, save

parser = arguments(__doc__)
parser.add_argument("shown", metavar="with")
parser.add_argument("hidden", metavar="without")
args = parser.parse_args()
a, b = oklab(load(args.shown)), oklab(load(args.hidden))
same_size(a, b)
d = np.linalg.norm(a - b, axis=2)
mask = d > 0.02
if not mask.any():
    sys.exit("nothing changed: the subject is hidden, off screen or was not switched off")
ys, xs = np.where(mask)
print(f"covers {mask.mean():.1%} of the frame, x {xs.min()}-{xs.max()}  y {ys.min()}-{ys.max()}")
save(Image.fromarray((~mask * 255).astype(np.uint8)), args.out, "silhouette.png")


def longest_run(row):
    edges = np.flatnonzero(np.diff(np.concatenate(([0], row.astype(int), [0]))))
    return max(edges[1::2] - edges[::2], default=0)


# Outline: is the object lighter or darker than what is directly behind it?
inner = mask.copy()
inner[1:-1, 1:-1] &= mask[:-2, 1:-1] & mask[2:, 1:-1] & mask[1:-1, :-2] & mask[1:-1, 2:]
rim = mask & ~inner
print(f"outline within 0.05 lightness of the background: {np.mean(np.abs(a[..., 0] - b[..., 0])[rim] < 0.05):.0%}")

# Cut: the change falls to nothing in one pixel along a straight horizontal or vertical line.
for name, m, axis in (("vertical", mask, 0), ("horizontal", mask.T, 1)):
    size = d if axis == 0 else d.T
    step = (m[:, 1:] != m[:, :-1]) & (np.abs(np.diff(size, axis=1)) > 0.03)
    runs = [longest_run(step[:, i]) for i in range(step.shape[1])]
    at = int(np.argmax(runs))
    print(f"longest straight {name} edge: {runs[at]} px at {'x' if axis == 0 else 'y'} {at}")
