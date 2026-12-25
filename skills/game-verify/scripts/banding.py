"""Steps along one row of a black-to-white ramp drawn over the full width.

python banding.py ramp.png [--row 200]
"""
from pictures import arguments, load, np

parser = arguments(__doc__)
parser.add_argument("ramp")
parser.add_argument("--row", type=int, default=200)
args = parser.parse_args()
image = np.asarray(load(args.ramp).convert("L")).astype(int)
row = image[min(args.row, len(image) - 1)]
steps = np.flatnonzero(np.diff(row))
longest = max(len(run) for run in np.split(row, steps + 1))
print(f"{len(steps)} steps across {len(row)} px, longest flat run {longest} px")
