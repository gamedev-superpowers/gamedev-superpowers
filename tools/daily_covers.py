"""Make the small covers the Daily shows next to a guess, and say in data/daily-games.json who has one.

    python tools/daily_covers.py                         only look which covers exist
    python tools/daily_covers.py "Portal 2" 620          from a Steam app id
    python tools/daily_covers.py "Tetris" https://...    from the address or path of a picture

Writes web/public/daily/games/<slug>.webp. A game without a cover shows its name on a plain card.
Needs Pillow.
"""

import argparse
import io
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
GAMES = ROOT / "data/daily-games.json"
OUT = ROOT / "web/public/daily/games"
SIZE = (132, 198)
STEAM = "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{}/library_600x900.jpg"


def slug(name):
    """The same file name as slugOf in web/src/scripts/daily/index.ts."""
    plain = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")


def read(source):
    if source.isdigit():
        source = STEAM.format(source)
    if not source.startswith("http"):
        return Path(source).read_bytes()
    request = urllib.request.Request(source, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(request, timeout=20).read()


def cover(data):
    """Crop a tall box to the size. Show a square or wide one whole, on a blurred copy of itself."""
    picture = Image.open(io.BytesIO(data)).convert("RGBA")
    picture = Image.alpha_composite(Image.new("RGBA", picture.size, "white"), picture).convert("RGB")
    filled = ImageOps.fit(picture, SIZE, Image.LANCZOS)
    if picture.width / picture.height < 0.78:
        return filled
    back = filled.filter(ImageFilter.GaussianBlur(12)).point(lambda value: value * 0.6)
    whole = ImageOps.contain(picture, SIZE, Image.LANCZOS)
    back.paste(whole, (0, (SIZE[1] - whole.height) // 2))
    return back


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("game", nargs="?")
    parser.add_argument("source", nargs="?")
    options = parser.parse_args()
    games = json.loads(GAMES.read_text("utf8"))
    if options.game:
        assert options.source, "say where the picture is"
        assert any(game[0] == options.game for game in games), f"{options.game}: missing from data/daily-games.json"
        cover(read(options.source)).save(OUT / f"{slug(options.game)}.webp", quality=62, method=6)
    rows = [[*game[:8], int((OUT / f"{slug(game[0])}.webp").exists())] for game in games]
    lines = ",\n".join(json.dumps(row, ensure_ascii=False) for row in rows)
    GAMES.write_text(f"[\n{lines}\n]\n", "utf8", newline="\n")
    print(sum(row[8] for row in rows), "of", len(rows), "games have a cover")


if __name__ == "__main__":
    main()
