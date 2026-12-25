"""Pixels that change between frames of a still camera.

python flicker.py FOLDER     the folder holds frame_000.png, frame_001.png, ...
"""
import sys
from pathlib import Path

from pictures import Image, arguments, np, pixels, same_size, save

parser = arguments(__doc__)
parser.add_argument("folder", type=Path)
args = parser.parse_args()
files = sorted(args.folder.glob("*.png"))
if len(files) < 2:
    sys.exit(f"{args.folder} holds {len(files)} PNG files, and a comparison needs two")
before = pixels(files[0])
ever = np.zeros(before.shape[:2], bool)
for file in files[1:]:
    now = pixels(file)
    same_size(before, now)
    changed = np.abs(now - before).max(axis=2) > 8
    print(f"{file.name}: {changed.sum()} pixels changed")
    ever |= changed
    before = now
print(f"pixels that ever changed: {ever.sum()}")
save(Image.fromarray((ever * 255).astype(np.uint8)), args.out, "flicker.png")
