"""Save the paintings of the Art page from Wikimedia Commons.

    python tools/paintings.py [--only starry,raft]

data/art/paintings.json names the Commons page of each painting in `source`. This checks that
Commons lists the file as public domain, writes web/public/art/paintings/<id>.webp and a small
one for the wall in small/, and stores the size and license in the same record. Without --only
it fetches only the pictures that are missing. Needs Pillow.

Commons does not know every law, so check the rest yourself: the painter died before 1957, and
the picture was published before 1931.

A long scroll shows one part: `crop` is [left, top, right, bottom], each from 0 to 1.
"""

import argparse
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data/art/paintings.json"
OUT = ROOT / "web/public/art/paintings"
FETCH_WIDTH = 1280
SIZE = (1000, 1000)
SMALL = (360, 360)
PAUSE = 2  # Seconds between files. Commons refuses a client that hurries.
Image.MAX_IMAGE_PIXELS = 200_000_000  # A whole scroll is larger than Pillow expects.
FREE = re.compile(r"public domain|cc0|^pd", re.I)


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "gamedev-superpowers-paintings/1.0"})
    for wait in (5, 15, 40, 90):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code not in (429, 503):
                raise
        except (urllib.error.URLError, TimeoutError):
            pass
        time.sleep(wait)
    raise SystemExit(f"Commons keeps refusing {url}")


def about(source):
    query = {
        "action": "query",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata",
        "iiurlwidth": FETCH_WIDTH,
        "titles": urllib.parse.unquote(source.rsplit("/", 1)[1]),
        "redirects": 1,
        "format": "json",
        "formatversion": 2,
    }
    page = json.loads(fetch("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(query)))["query"]["pages"][0]
    if "imageinfo" not in page:
        raise SystemExit(f"Not on Commons: {source}")
    return page["imageinfo"][0]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="comma separated ids")
    only = parser.parse_args().only
    paintings = json.loads(DATA.read_text(encoding="utf-8"))
    (OUT / "small").mkdir(parents=True, exist_ok=True)
    for painting in paintings:
        path = OUT / f"{painting['id']}.webp"
        if painting["id"] not in only.split(",") if only else path.exists():
            continue
        info = about(painting["source"])
        license_name = info["extmetadata"].get("LicenseShortName", {}).get("value", "")
        if not FREE.search(license_name):
            raise SystemExit(f"{painting['id']} is not listed as public domain: {license_name or 'no license'}")
        crop = painting.get("crop")
        image = Image.open(io.BytesIO(fetch(info["url" if crop else "thumburl"]))).convert("RGB")
        if crop:
            image = image.crop([round(part * side) for part, side in zip(crop, image.size * 2)])
        image.thumbnail(SIZE, Image.Resampling.LANCZOS)
        image.save(path, quality=78, method=6)
        small = image.copy()
        small.thumbnail(SMALL, Image.Resampling.LANCZOS)
        small.save(OUT / "small" / path.name, quality=70, method=6)
        painting.update(width=image.width, height=image.height, license=license_name)
        painting.pop("image", None)
        DATA.write_text(json.dumps(paintings, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
        print(f"{painting['id']:14} {image.width}x{image.height} {path.stat().st_size // 1024:4} KB  {license_name}", flush=True)
        time.sleep(PAUSE)


if __name__ == "__main__":
    main()
