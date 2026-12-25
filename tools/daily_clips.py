"""Film the clips of the Daily: four silent seconds of a demo behind each secret.

Usage: python tools/daily_clips.py [--only CLIP[,CLIP...]]
Reads "clips" in data/daily.json and writes web/public/daily/CLIP.mp4 and CLIP.jpg. A clip names its demo, the second
it starts at and the part of the 640 px wide picture to show, which is always 5:2:
  lane, lanes   which of the side by side versions, stacked from the top, and how many there are
  x, width      left edge and width. Width 0 is as wide as the lane allows
  y             distance from the top of the lane, or -1 for the middle, -2 for the bottom and -3 for the top
Look at the .jpg of every clip you film. Needs Playwright, ffmpeg and Edge or Chromium.
"""
import argparse
import base64
import json
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "tools/demo-test.html").as_uri()
OUT = ROOT / "web/public/daily"
STILL = 30
FILM = """async ({ demo, start, lane, lanes, x, width, y }) => {
  const def = Demo.defs[demo], height = def.h ?? 300, scale = 2;
  const params = Object.fromEntries(def.params.map(({ k, v }) => [k, v]));
  const mouse = { x: -1, y: -1, down: false, clicked: false, inside: false };
  const input = { keys: new Set(), pressed: new Set(), mouse, auto: true };
  Demo._mouse = mouse;
  const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
  canvas.width = 640 * scale; canvas.height = height * scale;
  const clip = document.createElement('canvas'), pen = clip.getContext('2d');
  clip.width = 600; clip.height = 240; pen.imageSmoothingQuality = 'high';
  const w = width || Math.min(640 - x, Math.floor((height / lanes - y - 2) * 2.5)), h = w / 2.5;
  const controls = height > 400 ? 70 : 34;
  const top = y >= 0 ? (lane * height) / lanes + y : { '-1': Math.max(0, (height - 256) / 2), '-2': height - h - controls, '-3': 0 }[y];
  const state = def.init(params), frames = [];
  const step = (count) => { for (let i = 0; i < count; i++) def.update(state, 1 / 60, params, input); };
  const draw = () => { context.setTransform(scale, 0, 0, scale, 0, 0); def.draw(context, state, params, 640, height, input); };
  step(1);
  await Demo.art.first(draw);
  step(start * 60);
  for (let frame = 0; frame < 60; frame++) {
    step(4);
    draw();
    pen.drawImage(canvas, x * scale, top * scale, w * scale, h * scale, 0, 0, clip.width, clip.height);
    frames.push(clip.toDataURL('image/jpeg', 0.92).split(',')[1]);
    if (frame % 15 === 14) await new Promise(requestAnimationFrame);
  }
  def.dispose?.(state);
  return frames;
}"""


def save(name, frames):
    encode = ["ffmpeg", "-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", "15", "-i", "-"]
    video = ["-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "29", "-movflags", "+faststart"]
    subprocess.run([*encode, *video, str(OUT / f"{name}.mp4")], input=b"".join(frames), check=True)
    subprocess.run([*encode[:-1], "-", "-vf", "scale=360:144", "-frames:v", "1", "-q:v", "4", str(OUT / f"{name}.jpg")], input=frames[STILL], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="clips, comma separated (default: every clip)")
    options = parser.parse_args()
    clips = json.loads((ROOT / "data/daily.json").read_text(encoding="utf-8"))["clips"]
    names = options.only.split(",") if options.only else list(clips)
    failed = [f"{name}: not in data/daily.json" for name in names if name not in clips]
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
        for name in filter(clips.get, names):
            try:
                save(name, [base64.b64decode(frame) for frame in page.evaluate(FILM, clips[name])])
                print(f"saved {name}", flush=True)
            except Exception as error:
                failed.append(f"{name}: {str(error).splitlines()[0]}")
        browser.close()
    if failed:
        print("FAILED\n" + "\n".join(failed))
        sys.exit(1)


if __name__ == "__main__":
    main()
