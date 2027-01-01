"""The tests of this repository. Each checks something a visitor or an agent would notice.

Usage:
  python tools/test.py           All of them, under two minutes
  python tools/test.py plugin    The search finds the right lesson, the picture scripts measure, and the hook stays quiet outside games
  python tools/test.py site      Every kind of page opens without a script error, and the search in the header finds the right one,
                                 in English and in other languages. Build web/ first
  python tools/test.py demos     Every demo runs, with and without its art loaded, at every setting

"plugin" needs pillow and numpy. "site" and "demos" need Playwright, and Edge on Windows or Playwright's Chromium elsewhere.
"""
import asyncio
import importlib.util
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TABS = 5

# What people type, and the lessons that would help them. One of these has to be among the first three answers.
QUESTIONS = {
    "the jump feels unfair at platform edges": {"coyote-time", "input-buffering"},
    "hits have no weight": {"hit-stop", "juice-and-feedback-layers", "physical-hit-reactions", "attack-phases-and-cancel-windows"},
    "bullets go through thin walls": {"tunneling"},
    "the game feels different on my friend's 144Hz laptop": {"fixed-timestep", "delta-time"},
    "short freezes every few seconds while fighting": {"garbage-collection-hitches", "object-pooling"},
    "white road lines flicker far away": {"z-fighting"},
    "pixel art looks blurry when the camera moves": {"pixel-scaling", "subpixel-animation"},
    "add water to the lake": {"water-shading", "ocean-waves"},
    "add a day night cycle": {"atmospheric-scattering"},
    "other players teleport and stutter": {"network-interpolation", "client-prediction"},
    "NPCs walk through each other": {"rvo-crowd-avoidance", "steering-behaviors"},
    "nobody finishes the tutorial": {"onboarding-tutorials", "teaching-through-level-design"},
    "the menu looks ugly": {"grids-and-alignment", "spacing-systems", "interface-color", "type-hierarchy"},
    "characters blend into the background": {"silhouette-readability", "value-grouping"},
    "old saves don't load after I patched the game": {"save-migrations"},
    "the sound of many explosions crackles": {"voice-limiting"},
    "the text is too small on the steam deck": {"readable-text", "store-review-and-compatibility"},
    "nobody watches my trailer to the end": {"game-trailers", "first-three-seconds"},
    "o pulo ta ruim na borda da plataforma": {"coyote-time", "jump-arcs-from-height-and-time"},
    "o jogo demora muito para carregar": {"async-asset-loading"},
    "a agua parece falsa": {"water-shading", "ocean-waves", "flow-maps"},
}
# Subjects without a lesson. The search has to say so.
WITHOUT = ["make a fishing minigame", "karaoke pitch detection"]

# What people type in the header of the site, and the group and result that have to come first.
SITE_SEARCHES = {
    "how to add water": ("Lessons", "Water shading"),
    "ray tracing in one weekend": ("Books, talks and papers", "Ray Tracing in One Weekend"),
    "robert nystrom": ("People", "Robert Nystrom"),
    "how to make an fps": ("Courses", "Make a shooter"),
}
# A search on the page of another language, and the address the first result leads to.
OTHER_SEARCHES = {
    "pt-br": ("como fazer easing", "/pt-br/lessons/easing/"),
    "zh": ("缓动", "/zh/lessons/easing/"),
    "ja": ("イージング", "/ja/lessons/easing/"),
}

# The picture scripts, on a gray frame with a white square and on the same frame without it.
PICTURES = {
    "look.py with.png": "vivid",
    "crop.py with.png 10 10 20 20": "wrote",
    "subject.py with.png without.png": "covers 6.2%",
    "textbox.py with.png 20 20 60 60": "contrast 5.0:1",
    "diff.py with.png without.png": "1600 of 25600 pixels changed",
    "flicker.py .": "pixels that ever changed: 1600",
    "overdraw.py with.png without.png": "mean 120.9",
    "banding.py with.png": "0 steps",
}


def search_answers():
    script = ROOT / "skills/gamedev/scripts/find.py"
    spec = importlib.util.spec_from_file_location("find", script)
    find = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(find)
    index = find.Index(json.loads(find.INDEX_PATH.read_text(encoding="utf-8")))
    for question, right in QUESTIONS.items():
        found = [entry["slug"] for _, _, entry in index.search(question, 3)]
        if not right & set(found):
            yield f"search: “{question}” gives {', '.join(found)}"
    for question in WITHOUT:
        if find.covered(index.search(question)):
            yield f"search: “{question}” has no lesson, and the search does not say so"
    # Once the way an agent runs it, with accents in the question and in the answer.
    done = subprocess.run([sys.executable, str(script), "a câmera treme"], capture_output=True, text=True, encoding="utf-8")
    if "lessons/" not in done.stdout:
        yield f"search: the command fails: {done.stderr.strip()[-200:]}"


def picture_answers():
    from PIL import Image
    with tempfile.TemporaryDirectory() as folder:
        frame = Image.new("RGB", (160, 160), (112, 112, 112))
        frame.save(Path(folder) / "without.png")
        frame.paste((255, 255, 255), (30, 30, 70, 70))
        frame.save(Path(folder) / "with.png")
        runs = {command: subprocess.Popen([sys.executable, ROOT / "skills/game-verify/scripts" / command.split()[0], *command.split()[1:], "--out", "out"],
                                          cwd=folder, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for command in PICTURES}
        for command, run in runs.items():
            said = run.communicate(timeout=60)[0]
            if run.returncode or PICTURES[command] not in said:
                yield f"pictures: {command} says {said.strip()[-200:]}"


def plugin():
    failures = [*search_answers(), *picture_answers()]
    git = Path(subprocess.run(["git", "--exec-path"], capture_output=True, text=True).stdout.strip())
    shell = next((str(folder / "bin/sh.exe") for folder in git.parents if (folder / "bin/sh.exe").exists()), "sh")
    for name, text, talks in (("project.godot", "", True), ("default.project.json", '{"tree": {"$className": "DataModel"}}', True),
                              ("game.rmmzproject", "", True), ("default.project.json", '{"name": "notes"}', False), ("notes.txt", "", False)):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / name).write_text(text)
            said = subprocess.run([shell, (ROOT / "hooks/game-project.sh").as_posix()], capture_output=True, text=True,
                                  env={**os.environ, "CLAUDE_PROJECT_DIR": folder}).stdout
        if bool(said.strip()) != talks:
            failures.append(f"hook: {'says nothing' if talks else 'speaks'} in a folder with {name} {text}".rstrip())
    return failures, f"{len(QUESTIONS) + len(WITHOUT)} questions, {len(PICTURES)} picture scripts and the hook"


async def browser(playwright):
    return await playwright.chromium.launch(channel="msedge" if sys.platform == "win32" else None,
                                            args=["--allow-file-access-from-files", "--enable-gpu", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])


async def side_by_side(items, work):
    """work(item) for every item, a few at a time. Returns the failures."""
    waiting, failures = list(items), []

    async def lane():
        while waiting:
            item = waiting.pop(0)
            try:
                failures.extend(await work(item) or [])
            except Exception as error:
                failures.append(f"{item}: {str(error).splitlines()[0]}")
    await asyncio.gather(*(lane() for _ in range(TABS)))
    return failures


async def demos(chrome):
    address = (ROOT / "tools/demo-test.html").as_uri()
    page = await chrome.new_page()
    await page.goto(f"{address}#none")
    slugs = await page.evaluate("Object.keys(Demo.defs)")
    await page.close()

    async def work(part):
        tab = await chrome.new_page()
        # The page runs its demos while it loads, so only the wait for DONE gets to time out.
        await tab.goto(f"{address}#{','.join(slugs[part::TABS])}", wait_until="commit")
        await tab.wait_for_function("window.DONE", timeout=240000)
        log = await tab.inner_text("#log")
        await tab.close()
        return [line for line in log.splitlines() if "FAIL" in line]
    return await side_by_side(range(TABS), work), f"{len(slugs)} demos"


class Server(ThreadingHTTPServer):
    # Several tabs ask for many files at once, and the usual five places in the queue drop some of them.
    request_queue_size = 256


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def one_of_each(dist):
    """The address of one built page for every page file of the site."""
    files = ROOT / "web/src/pages"
    for file in sorted(files.rglob("*.astro")):
        path = file.relative_to(files).with_suffix("").as_posix().replace("[lang]", "pt-br")
        folder = re.sub(r"\[[^]]+\]", "*", path).removesuffix("index").strip("/")
        page = next(dist.glob(f"{folder}/index.html".lstrip("/")), None)
        if page:
            yield page.parent.relative_to(dist).as_posix() + "/"


async def site(chrome):
    dist = ROOT / "web/dist"
    if not (dist / "search.json").exists():
        return ["web/dist is missing: run npm run build in web/ first"], "pages"
    server = Server(("127.0.0.1", 0), partial(QuietHandler, directory=str(dist)))
    server.handle_error = lambda *_: None  # the browser drops files when it leaves a page
    threading.Thread(target=server.serve_forever, daemon=True).start()
    home = f"http://127.0.0.1:{server.server_port}/"
    addresses = list(one_of_each(dist))

    async def work(address):
        tab, errors = await chrome.new_page(), []
        tab.on("pageerror", lambda error: errors.append(f"/{address} has a script error: {error}"))
        await tab.goto(home + address)
        await tab.wait_for_timeout(300)
        await tab.close()
        return errors

    failures = await side_by_side(addresses, work)
    page = await chrome.new_page()
    await page.goto(f"{home}library/")
    await page.keyboard.press("Control+k")
    await page.wait_for_selector("#search-results a")
    async with page.expect_response("**/search-sources.json"):
        await page.fill(".site-search input", "a book")

    async def search(text):
        """The results of a search, as [group, name] pairs from the top."""
        await page.evaluate("document.querySelector('#search-results').replaceChildren()")
        await page.fill(".site-search input", text)
        await page.wait_for_function("document.querySelector('#search-results a') || !document.querySelector('[data-none]').hidden", timeout=10000)
        return await page.evaluate("[...document.querySelectorAll('#search-results a')].map((a) => [a.parentElement.ariaLabel, a.firstChild.textContent])")

    for text, (group, name) in SITE_SEARCHES.items():
        first = (await search(text) or [["nothing", ""]])[0]
        if first[0] != group or not first[1].startswith(name):
            failures.append(f"site search: “{text}” starts with {first[0]}: {first[1]}")
    for language, (text, address) in OTHER_SEARCHES.items():
        await page.goto(f"{home}{language}/")
        await page.keyboard.press("Control+k")
        await page.wait_for_selector("#search-results a")
        await search(text)
        first = await page.evaluate("document.querySelector('#search-results a').pathname")
        if first != address:
            failures.append(f"site search: “{text}” leads to {first}")
    await page.close()
    server.shutdown()
    return failures, f"{len(addresses)} kinds of pages, {len(SITE_SEARCHES) + len(OTHER_SEARCHES)} searches in the header"


async def in_browser(wanted):
    from playwright.async_api import async_playwright
    async with async_playwright() as playwright:
        chrome = await browser(playwright)
        results = [(name, await run(chrome)) for name, run in (("site", site), ("demos", demos)) if name in wanted]
        await chrome.close()
    return results


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    wanted = sys.argv[1:] or ["plugin", "site", "demos"]
    if set(wanted) - {"plugin", "site", "demos"}:
        sys.exit(__doc__)
    results = [("plugin", plugin())] if "plugin" in wanted else []
    if {"site", "demos"} & set(wanted):
        results.extend(asyncio.run(in_browser(wanted)))
    for name, (failures, what) in results:
        print(f"{'FAIL' if failures else 'ok  '} {name}: {what}")
        for failure in failures:
            print(f"     {failure}")
    sys.exit(any(failures for _, (failures, _) in results))


if __name__ == "__main__":
    main()
