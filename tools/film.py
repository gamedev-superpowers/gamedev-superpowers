"""Render the films of the site: the loop at the top of README.md, and the showcase with sound.

Usage:
  python tools/film.py readme                     Write media/readme.avif and its first frame, media/readme.webp
  python tools/film.py showcase                   Write media/film/out/showcase.mp4
  python tools/film.py showcase --stills 0,4.5,8  Save full-size frames at those seconds, to look at while editing
  python tools/film.py showcase --sheet 2         Save contact sheets with that many frames per second

Both run the demos in web/public/handbook/demos live. The scenes are in media/film/film.js, the music and sounds in
media/film/sound.py. Working files go to media/film/out, which git ignores. A film is drawn by a few browsers at once.
Needs Playwright, Pillow, NumPy, FFmpeg with libsvtav1 and libx264, and Edge or Chromium with a GPU.
"""
import argparse
import base64
import io
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

from browser import ROOT, launch

FILM = ROOT / "media/film"
OUT = FILM / "out"
SHARPNESS = 3  # texels per demo pixel, so close-ups stay crisp


def open_film(playwright, kind):
    browser = launch(playwright, "--ignore-gpu-blocklist", *(["--use-angle=d3d11"] if sys.platform == "win32" else []))
    page = browser.new_page()
    page.on("pageerror", lambda error: print("page error:", error, file=sys.stderr))
    page.goto((FILM / "index.html").as_uri())
    for script in re.findall(r'<script src="\.\./([^"]+)"', (ROOT / "tools/demo-test.html").read_text(encoding="utf-8")):
        page.add_script_tag(url=(ROOT / script).as_uri())
        if script.endswith("/core.js"):
            page.add_script_tag(url=(FILM / "takes.js").as_uri())
        elif script.endswith("/ragdoll.js"):
            page.evaluate("Demo.Ragdoll = Demo.Robot")  # the flying robot. robot.js comes later and takes the name
    page.add_script_tag(url=(FILM / "film.js").as_uri())
    page.evaluate("""async ({ kind, mark, sharpness }) => {
      Demo.art.sharpen(sharpness);
      await Demo.art.everything();
      await Promise.all(['500 20px "Host Grotesk Variable"', '600 20px "Source Serif 4 Variable"', 'italic 400 20px "Source Serif 4 Variable"', '500 20px "JetBrains Mono Variable"', '20px "Departure Mono"'].map((font) => document.fonts.load(font)));
      const image = new Image(); image.src = mark; await image.decode();
      window.film = new Film({ kind, mark: image });
    }""", {"kind": kind, "mark": (ROOT / "design/logo/mark.svg").as_uri(), "sharpness": SHARPNESS})
    return browser, page


def frame(page, index, format="png"):
    return base64.b64decode(page.evaluate("([index, format]) => film.render(index).toDataURL('image/' + format, 0.96)", [index, format]).split(",")[1])


def draw_part(kind, first, last, target):
    """Frames first to last as one lossless piece of the film."""
    with sync_playwright() as playwright:
        browser, page = open_film(playwright, kind)
        fps = page.evaluate("film.fps")
        ffmpeg = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(fps), "-c:v", "png", "-i", "-",
                                   "-c:v", "libx264rgb", "-qp", "0", "-preset", "ultrafast", str(target)], stdin=subprocess.PIPE)
        for index in range(first, last):
            ffmpeg.stdin.write(frame(page, index))
        ffmpeg.stdin.close()
        ffmpeg.wait()
        browser.close()


def draw(kind, workers, only=None):
    with sync_playwright() as playwright:
        browser, page = open_film(playwright, kind)
        facts = page.evaluate("({ fps: film.fps, frames: film.frames, duration: film.duration, events: film.events, parts: film.parts.map(({ start, end, name }) => ({ start, end, name })) })")
        browser.close()
    # Cut only where a scene starts, because every scene plays its demos from the beginning. The wall needs the scene before it.
    starts = [round(part["start"] * facts["fps"]) for part in facts["parts"] if part["name"] != "wall"]
    goal, cuts = facts["frames"] / workers, [0]
    for start in starts:
        if start - cuts[-1] >= goal * 0.8 and facts["frames"] - start > goal * 0.4:
            cuts.append(start)
    cuts.append(facts["frames"])
    pieces = [OUT / f"{kind}-{index}.mkv" for index in range(len(cuts) - 1)]
    with ThreadPoolExecutor(len(pieces)) as pool:
        list(pool.map(lambda job: draw_part(kind, *job), [job for index, job in enumerate(zip(cuts, cuts[1:], pieces)) if only is None or index in only]))
    listing = OUT / f"{kind}.txt"
    listing.write_text("".join(f"file '{piece.as_posix()}'\n" for piece in pieces), encoding="utf-8")
    (OUT / f"{kind}.json").write_text(json.dumps(facts), encoding="utf-8")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(listing), "-c", "copy", str(OUT / f"{kind}.mkv")], check=True)


def encode(kind):
    master = str(OUT / f"{kind}.mkv")

    def run(*args):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", master, *args], check=True)
    if kind == "readme":
        # The first frame alone is for browsers without AVIF and for people who ask for less motion.
        run("-frames:v", "1", "-c:v", "libwebp", "-quality", "90", str(ROOT / "media/readme.webp"))
        run("-c:v", "libsvtav1", "-crf", "38", "-preset", "4", "-pix_fmt", "yuv420p10le", "-svtav1-params", "tune=0", "-loop", "0", str(ROOT / "media/readme.avif"))
        made = [ROOT / "media/readme.webp", ROOT / "media/readme.avif"]
    else:
        subprocess.run([sys.executable, str(FILM / "sound.py"), str(OUT / "showcase.json"), str(OUT / "showcase.wav")], check=True)
        made = [OUT / "showcase.mp4"]
        run("-i", str(OUT / "showcase.wav"), "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k",
            "-movflags", "+faststart", "-shortest", str(made[0]))
    for path in made:
        print(f"{path}: {path.stat().st_size / 1e6:.1f} MB")


def look(kind, stills, sheet):
    with sync_playwright() as playwright:
        browser, page = open_film(playwright, kind)
        fps, length = page.evaluate("[film.fps, film.duration]")
        print(f"{length:.2f} s:", page.evaluate("film.parts.map((part) => `${part.name} ${part.start.toFixed(2)}`).join(', ')"))
        seconds = stills or [k / sheet for k in range(int(length * sheet))]
        pictures = [Image.open(io.BytesIO(frame(page, round(second * fps), "jpeg"))) for second in seconds]
        browser.close()
    if stills:
        for second, picture in zip(seconds, pictures):
            picture.save(OUT / f"{kind}-{second:05.2f}.png")
        return
    wide, tall = 480, round(480 * pictures[0].height / pictures[0].width)
    page_of = 24
    for start in range(0, len(pictures), page_of):
        some = pictures[start:start + page_of]
        result = Image.new("RGB", (4 * wide, (len(some) + 3) // 4 * tall))
        for k, picture in enumerate(some):
            result.paste(picture.resize((wide - 4, tall - 4), Image.LANCZOS), (k % 4 * wide, k // 4 * tall))
        result.save(OUT / f"{kind}-sheet-{start // page_of}.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("film", choices=["readme", "showcase"])
    parser.add_argument("--stills", type=lambda value: [float(second) for second in value.split(",")])
    parser.add_argument("--sheet", type=float, metavar="PER_SECOND")
    parser.add_argument("--encode", action="store_true", help="encode the last render again without drawing it")
    parser.add_argument("--workers", type=int, default=3, help="browsers at once")
    parser.add_argument("--pieces", type=lambda value: [int(index) for index in value.split(",")], help="draw only these pieces again (0, 1, ...) and keep the others")
    options = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    if options.stills or options.sheet:
        return look(options.film, options.stills, options.sheet)
    if not options.encode:
        draw(options.film, options.workers, options.pieces)
    encode(options.film)


if __name__ == "__main__":
    main()
