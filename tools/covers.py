"""Fetch the cover of every game in data/cases.json for its cartridge label, and of the games of the Daily.

    python tools/covers.py [--only "Half-Life 2 (2004)"] [--missing]

data/covers.json names one source per game: a Steam app id, a Microsoft Store product id,
or the address of an image. `crop` (left, top, right, bottom, from 0 to 1) trims a store banner.
Writes web/public/covers/<slug>.webp and stores a plastic color for each cartridge under
`shells`, picked from the cover. Needs Pillow and numpy.
"""

import argparse
import colorsys
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "data/covers.json"
OUT = ROOT / "web/public/covers"
SIZE = (600, 872)
GRAPHITE = "#34363a"


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (cover-fetch)"})
    for wait in (5, 15, 30, 0):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code != 429 or not wait:
                raise
            time.sleep(wait)


def steam_urls(ids):
    query = {
        "ids": [{"appid": i} for i in ids],
        "context": {"language": "english", "country_code": "US"},
        "data_request": {"include_assets": True},
    }
    address = "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json="
    items = json.loads(fetch(address + urllib.parse.quote(json.dumps(query))))["response"]["store_items"]
    urls = {}
    for item in items:
        assets = item["assets"]
        name = assets.get("library_capsule_2x") or assets["library_capsule"]
        path = assets["asset_url_format"].replace("${FILENAME}", name)
        urls[item["appid"]] = "https://shared.steamstatic.com/store_item_assets/" + path
    return urls


def microsoft_urls(ids):
    address = "https://displaycatalog.mp.microsoft.com/v7.0/products?market=US&languages=en-us&bigIds="
    urls = {}
    for product in json.loads(fetch(address + ",".join(ids)))["Products"]:
        images = product["LocalizedProperties"][0]["Images"]
        poster = next(i for i in images if i["ImagePurpose"] == "Poster")
        urls[product["ProductId"]] = f"https:{poster['Uri']}?w=900"
    return urls


def label(image, crop):
    if crop:
        w, h = image.size
        image = image.crop((round(crop[0] * w), round(crop[1] * h), round(crop[2] * w), round(crop[3] * h)))
    if image.width / image.height < 0.9:
        return ImageOps.fit(image, SIZE, Image.Resampling.LANCZOS)
    # Square and wide art would lose its title to the crop, so it sits on a blurred copy of itself.
    back = ImageOps.fit(image, SIZE).filter(ImageFilter.GaussianBlur(40)).point(lambda v: v * 0.7)
    front = ImageOps.contain(image, SIZE, Image.Resampling.LANCZOS)
    back.paste(front, ((SIZE[0] - front.width) // 2, (SIZE[1] - front.height) // 2))
    return back


def shells(image, count):
    """The strongest hues of the cover as muted plastic, one for each cartridge of the game."""
    small = np.asarray(image.resize((60, 80)).convert("RGB")).reshape(-1, 3) / 255
    weight = Counter()
    for r, g, b in small:
        hue, light, sat = colorsys.rgb_to_hls(r, g, b)
        chroma = sat * (1 - abs(2 * light - 1))
        if chroma > 0.16:
            weight[int(hue * 18) % 18] += chroma
    strong = [hue for hue, total in weight.most_common() if total > len(small) * 0.025]
    colors = []
    for hue in strong:
        if all(min((hue - other) % 18, (other - hue) % 18) > 1 for other in colors):
            colors.append(hue)
    plastic = []
    for hue in colors:
        warm = hue in (1, 2)  # Dark orange turns brown, so these hues become gold.
        r, g, b = colorsys.hls_to_rgb((hue + 0.5) / 18, 0.44 if warm else 0.38, 0.7 if warm else 0.52)
        plastic.append("#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255)))
    plastic += [GRAPHITE, "#c9c4b8", "#7b2320", "#1f4a63", "#5a4a86"]
    return plastic[:count]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="refresh one game")
    parser.add_argument("--missing", action="store_true", help="fetch only the covers that are not in web/public/covers yet")
    options = parser.parse_args()
    sources = json.loads(SOURCES.read_text(encoding="utf-8"))
    cases = Counter(case["game"] for case in json.loads((ROOT / "data/cases.json").read_text(encoding="utf-8")))
    cases.update(json.loads(path.read_text(encoding="utf-8"))["game"] for path in (ROOT / "data/launches").glob("*.json"))
    chosen = {game: entry for game, entry in sources.items() if options.only in (None, game)}
    if options.missing:
        chosen = {game: entry for game, entry in chosen.items() if not (OUT / f"{entry.get('slug')}.webp").exists()}
    steam = [entry["steam"] for entry in chosen.values() if "steam" in entry]
    microsoft = [entry["microsoft"] for entry in chosen.values() if "microsoft" in entry]
    urls = (steam_urls(steam) if steam else {}) | (microsoft_urls(microsoft) if microsoft else {})
    OUT.mkdir(parents=True, exist_ok=True)

    def make(item):
        game, entry = item
        address = entry.get("image") or urls[entry.get("steam") or entry.get("microsoft")]
        image = label(Image.open(io.BytesIO(fetch(address))).convert("RGB"), entry.get("crop"))
        entry["slug"] = re.sub(r"[^a-z0-9]+", "-", game.lower()).strip("-")
        entry["shells"] = shells(image, cases[game])
        image.save(OUT / f"{entry['slug']}.webp", quality=82, method=6)

    with ThreadPoolExecutor(6) as pool:
        list(pool.map(make, chosen.items()))
    SOURCES.write_text(json.dumps(sources, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    missing = sorted(set(cases) - set(sources))
    print(f"{len(chosen)} covers written" + (f"; no cover for {', '.join(missing)}" if missing else ""))


if __name__ == "__main__":
    main()
