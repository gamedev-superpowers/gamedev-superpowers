"""Look at demos: render frames of one or more demos to a PNG and stress-test them.

Runs tools/demo-test.html, which loads every demo script without the handbook data,
so a demo can be checked before its lesson exists. For each slug it runs the demo
with default values, a click and key press, and every parameter at its min and max,
and reports any exception. Then it saves a film strip at the requested times.

Usage: python tools/demo_shot.py SLUG[,SLUG...] OUT.png [--at 0.5,2,4] [--big]
Needs Playwright and Edge or Chromium (pip install playwright).
"""
import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser import DEMO_TEST, launch


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("slugs")
    parser.add_argument("out", type=Path)
    parser.add_argument("--at", default="0.5,2,4", help="seconds to capture, comma separated")
    parser.add_argument("--big", action="store_true", help="capture frames at full 640 px width")
    options = parser.parse_args()
    with sync_playwright() as playwright:
        browser = launch(playwright, "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist")
        page = browser.new_page(viewport={"width": 1400, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(f"{DEMO_TEST}#{options.slugs}@{options.at}")
        page.wait_for_function("window.DONE", timeout=120000)
        page.evaluate("document.fonts.ready")
        log = page.inner_text("#log")
        print(log)
        missing = [s for s in options.slugs.split(",") if s not in log.split()]
        if missing:
            print("NOT DEFINED:", ", ".join(missing))
        if errors:
            print("CONSOLE ERRORS:\n" + "\n".join(errors[:20]))
        options.out.parent.mkdir(parents=True, exist_ok=True)
        if options.big:
            page.add_style_tag(content="#g{grid-template-columns:repeat(2,640px)!important}canvas{width:640px!important}")
        page.locator("#g").screenshot(path=str(options.out))
        browser.close()
        print(f"saved {options.out}")
        if missing or "FAIL" in log or errors:
            sys.exit(1)


if __name__ == "__main__":
    main()
