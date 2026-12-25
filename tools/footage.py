"""Cut the short silent loops a case study plays, from the game's own trailers on Steam.

    python tools/footage.py [--only SLUG]

A step in data/launches/<slug>.json or data/cases/<slug>.json names its moment as `"clip": [<trailer id>, <second it starts>]`,
with a length in seconds as a third number when the shot is short. Each one becomes web/public/footage/<slug>/<step>.mp4,
with its first frame as <step>.webp. Needs ffmpeg.
"""
import argparse
import json
import subprocess
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "public" / "footage"
SECONDS = 4.5


def trailers(app):
    address = f"https://store.steampowered.com/api/appdetails?appids={app}&l=english&cc=us"
    with urllib.request.urlopen(address, timeout=30) as answer:
        return {movie["id"]: movie["hls_h264"] for movie in json.load(answer)[str(app)]["data"]["movies"]}


def cut(source, start, seconds, width, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    run = ["ffmpeg", "-y", "-v", "fatal"]
    look = f"fps=24,scale={width}:-2"
    subprocess.run(
        [*run, "-ss", str(start), "-t", str(seconds), "-i", source, "-map", "0:v:0", "-an", "-vf", look, "-c:v", "libx264",
         "-preset", "slow", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target)],
        check=True, timeout=120,
    )
    subprocess.run([*run, "-i", str(target), "-frames:v", "1", "-quality", "70", str(target.with_suffix(".webp"))], check=True, timeout=30)
    return f"{target.relative_to(ROOT)}  {target.stat().st_size // 1024} KB"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only")
    only = parser.parse_args().only
    jobs = []
    # A campaign shows its footage across the page, a technique beside the text.
    widths = {path: 1280 for path in (ROOT / "data" / "launches").glob("*.json")}
    widths |= {path: 960 for path in (ROOT / "data" / "cases").glob("*.json")}
    for path, width in sorted(widths.items()):
        study = json.loads(path.read_text(encoding="utf-8"))
        clips = [(index, step["clip"]) for index, step in enumerate(study.get("steps") or study["story"], 1) if "clip" in step]
        if clips and only in (None, path.stem):
            movies = trailers(study["steam"])
            jobs += [(movies[movie], start, *(length or [SECONDS]), width, OUT / path.stem / f"{index}.mp4") for index, (movie, start, *length) in clips]
    with ThreadPoolExecutor(6) as pool:
        for line in pool.map(lambda job: cut(*job), jobs):
            print(line)


if __name__ == "__main__":
    main()
