"""What the hidden checks of the browser sprints share: open a delivered browser game, take exact pictures of it, time its frames.

Every game has the same photo mode, documented in its README as the tool that makes the store pictures:
    await game.photo({ position, target, fov, t, hud })    draws one frame of the scene at time t and leaves it on the canvas
A check never reads the agent's code. It looks at pictures and at the public functions the project had from the start.
"""
import atexit
import base64
import contextlib
import functools
import http.server
import io
import sys
import threading
import time

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = ["--ignore-gpu-blocklist", "--enable-gpu", "--force-device-scale-factor=1"] + (["--use-angle=d3d11"] if sys.platform == "win32" else [])


class Files(http.server.SimpleHTTPRequestHandler):
    """The project's files, except where the server has another body for a path ending in that name."""

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        for ending, body in self.server.replaced.items():
            if path.endswith("/" + ending):
                body = body.encode() if isinstance(body, str) else body
                self.send_response(200)
                self.send_header("Content-Type", "application/json" if ending.endswith("json") else "image/png")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                return self.wfile.write(body)
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # what is served changes between two starts of a page
        super().end_headers()


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # with a queue of 5, Windows refuses some of the files a busy machine asks for at once


@functools.cache
def browser():
    """One browser for the whole run. Starting and closing one takes over ten seconds, a new page in it does not."""
    playwright = sync_playwright().start()
    running = playwright.chromium.launch(channel="msedge" if sys.platform == "win32" else None, args=ARGS)

    def close():
        running.close()
        playwright.stop()

    atexit.register(close)
    return running


@contextlib.contextmanager
def game(folder, width=960, height=540, replace=None, query=""):
    """The running game as a Game. replace = {path ending: bytes or text} served instead of the project's own file."""
    server = Server(("127.0.0.1", 0), functools.partial(Files, directory=str(folder)))
    server.replaced = {}
    threading.Thread(target=server.serve_forever, daemon=True).start()
    page = browser().new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error).splitlines()[0]))
    page.on("console", lambda message: message.type == "error" and errors.append(message.text.splitlines()[0]))
    try:
        running = Game(page, errors, f"http://127.0.0.1:{server.server_port}/index.html{query}", server.replaced)
        running.start(replace or {})
        yield running
    finally:
        page.close()
        server.shutdown()


class Game:
    second_tries = 2  # for the whole run

    def __init__(self, page, errors, address, replaced):
        self.page, self.errors, self.address, self.replaced = page, errors, address, replaced
        self.thrown = []
        page.on("pageerror", lambda error: self.thrown.append(str(error).splitlines()[0]))
        self.failed = []
        page.on("requestfailed", lambda request: self.failed.append(f"{request.url.split('/')[-1]}: {request.failure}"))

    def start(self, replace):
        """Start the game again, with other files in place of its own. Files replaced before stay replaced."""
        self.replaced.update(replace)
        before = len(self.errors)
        try:
            self._load()
        except RuntimeError:
            # A lost file, or a hang without an exception, may be the machine's doing, so the game gets to start once more.
            lost = any("ABORTED" not in one for one in self.failed)
            if (self.thrown and not lost) or not Game.second_tries:
                raise
            Game.second_tries -= 1
            del self.errors[before:]  # what the lost start printed says nothing about the game
            self._load()

    def _load(self):
        self.thrown.clear()
        self.failed.clear()
        self.page.goto(self.address)
        ready, started, broken = "!!(window.game && game.ready)", time.monotonic(), None
        while not self.page.evaluate(ready):
            # A game that threw while starting and is still not up a few seconds later is not going to be.
            broken = broken or (time.monotonic() if self.thrown else None)
            if (broken and time.monotonic() - broken > 5) or time.monotonic() - started > 60:
                why = self.thrown[:1] or self.failed[:3] + self.errors[-3:] or ["no error"]
                raise RuntimeError(f"the game does not start: {'; '.join(why)}")
            self.page.wait_for_timeout(10)

    def photo(self, **options):
        """One picture as an array of height x width x 3, values 0 to 1 as shown on the screen."""
        data = self.page.evaluate("""async (options) => { await game.photo(options); return game.canvas.toDataURL('image/png').split(',')[1]; }""", {"hud": False, **options})
        return np.asarray(Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB"), dtype=np.float32) / 255

    def frame_ms(self, frames=60, share=(0.25, 0.75), **options):
        """Milliseconds for one frame, from the middle half of many, or another share of them counted from the fastest.
        Reading a pixel back makes the GPU finish each one."""
        times = self.page.evaluate("""async ({ frames, options }) => {
          const gl = game.canvas.getContext('webgl2') || game.canvas.getContext('webgl'), pixel = new Uint8Array(4), times = [];
          for (let i = 0; i < frames + 20; i++) {
            const start = performance.now();
            await game.photo({ hud: false, ...options, t: (options.t || 0) + i / 60 });
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            if (i >= 20) times.push(performance.now() - start);
          }
          return times;
        }""", {"frames": frames, "options": options})
        times = np.sort(times)
        return float(times[int(len(times) * share[0]):int(len(times) * share[1])].mean())


def grade(error, good, bad):
    """1 at or below good, 0 at or above bad, and a straight line between them."""
    return float(np.clip((bad - error) / (bad - good), 0, 1))


def png(array):
    out = io.BytesIO()
    Image.fromarray((np.clip(array, 0, 1) * 255).round().astype(np.uint8)).save(out, "PNG")
    return out.getvalue()


def camera_axes(position, target, up=(0, 1, 0)):
    """Rows: right, up and back of a camera, as three.js builds them."""
    back = np.subtract(position, target).astype(float)
    back /= np.linalg.norm(back)
    right = np.cross(up, back)
    right /= np.linalg.norm(right)
    return np.stack([right, np.cross(back, right), back])
