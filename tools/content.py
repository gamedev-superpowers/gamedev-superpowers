"""Read the content of the repository. Used by build.py, check_lessons.py and translations.py, and not run by itself.

A build opens thousands of small files, and a virus scanner can hold each one for a moment. prefetch() opens many at the
same time, and every file is read from disk once, however many of the scripts ask for it.
"""
import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
DEMOS = ROOT / "web/public/handbook/demos"
LEVELS = ("intro", "core", "deep")
texts = {}


def read(path):
    if path not in texts:
        texts[path] = path.read_text(encoding="utf-8")
    return texts[path]


def prefetch(*patterns):
    """Read every file that matches, such as "data/chapters/*/*.json"."""
    paths = [path for pattern in patterns for path in ROOT.glob(pattern) if path not in texts]
    with ThreadPoolExecutor(32) as pool:
        list(pool.map(read, paths))


def unique_keys(pairs):
    record = dict(pairs)
    if len(record) != len(pairs):
        raise ValueError(f"these keys are there twice: {sorted(key for key, count in Counter(key for key, _ in pairs).items() if count > 1)}")
    return record


def load(path):
    try:
        return json.loads(read(path), object_pairs_hook=unique_keys)
    except ValueError as error:
        raise SystemExit(f"{path.relative_to(ROOT).as_posix()}: {error}") from None


def demos():
    """Where each demo is defined, by its slug: [(script, the source from there to the next demo)].
    web/src/lib/handbook.ts finds them in the same way."""
    found = {}
    for path in sorted(DEMOS.glob("*.js")):
        source = read(path)
        starts = [match for match in re.finditer(r"\('([a-z0-9-]+)'", source)
                  if re.search(r"\b(?:define|timeline|sceneView)$", source[max(0, match.start() - 12):match.start()])]
        for start, following in zip(starts, [*starts[1:], None]):
            found.setdefault(start[1], []).append((path.name, source[start.start():following.start() if following else None]))
    return found
