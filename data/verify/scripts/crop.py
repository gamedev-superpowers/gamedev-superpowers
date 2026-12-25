"""Cut out a part of a frame and enlarge it without smoothing.

python crop.py frame.png X Y WIDTH HEIGHT [--scale 4]
"""
from pathlib import Path

from pictures import Image, arguments, load, save

parser = arguments(__doc__)
parser.add_argument("frame")
parser.add_argument("box", type=int, nargs=4, metavar="N", help="x y width height")
parser.add_argument("--scale", type=int, default=4)
args = parser.parse_args()
x, y, w, h = args.box
image = load(args.frame).crop((x, y, x + w, y + h)).resize((w * args.scale, h * args.scale), Image.NEAREST)
save(image, args.out, f"{Path(args.frame).stem}.crop-{x}-{y}.png")
