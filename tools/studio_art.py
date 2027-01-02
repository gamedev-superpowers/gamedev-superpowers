"""Draw the pictures of the Art studio: every wrong and fixed pair, every step of a repair and of a process.

    python tools/studio_art.py                     all of them, to web/public/art/studio/
    python tools/studio_art.py --only flat,fix-    those whose name starts with one of these
    python tools/studio_art.py --only flat --sheet out.png --dry    only one large picture of them, to look at

media/studio-art/ holds the code of the pictures. Needs Playwright, Pillow and Edge or Chromium.
"""

import argparse
import base64
import functools
import http.server
import io
import sys
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "web/public"
CODE = ROOT / "media/studio-art"
OUT = PUBLIC / "art/studio"
FPS = 24
PARTS = ["kit", "levels", "things", "screens", "repairs", "steps"]
PAGE = """<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="/handbook/styles/fonts.css">
<script src="/handbook/demos/core.js"></script><script src="/handbook/demos/world.js"></script><script src="/handbook/demos/artkit.js"></script>
"""


class Files(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        if path.startswith("/code/"):
            return str(CODE / path[6:])
        return super().translate_path(path)

    def do_GET(self):
        if self.path != "/":
            return super().do_GET()
        found = [name for name in PARTS if (CODE / f"{name}.js").exists()]
        body = (PAGE + "".join(f'<script src="/code/{name}.js"></script>' for name in found)).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", default="", help="beginnings of names, comma separated")
    parser.add_argument("--sheet", type=Path, help="also save all of them on one picture")
    parser.add_argument("--columns", type=int, default=4)
    parser.add_argument("--width", type=int, default=480, help="width of one picture on the sheet")
    parser.add_argument("--dry", action="store_true", help="do not write the pictures of the site")
    options = parser.parse_args()
    starts = tuple(options.only.split(",")) if options.only else ("",)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=str(PUBLIC)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    pictures, films, failed = {}, {}, []
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="msedge" if sys.platform == "win32" else None, args=["--enable-gpu"])
        except Exception:
            browser = playwright.chromium.launch(args=["--enable-gpu"])
        page = browser.new_page()
        page.on("pageerror", lambda error: failed.append(str(error)))
        page.goto(f"http://127.0.0.1:{server.server_address[1]}/")
        page.evaluate("async () => { await loadKit(); await document.fonts.ready; }")
        names = page.evaluate("[...Object.keys(PAIRS).flatMap((id) => [`${id}-bad`, `${id}-good`]), ...Object.entries(ROWS).flatMap(([id, list]) => list.map((_, k) => `${id}-${k}`))]")
        for name in (n for n in names if n.startswith(starts)):
            try:
                data = page.evaluate("""(name) => {
                  const at = name.lastIndexOf('-'), id = name.slice(0, at), end = name.slice(at + 1);
                  const fn = end === 'bad' ? PAIRS[id][0] : end === 'good' ? PAIRS[id][1] : ROWS[id][end];
                  return paint(fn).toDataURL('image/png').split(',')[1];
                }""", name)
                pictures[name] = Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")
            except Exception as error:
                failed.append(f"{name}: {str(error)[:300]}")
        moves = page.evaluate("Object.entries(MOVES).map(([id, m]) => [id, m.seconds])")
        for name, seconds, side in [(f"{i}-{end}", s, k) for i, s in moves for k, end in enumerate(("bad", "good"))]:
            if not name.startswith(starts):
                continue
            count = round(seconds * FPS)
            films[name] = [Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB") for data in page.evaluate("""([id, side, count]) =>
              Array.from({ length: count }, (_, k) => paint((c) => MOVES[id].draw[side](c, k / count)).toDataURL('image/png').split(',')[1])""", [name.rpartition("-")[0], side, count])]
        browser.close()
    server.shutdown()
    if not options.dry:
        OUT.mkdir(parents=True, exist_ok=True)
        for name, picture in pictures.items():
            picture.resize((880, 550), Image.LANCZOS).save(OUT / f"{name}.webp", quality=80, method=6)
        for name, frames in films.items():
            frames = [frame.resize((560, 350), Image.LANCZOS) for frame in frames]
            frames[0].save(OUT / f"{name}.webp", save_all=True, append_images=frames[1:], duration=1000 // FPS, loop=0, quality=62, method=4)
    for name, frames in films.items():  # on the sheet, six moments of each
        pictures |= {f"{name}-{k}": frames[len(frames) * k // 6] for k in range(6)}
    if options.sheet and pictures:
        w, h, n = options.width, options.width * 300 // 480, options.columns
        sheet = Image.new("RGB", (n * (w + 6), -(-len(pictures) // n) * (h + 6)), "#808080")
        for k, picture in enumerate(pictures.values()):
            sheet.paste(picture.resize((w, h), Image.LANCZOS), (k % n * (w + 6), k // n * (h + 6)))
        sheet.save(options.sheet)
    print(f"{len(pictures)} pictures")
    if failed:
        sys.exit("\n".join(failed))


if __name__ == "__main__":
    main()
