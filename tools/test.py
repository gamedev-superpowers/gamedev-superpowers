"""The tests of this repository. Each checks something a visitor or an agent would notice.

Usage:
  python tools/test.py           All of them, under two minutes
  python tools/test.py plugin    The search finds the right lesson, the picture scripts measure, and the hook stays quiet outside games
  python tools/test.py site      The search in the header finds the right page, in every language. Build web/ first
  python tools/test.py demos     Every demo runs, with and without its art loaded, at every setting

"plugin" needs pillow and numpy. "site" and "demos" need Playwright, and Edge on Windows or Playwright's Chromium elsewhere.
"""
import asyncio
import importlib.util
import json
import os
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
    "one touch drains all my health instantly": {"invincibility-frames"},
    "enemies hit players before they can react": {"telegraphing"},
    "the game feels different on my friend's 144Hz laptop": {"fixed-timestep", "delta-time"},
    "short freezes every few seconds while fighting": {"garbage-collection-hitches", "object-pooling"},
    "white road lines flicker far away": {"z-fighting"},
    "pixel art looks blurry when the camera moves": {"pixel-scaling", "subpixel-animation"},
    "other players teleport and stutter": {"network-interpolation", "client-prediction"},
    "my character's feet slide when it walks": {"root-motion", "animation-blending-ik", "chain-ik", "procedural-animation"},
    "the ragdoll drops straight down when the enemy dies": {"ragdolls"},
    "add water to the lake": {"water-shading", "ocean-waves"},
    "o pulo ta ruim na borda da plataforma": {"coyote-time", "jump-arcs-from-height-and-time"},
    "nobody finishes the tutorial": {"onboarding-tutorials", "teaching-through-level-design"},
    "add a day night cycle": {"atmospheric-scattering"},
    "NPCs walk through each other": {"rvo-crowd-avoidance", "steering-behaviors"},
    "loading screen takes too long": {"async-asset-loading"},
    "the sword swing feels weak": {"hit-stop", "attack-phases-and-cancel-windows", "juice-and-feedback-layers", "physical-hit-reactions"},
    "a câmera treme quando o personagem anda": {"camera-system", "camera-mistakes", "physics-interpolation", "camera-deadzone", "fixed-timestep", "camera-look-ahead"},
    "o jogo trava quando muitos inimigos aparecem": {"object-pooling", "garbage-collection-hitches"},
    "enemy hard to see": {"silhouette-readability", "value-grouping"},
    "the menu looks ugly": {"grids-and-alignment", "spacing-systems", "interface-color", "type-hierarchy"},
    "lighting looks boring": {"light-direction", "key-to-fill-ratio", "lighting-for-readability-and-mood"},
    "characters blend into the background": {"silhouette-readability", "value-grouping"},
    "make the level prettier": {"composition-and-focal-point", "guiding-with-shape-and-light", "lighting-for-readability-and-mood", "modular-kits", "art-direction", "visual-hierarchy"},
    "players don't notice the door they should go through": {"guiding-with-shape-and-light", "leading-lines", "color-value-hierarchy", "composition-and-focal-point", "visual-hierarchy", "level-flow", "teaching-through-level-design", "affordances-signifiers-and-mental-models"},
    "the car flips over in corners": {"car-weight-transfer", "car-suspension", "tire-grip"},
    "my game takes forever to open the next level": {"async-asset-loading", "chunk-streaming"},
    "everything looks like plastic": {"pbr-maps", "surface-finish", "microfacet-brdf", "reading-materials", "weathering-masks"},
    "trees pop in as I walk": {"level-of-detail", "vegetation-impostors", "procedural-scattering", "chunk-streaming"},
    "the boss is impossible to beat": {"flow-and-difficulty", "dynamic-difficulty-adjustment", "telegraphing", "encounter-design"},
    "my npcs just stand there": {"sense-think-act", "state-machine", "behavior-trees", "utility-ai", "perception-and-stealth"},
    "old saves don't load after I patched the game": {"save-migrations"},
    "shadows have jagged edges": {"shadow-resolution", "soft-shadows", "shadow-maps"},
    "the sound of many explosions crackles": {"voice-limiting"},
    "I want random dungeons that are never broken": {"dungeon-generation", "room-templates", "constraint-level-gen", "wave-function-collapse", "mission-space-grammars"},
    "the text is too small on the steam deck": {"readable-text", "store-review-and-compatibility"},
    "players can't rebind the keys": {"remappable-controls", "input-actions"},
    "my cloth goes through the character's legs": {"cloth-simulation", "position-based-dynamics"},
    "the tower of boxes keeps shaking and falls": {"stacking-stability", "constraint-solvers"},
    "how do I make fog that light shines through": {"volumetric-fog"},
    "weapon upgrades make the game too easy": {"progression-curves", "damage-formulas", "feedback-loops", "flow-and-difficulty", "balancing-with-simulation", "stat-modifiers"},
    "nobody watches my trailer to the end": {"game-trailers", "first-three-seconds"},
    "fps drops when I look at the whole city": {"draw-calls", "occlusion-culling", "level-of-detail", "frustum-culling", "gpu-driven-rendering", "cpu-vs-gpu-bound"},
    "the phone gets hot and slow": {"tile-based-gpus", "memory-bandwidth", "overdraw", "render-scale", "frame-pacing"},
    "my player sticks to walls when sliding along them": {"kinematic-controller", "friction-restitution"},
    "conversations with choices": {"branching-structures", "dialogue-scripting", "storylets"},
    "inimigos atravessam a parede": {"tunneling", "kinematic-controller", "navmesh-generation", "pathfinding", "steering-behaviors"},
    "a agua parece falsa": {"water-shading", "ocean-waves", "flow-maps"},
    "os tiros nao tem impacto": {"juice-and-feedback-layers", "hit-stop", "physical-hit-reactions", "screen-shake", "attack-phases-and-cancel-windows"},
    "o jogo demora muito para carregar": {"async-asset-loading"},
    "inventory with drag and drop": {"inventories"},
    "my colors clash": {"color-schemes", "color-proportion", "color-harmony-and-saturation-budgets", "palette-building"},
    "the hero's face looks dead": {"facial-animation", "facial-expression", "eye-shading"},
    "two players see different things on screen": {"deterministic-lockstep", "simulation-determinism", "authority-models", "network-interpolation", "client-prediction", "rpc-replication", "state-sync-priority"},
    "guards see me through walls": {"perception-and-stealth", "raycasting"},
}

# What people type in the header of the site, and the group and result that have to come first.
# A result starts with the text here. None is any result.
SITE_SEARCHES = {
    "water": ("Lessons", "Water shading"),
    "how to add water": ("Lessons", "Water shading"),
    "ray tracing in one weekend": ("Books, talks and papers", "Ray Tracing in One Weekend"),
    "robert nystrom": ("People", "Robert Nystrom"),
    "gdc": ("Books, talks and papers", None),
    "latency": ("Lessons", None),
    "how": ("Go to", "How games found players"),
}
# A search, and a lesson that has to be among the results without being the first.
SITE_LESSONS = {"floaty jump": "Jump arcs from height and time", "ray tracing in one weekend": "Real-time ray tracing"}
# A search on the page of another language, and the address the first result leads to.
OTHER_SEARCHES = {"zh": ("缓动", "/zh/lessons/easing/"), "pt-br": ("como fazer easing", "/pt-br/lessons/easing/"), "ja": ("イージング", "/ja/lessons/easing/")}


# Subjects without a lesson. The search has to say so.
WITHOUT = ["make a fishing minigame", "karaoke pitch detection", "farm crops that grow every day"]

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
    for name, talks in (("project.godot", True), ("notes.txt", False)):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / name).touch()
            said = subprocess.run([shell, (ROOT / "hooks/game-project.sh").as_posix()], capture_output=True, text=True,
                                  env={**os.environ, "CLAUDE_PROJECT_DIR": folder}).stdout
        if bool(said.strip()) != talks:
            failures.append(f"hook: {'says nothing' if talks else 'speaks'} in a folder with {name}")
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


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


async def site(chrome):
    dist = ROOT / "web/dist"
    if not (dist / "search.json").exists():
        return ["web/dist is missing: run npm run build in web/ first"], "the search in the header"
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(dist)))
    server.handle_error = lambda *_: None  # the browser drops files when it leaves a page
    threading.Thread(target=server.serve_forever, daemon=True).start()
    page = await chrome.new_page()
    await page.goto(f"http://127.0.0.1:{server.server_port}/library/")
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

    failures = []
    for text, (group, name) in SITE_SEARCHES.items():
        first = (await search(text) or [["nothing", ""]])[0]
        if first[0] != group or not first[1].startswith(name or ""):
            failures.append(f"site search: “{text}” starts with {first[0]}: {first[1]}")
    for text, lesson in SITE_LESSONS.items():
        if ["Lessons", lesson] not in await search(text):
            failures.append(f"site search: “{text}” does not show the lesson “{lesson}”")
    for language, (text, address) in OTHER_SEARCHES.items():
        await page.goto(f"http://127.0.0.1:{server.server_port}/{language}/")
        await page.keyboard.press("Control+k")
        await page.wait_for_selector("#search-results a")
        await search(text)
        first = await page.evaluate("document.querySelector('#search-results a').pathname")
        if first != address:
            failures.append(f"site search: “{text}” leads to {first}")
    await page.close()
    server.shutdown()
    return failures, f"{len(SITE_SEARCHES) + len(SITE_LESSONS) + len(OTHER_SEARCHES)} searches in the header"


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
