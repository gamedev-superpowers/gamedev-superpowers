"""Start the browser for the scripts that draw demos or pages. Used by the other scripts here, and not run by itself.

On Windows it is Edge, or Chrome where Edge is gone. On Linux and Mac it is Playwright's own Chromium, or an installed
Chrome or Edge where that was never downloaded. It always asks for the graphics card, because drawing without one can
take most of the processor.
"""
import os
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEMO_TEST = (ROOT / "tools/demo-test.html").as_uri()  # every demo, without the site
CHANNELS = {
    "win32": {"msedge": "Microsoft/Edge/Application/msedge.exe", "chrome": "Google/Chrome/Application/chrome.exe"},
    "darwin": {"chrome": "/Applications/Google Chrome.app", "msedge": "/Applications/Microsoft Edge.app"},
    "linux": {"chrome": "/opt/google/chrome/chrome", "msedge": "/opt/microsoft/msedge/msedge"},
}


def channel(playwright):
    """The name Playwright has for an installed browser, or None for its own Chromium."""
    if sys.platform != "win32" and Path(playwright.chromium.executable_path).exists():
        return None
    folders = [os.environ.get(name, "") for name in ("ProgramFiles(x86)", "ProgramFiles", "LocalAppData")] if sys.platform == "win32" else [""]
    return next((name for name, path in CHANNELS.get(sys.platform, {}).items() if any(Path(folder, path).exists() for folder in folders)), None)


def launch(playwright, *more):
    """A browser, or with Playwright's async API something to await."""
    return playwright.chromium.launch(channel=channel(playwright), args=["--allow-file-access-from-files", "--enable-gpu", *more])


def open_demos(browser, **options):
    """A page that knows every demo and runs none yet."""
    page = browser.new_page(**options)
    page.goto(f"{DEMO_TEST}#none")
    page.wait_for_function("window.DONE", timeout=60000)
    page.evaluate("document.fonts.ready")
    return page


class Server(ThreadingHTTPServer):
    # Several tabs ask for many files at once, and the usual five places in the queue drop some of them.
    request_queue_size = 256

    def handle_error(self, *_):
        pass  # the browser drops files when it leaves a page


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def serve(folder):
    """The server and its address, for a built site."""
    server = Server(("127.0.0.1", 0), partial(Quiet, directory=str(folder)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_port}/"
