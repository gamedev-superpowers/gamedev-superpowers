"""Brightness of an overdraw view, where brighter means more layers on the same pixel.

python overdraw.py before.png [after.png ...]
"""
from pictures import arguments, load, np

parser = arguments(__doc__)
parser.add_argument("frames", nargs="+")
for frame in parser.parse_args().frames:
    view = np.asarray(load(frame).convert("L")).astype(float)
    print(f"{frame}: mean {view.mean():.1f}, over 200 in {(view > 200).mean():.1%} of the frame")
