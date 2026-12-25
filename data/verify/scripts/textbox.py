"""Contrast and height of one line of text.

python textbox.py frame.png X Y WIDTH HEIGHT     a box around the line, with a little background on every side
"""
import sys

from pictures import arguments, linear, load, np

parser = arguments(__doc__)
parser.add_argument("frame")
parser.add_argument("box", type=int, nargs=4, metavar="N", help="x y width height")
args = parser.parse_args()
x, y, w, h = args.box
img = load(args.frame)
lum = linear(img.crop((x, y, x + w, y + h))) @ [0.2126, 0.7152, 0.0722]
back = np.median(np.concatenate((lum[0], lum[-1], lum[:, 0], lum[:, -1])))
far = np.abs(lum - back)
if far.max() <= 0.01:
    sys.exit("one flat color: the box holds no text")
ink = far > far.max() / 2
text = np.median(lum[ink])
rows = np.flatnonzero(ink.any(axis=1))
print(f"contrast {(max(text, back) + 0.05) / (min(text, back) + 0.05):.1f}:1   ink height {rows[-1] - rows[0] + 1} px of a {img.height} px frame")
