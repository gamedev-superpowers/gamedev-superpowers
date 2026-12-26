"""Checks that a demo's canvas is named after its lesson, not its slug.

Run: python tools/test_demo_names.py

The runner must read the lesson name from the demo host (data-name), and the two lesson
pages must put it there. Nothing else sets window.DATA, so the old lookup always fell back
to the slug, which a screen reader then announced.

The runner check mounts the real runner.js in a headless Chromium and reads the canvas
label, so it catches an attribute on the wrong element or an empty value. It skips when no
Chromium is installed. The page check is source text only, because the pages need an Astro build.
"""
import glob
import html
import os
import pathlib
import re
import shutil
import subprocess
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEMOS = ROOT / "web/public/handbook/demos"

FIXTURE = """<!DOCTYPE html><html><body>
<div class="demo" id="h" data-name="Coyote time" data-slug="coyote-time"></div>
<output id="out">not run</output>
<script src="{core}"></script><script src="{world}"></script><script src="{runner}"></script>
<script>
try {{
  window.Demo.define('coyote-time', {{ h: 100, params: [], init() {{ return {{}}; }}, update() {{}}, draw(ctx) {{ ctx.fillRect(0, 0, 1, 1); }} }});
  window.Demo.mount(document.getElementById('h'), 'coyote-time');
  const canvas = document.querySelector('#h canvas');
  document.getElementById('out').textContent = canvas ? canvas.getAttribute('aria-label') : 'no canvas';
}} catch (err) {{
  document.getElementById('out').textContent = 'error: ' + err;
}}
</script>
</body></html>"""


def find_chromium():
    for name in ("chromium", "chromium-browser", "google-chrome", "chrome", "msedge"):
        found = shutil.which(name)
        if found:
            return found
    cached = sorted(glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome")))
    return cached[-1] if cached else None


class DemoNameTest(unittest.TestCase):
    def test_runner_names_canvas_at_runtime(self):
        chrome = find_chromium()
        if not chrome:
            self.skipTest("no Chromium found")
        # Chromium's profile socket path must fit in 108 bytes, so keep the scratch dir short.
        scratch = tempfile.mkdtemp(prefix="dn-", dir="/tmp" if os.path.isdir("/tmp") else None)
        try:
            page = pathlib.Path(scratch) / "page.html"
            page.write_text(FIXTURE.format(
                core=(DEMOS / "core.js").as_uri(),
                world=(DEMOS / "world.js").as_uri(),
                runner=(DEMOS / "runner.js").as_uri(),
            ), encoding="utf-8")
            env = dict(os.environ, TMPDIR=scratch)
            result = subprocess.run(
                [chrome, "--headless=new", "--no-sandbox", "--disable-gpu",
                 "--allow-file-access-from-files", f"--user-data-dir={scratch}/profile",
                 "--dump-dom", page.as_uri()],
                capture_output=True, text=True, timeout=120, env=env,
            )
        finally:
            shutil.rmtree(scratch, ignore_errors=True)
        match = re.search(r'<output id="out">(.*?)</output>', result.stdout, re.S)
        self.assertIsNotNone(match, "the fixture page did not run")
        label = html.unescape(match.group(1))
        self.assertEqual(label, "Coyote time demo", "canvas aria-label")

    def test_lesson_pages_pass_lesson_name(self):
        for page in ("web/src/pages/lessons/[slug].astro", "web/src/pages/handbook/[slug].astro"):
            text = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn("data-name={lesson.name}", text, page)


if __name__ == "__main__":
    unittest.main()
