"""Save a still picture of every demo, shown on the site until the demo itself runs.

Usage: python tools/posters.py [--only SLUG[,SLUG...]] [--sheet OUT.png]
       python tools/posters.py --paths [--only PATH[,PATH...]] [--sheet OUT.png]
Writes web/public/posters/SLUG.webp. Run it for a demo you added or changed the look of. The one on the arcade PC of the
home page also gets web/public/images/arcade.webp, the picture for a device that cannot run it.
--paths writes the covers of the learning paths instead, web/public/paths/PATH.webp: the part of the demo that "frame"
names in data/paths.json. A demo you save also gets its covers saved again.
--sheet also saves all of them on one picture, to look at. Needs Playwright, Pillow and Edge or Chromium.
"""
import argparse
import base64
import io
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "tools/demo-test.html").as_uri()
OUT = ROOT / "web/public/posters"
COVERS = ROOT / "web/public/paths"
COVER_WIDTH = 640
# Demos with nothing to see at the usual moment, and the second when there is.
MOMENTS = {"smooth-damping": 1.9, "dot-product": 0.5, "first-read": 0.7, "deformable-snow": 1.2, "path-tracing": 6, "gpu-particles": 8, "composition-and-focal-point": 5, "hardware-limits-as-creative-catalysts": 9}
# The same for the covers of paths, by path.
COVER_MOMENTS = {"platformer": 12, "shooter": 2.5, "racing-game": 9}
# The first demo in web/src/scripts/arcade-cartridges.ts, set up and cropped as it is there.
ARCADE = {"slug": "juice-and-feedback-layers", "state": {"px": 215}, "frame": [155, 50, 392, 288]}
# `part` is a piece of the demo to cut out, and `scale` how much larger than its 640 pixels the demo is drawn for that.
DRAW = """async ([slug, seconds, width, often, part, scale = 1]) => {
  const { defs, art } = Demo, def = defs[slug];
  const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
  const params = Object.fromEntries(def.params.map(({ k, v }) => [k, v]));
  const mouse = { x: -1, y: -1, down: false, clicked: false, inside: false };
  const input = { keys: new Set(), pressed: new Set(), mouse, auto: true };
  const W = 640, H = def.h ?? 300;
  canvas.width = W * scale; canvas.height = H * scale;
  context.scale(scale, scale);
  const draw = () => def.draw(context, state, params, W, H, input);
  Demo._mouse = mouse;
  let state = def.init(params);
  def.update(state, 1 / 60, params, input); // some demos have nothing to draw before it
  if (await art.first(draw)) { // the demo may have measured a picture that was not complete yet
    def.dispose?.(state);
    state = def.init(params);
  }
  Object.assign(state, part?.state);
  for (let step = 0; step < seconds * 60; step++) {
    def.update(state, 1 / 60, params, input);
    if (often && step % 4 === 0) draw(); // a picture that builds up over many frames
  }
  await art.first(draw);
  def.dispose?.(state);
  const still = document.createElement('canvas'), pen = still.getContext('2d');
  const [x, y, w, h] = part?.frame ?? [0, 0, W, H];
  still.width = width; still.height = Math.round((h * width) / w);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(canvas, x * scale, y * scale, w * scale, h * scale, 0, 0, still.width, still.height);
  return still.toDataURL('image/webp', 0.78).split(',')[1];
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="slugs or, with --paths, ids of paths, comma separated (default: all of them)")
    parser.add_argument("--paths", action="store_true", help="the covers of the learning paths")
    parser.add_argument("--at", type=float, help="seconds into the demo")
    parser.add_argument("--width", type=int, default=480)
    parser.add_argument("--sheet", type=Path)
    options = parser.parse_args()
    only = options.only.split(",") if options.only else None
    paths = {key: path for shelf in json.loads((ROOT / "data/paths.json").read_text(encoding="utf-8")) for key, path in shelf["paths"].items()}
    OUT.mkdir(parents=True, exist_ok=True)
    COVERS.mkdir(exist_ok=True)
    failed = []
    pictures = {}
    with sync_playwright() as playwright:
        args = ["--allow-file-access-from-files", "--enable-gpu"]
        try:
            browser = playwright.chromium.launch(channel="msedge" if sys.platform == "win32" else None, args=args)
        except Exception:
            browser = playwright.chromium.launch(args=args)
        page = browser.new_page()
        page.goto(f"{PAGE}#none")
        page.wait_for_function("window.DONE", timeout=60000)
        page.evaluate("document.fonts.ready")

        def save(file, slug, width, part=None, scale=1, moment=None):
            try:
                seconds = options.at or moment or MOMENTS.get(slug, 3)
                pictures[file] = base64.b64decode(page.evaluate(DRAW, [slug, seconds, width, slug in MOMENTS, part, scale]))
                file.write_bytes(pictures[file])
            except Exception as error:
                failed.append(f"{file.stem}: {str(error).splitlines()[0]}")

        if options.paths:
            covers = only or list(paths)
        else:
            # "one-scene" belongs to the consoles pages, which draw it themselves.
            slugs = only or page.evaluate("Object.keys(Demo.defs).filter((slug) => slug !== 'one-scene')")
            for slug in slugs:
                save(OUT / f"{slug}.webp", slug, options.width)
            if ARCADE["slug"] in slugs:
                save(ROOT / "web/public/images/arcade.webp", ARCADE["slug"], ARCADE["frame"][2], ARCADE)
            covers = [key for key, path in paths.items() if path["cover"] in slugs]
        for key in covers:
            x, y, width = paths[key]["frame"]
            # Twice the size, because a frame can be a small part of the demo.
            save(COVERS / f"{key}.webp", paths[key]["cover"], COVER_WIDTH, {"frame": [x, y, width, width * 10 / 16]}, 2, COVER_MOMENTS.get(key))
        browser.close()
    print(f"saved {len(pictures)} pictures, {sum(map(len, pictures.values())) // 1024} KB")
    if options.sheet:
        from PIL import Image

        columns, w, h = 14, 170, 110
        sheet = Image.new("RGB", (columns * w, -(-len(pictures) // columns) * h), "#333")
        for index, data in enumerate(pictures.values()):
            picture = Image.open(io.BytesIO(data)).convert("RGB")
            picture.thumbnail((w - 4, h - 4))
            sheet.paste(picture, (index % columns * w, index // columns * h))
        sheet.save(options.sheet)
    if failed:
        print("FAILED\n" + "\n".join(failed))
        sys.exit(1)


if __name__ == "__main__":
    main()
