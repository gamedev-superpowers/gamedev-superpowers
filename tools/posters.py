"""Save a still picture of every demo, shown on the site until the demo itself runs.

Usage: python tools/posters.py [--only SLUG[,SLUG...]] [--sheet OUT.png]
Writes web/public/posters/SLUG.webp. Run it for a demo you added or changed the look of. The one on the arcade PC of the
home page also gets web/public/images/arcade.webp, the picture for a device that cannot run it.
--sheet also saves all of them on one picture, to look at. Needs Playwright, Pillow and Edge or Chromium.
"""
import argparse
import base64
import io
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "tools/demo-test.html").as_uri()
OUT = ROOT / "web/public/posters"
# Demos with nothing to see at the usual moment, and the second when there is.
MOMENTS = {"first-read": 0.7, "deformable-snow": 1.2, "path-tracing": 6, "gpu-particles": 8, "composition-and-focal-point": 5, "hardware-limits-as-creative-catalysts": 9}
# The first demo in web/src/scripts/arcade-cartridges.ts, set up and cropped as it is there.
ARCADE = {"slug": "weather-effects", "state": {"held": True, "goal": 0.03}, "frame": [70, 34, 499, 366]}
DRAW = """async ([slug, seconds, width, often, arcade]) => {
  const { defs, art } = Demo, def = defs[slug];
  const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
  const params = Object.fromEntries(def.params.map(({ k, v }) => [k, v]));
  const mouse = { x: -1, y: -1, down: false, clicked: false, inside: false };
  const input = { keys: new Set(), pressed: new Set(), mouse, auto: true };
  canvas.width = 640; canvas.height = def.h ?? 300;
  let state = def.init(params);
  const draw = () => def.draw(context, state, params, canvas.width, canvas.height, input);
  Demo._mouse = mouse;
  if (await art.first(draw)) { // the demo may have measured a picture that was not complete yet
    def.dispose?.(state);
    state = def.init(params);
  }
  Object.assign(state, arcade?.state);
  for (let step = 0; step < seconds * 60; step++) {
    def.update(state, 1 / 60, params, input);
    if (often && step % 4 === 0) draw(); // a picture that builds up over many frames
  }
  await art.first(draw);
  def.dispose?.(state);
  const still = document.createElement('canvas'), pen = still.getContext('2d');
  const [x, y, w, h] = arcade?.frame ?? [0, 0, canvas.width, canvas.height];
  still.width = arcade ? w : width; still.height = Math.round((h * still.width) / w);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(canvas, x, y, w, h, 0, 0, still.width, still.height);
  return still.toDataURL('image/webp', 0.78).split(',')[1];
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="slugs, comma separated (default: every demo)")
    parser.add_argument("--at", type=float, help="seconds into the demo")
    parser.add_argument("--width", type=int, default=480)
    parser.add_argument("--sheet", type=Path)
    options = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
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
        # "one-scene" belongs to the consoles pages, which draw it themselves.
        slugs = options.only.split(",") if options.only else page.evaluate("Object.keys(Demo.defs).filter((slug) => slug !== 'one-scene')")
        for slug in slugs:
            try:
                pictures[slug] = base64.b64decode(page.evaluate(DRAW, [slug, options.at or MOMENTS.get(slug, 3), options.width, slug in MOMENTS, None]))
                (OUT / f"{slug}.webp").write_bytes(pictures[slug])
                if slug == ARCADE["slug"]:
                    picture = page.evaluate(DRAW, [slug, 3, options.width, False, ARCADE])
                    (ROOT / "web/public/images/arcade.webp").write_bytes(base64.b64decode(picture))
            except Exception as error:
                failed.append(f"{slug}: {str(error).splitlines()[0]}")
        browser.close()
    print(f"saved {len(pictures)} posters, {sum(map(len, pictures.values())) // 1024} KB")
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
