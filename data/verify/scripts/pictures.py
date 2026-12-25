"""What the picture scripts share. Not run by itself."""
import argparse
import sys
import tempfile
from pathlib import Path

try:
    import numpy as np
    from PIL import Image
except ImportError as missing:
    sys.exit(f"{missing.name} is missing. Install both libraries first: {Path(sys.executable).name} -m pip install pillow numpy")


def arguments(doc):
    """A parser with --out. Pictures go to a temporary folder, so a check leaves nothing in the game project."""
    parser = argparse.ArgumentParser(description=doc, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, default=Path(tempfile.gettempdir()) / "game-verify", help="Folder for the pictures it writes")
    return parser


def load(path):
    try:
        return Image.open(path).convert("RGB")
    except OSError as error:
        sys.exit(f"cannot open {path}: {error}")


def save(image, out, name):
    out.mkdir(parents=True, exist_ok=True)
    image.save(out / name)
    print(f"wrote {out / name}")


def pixels(path):
    return np.asarray(load(path)).astype(int)


def same_size(a, b):
    if a.shape != b.shape:
        sys.exit(f"the pictures differ in size: {a.shape[1]}x{a.shape[0]} and {b.shape[1]}x{b.shape[0]}")


def linear(image):
    c = np.asarray(image) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def oklab(image):
    """Height x width x 3: lightness from 0 to 1, then a and b."""
    lms = np.cbrt(linear(image) @ np.array([[.4122214708, .2119034982, .0883024619],
                                            [.5363325363, .6806995451, .2817188376],
                                            [.0514459929, .1073969566, .6299787005]]))
    return lms @ np.array([[.2104542553, 1.9779984951, .0259040371],
                           [.7936177850, -2.4285922050, .7827717662],
                           [-.0040720468, .4505937099, -.8086757660]])
