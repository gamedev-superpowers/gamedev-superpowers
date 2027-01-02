#!/usr/bin/env python3
"""The lessons and the measuring recipes as an MCP server, for agents and apps that cannot load skills.

Usage: an MCP client starts it and talks to it over stdin and stdout.
  python scripts/mcp_server.py

Standard library only. It reads the files of the two skills, writes nothing and uses no network.
It speaks revision 2026-07-28 of the protocol, where every request names its version, and the older
ones that open with `initialize`: https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
"""
import difflib
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True  # importing find.py would leave a __pycache__ in the plugin's folder
import find  # noqa: E402

SKILL = Path(__file__).resolve().parent.parent
RECIPES = SKILL.parent / "game-verify"
MODERN = "2026-07-28"
LEGACY = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
META = "io.modelcontextprotocol/"
SERVER = {"name": "gamedev-superpowers", "title": "GameDev Superpowers", "version": "{{version}}"}
INSTRUCTIONS = (
    "A request that changes how a game plays, feels, looks, sounds, performs or syncs usually has several causes. "
    "Read the project first, write down the outcome as something you can measure and list the causes, then call search_lessons. "
    "A lesson completes that list and does not replace it. Measure the result with measuring_recipes."
)
LONGEST = 40_000  # characters in one answer; above the longest page today, so that it only stops an accident
ENGINES = ["unity", "unreal", "godot", "web"]

TOOLS = [
    {
        "name": "search_lessons",
        "title": "Search game development lessons",
        "description": "Find lessons on game design, art, programming, graphics, audio, multiplayer or marketing by complaint or topic. "
                       "Use when something in a game feels, looks, sounds or runs wrong, or before building a feature.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "In English, such as \"the jump feels floaty\" or \"rollback netcode\""},
                "engine": {"type": "string", "enum": ENGINES, "description": "Adds the notes for it, where a lesson has them"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 10, "default": 5},
            },
            "required": ["query"],
            "additionalProperties": False,
        },
    },
    {
        "name": "read_lesson",
        "title": "Read one lesson",
        "description": "Read a lesson: its causes, what shipped games do, traps, target numbers, engine notes and sources. "
                       "Use before you build or fix what search_lessons found.",
        "inputSchema": {
            "type": "object",
            "properties": {"slug": {"type": "string", "description": "From search_lessons, such as \"coyote-time\""}},
            "required": ["slug"],
            "additionalProperties": False,
        },
    },
    {
        "name": "measuring_recipes",
        "title": "Recipes for measuring a game",
        "description": "How to prove a change in a running game: feel, frame time, screenshots, network, determinism, "
                       "and commands for Godot, Unity, Unreal, Roblox and the browser. Without a page it gives the overview.",
        "inputSchema": {
            "type": "object",
            "properties": {"page": {"type": "string", "description": "Such as \"feel\" or \"engines/godot\""}},
            "additionalProperties": False,
        },
    },
]
for tool in TOOLS:
    tool["annotations"] = {"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False}


class Refused(Exception):
    """An error of the protocol, as a code, a message and details."""


class Unusable(Exception):
    """Arguments that a tool cannot use. The model reads the message and tries again."""


def text_of(arguments, name, required=True):
    value = arguments.get(name)
    if value is None and not required:
        return ""
    if not isinstance(value, str) or not value.strip():
        raise Unusable(f"`{name}` has to be a text that is not empty.")
    return value.strip()


def near(word, names):
    """The names most like a wrong one."""
    close = difflib.get_close_matches(word, names, 5, 0.6)
    parts = set(re.split(r"[^a-z0-9]+", word)) - {""}
    return close or sorted((n for n in names if parts & set(re.split(r"[/-]", n))), key=lambda n: -len(parts & set(re.split(r"[/-]", n))))[:5]


def key_of(text):
    """A slug, also from "lessons/Coyote Time.md" or the address of a lesson."""
    text = re.sub(r"\.md$", "", text.strip().strip("/").lower())
    return re.sub(r"[\s_]+", "-", text)


class Library:
    """The files of the skills. Nothing is read before a tool needs it."""

    def __init__(self):
        self.entries = None
        self.indexes = {}

    def lessons(self):
        if self.entries is None:
            self.entries = json.loads(find.INDEX_PATH.read_text(encoding="utf-8"))
        return self.entries

    def search_lessons(self, arguments):
        query = text_of(arguments, "query")[:500]
        engine, limit = arguments.get("engine"), arguments.get("limit", 5)
        if engine is not None and engine not in ENGINES:
            raise Unusable(f"`engine` is one of {', '.join(ENGINES)}. Leave it out for any other.")
        if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= 10:
            raise Unusable("`limit` is a whole number from 1 to 10.")
        if engine not in self.indexes:
            self.indexes[engine] = find.Index(self.lessons(), engine)
        found = find.describe(self.indexes[engine].search(query, limit), engine)
        return f"{found}\n\nread_lesson opens a page: its slug is the name of the file without .md."

    def read_lesson(self, arguments):
        slug = key_of(text_of(arguments, "slug")).split("/")[-1]
        known = {entry["slug"]: entry for entry in self.lessons()}
        if slug not in known:
            others = near(slug, list(known))
            raise Unusable(f"There is no lesson “{slug}”. " + (f"Close: {', '.join(others)}." if others else "Find its slug with search_lessons."))
        return (SKILL / known[slug]["path"]).read_text(encoding="utf-8")

    def measuring_recipes(self, arguments):
        pages = {path.relative_to(RECIPES).with_suffix("").as_posix(): path for path in sorted(RECIPES.rglob("*.md"))}
        if not pages:
            raise Unusable("The game-verify skill is not installed next to the gamedev skill, so there are no recipes to read.")
        overview = pages.pop("SKILL")
        page = key_of(text_of(arguments, "page", required=False))
        names = f"Pages for measuring_recipes: {', '.join(pages)}."
        if not page:
            return re.sub(r"^---\n.*?\n---\n\s*", "", overview.read_text(encoding="utf-8"), flags=re.S) + f"\n{names}"
        page = page if page in pages else f"engines/{page}"
        if page not in pages:
            raise Unusable(f"There is no page “{page[len('engines/'):]}”. {names}")
        return f"{pages[page].read_text(encoding='utf-8')}\nThe scripts it names are in {RECIPES / 'scripts'}"


class Server:
    def __init__(self):
        self.library = Library()
        self.version = None  # what an older client agreed on with `initialize`

    def call(self, params):
        name, arguments = params.get("name"), params.get("arguments", {})
        if name not in [tool["name"] for tool in TOOLS]:
            raise Refused(-32602, f"Unknown tool: {name}")
        if not isinstance(arguments, dict):
            raise Refused(-32602, "`arguments` has to be an object")
        try:
            known = next(tool for tool in TOOLS if tool["name"] == name)["inputSchema"]["properties"]
            if set(arguments) - set(known):
                raise Unusable(f"{name} does not know {', '.join(sorted(set(arguments) - set(known)))}. It takes {', '.join(known)}.")
            text = getattr(self.library, name)(arguments)
        except Unusable as error:
            return {"content": [{"type": "text", "text": str(error)}], "isError": True}
        if len(text) > LONGEST:
            text = f"{text[:LONGEST]}\n\n[Cut here: the page has {len(text):,} characters.]"
        return {"content": [{"type": "text", "text": text}], "isError": False}

    def answer(self, method, params):
        meta = params.get("_meta")
        modern = isinstance(meta, dict) and f"{META}protocolVersion" in meta
        if method == "initialize" and not modern:
            asked = params.get("protocolVersion")
            self.version = asked if asked in LEGACY else LEGACY[0]
            return {"protocolVersion": self.version, "capabilities": {"tools": {}}, "serverInfo": SERVER, "instructions": INSTRUCTIONS}
        if method == "ping" and not modern:
            return {}
        if modern:
            if meta[f"{META}protocolVersion"] != MODERN:
                raise Refused(-32022, "Unsupported protocol version", {"supported": [MODERN], "requested": meta[f"{META}protocolVersion"]})
            if not isinstance(meta.get(f"{META}clientCapabilities"), dict):
                raise Refused(-32602, f"_meta needs {META}clientCapabilities")
        elif not self.version:
            raise Refused(-32602, f"Name the protocol version in _meta ({MODERN}), or send initialize first ({', '.join(LEGACY)})")

        kept = {}
        if method == "server/discover" and modern:
            result = {"supportedVersions": [MODERN], "capabilities": {"tools": {}}, "instructions": INSTRUCTIONS}
            kept = {"ttlMs": 3_600_000, "cacheScope": "public"}
        elif method == "tools/list":
            result = {"tools": TOOLS}
            kept = {"ttlMs": 3_600_000, "cacheScope": "public"}
        elif method == "tools/call":
            result = self.call(params)
        else:
            raise Refused(-32601, f"Method not found: {method}")
        return {**result, **kept, "resultType": "complete", "_meta": {f"{META}serverInfo": SERVER}} if modern else result

    def respond(self, message):
        """The answer to one message, or nothing for a notification."""
        if isinstance(message, list) and message and self.version == "2025-03-26":  # the only revision with batches
            return [answer for answer in map(self.respond, message) if answer] or None
        known = isinstance(message, dict) and message.get("jsonrpc") == "2.0"
        if known and "method" not in message and ("result" in message or "error" in message):
            return None
        number = message.get("id") if isinstance(message, dict) else None
        usable = isinstance(number, (str, int)) and not isinstance(number, bool)
        try:
            if not known or not isinstance(message.get("method"), str) or ("id" in message and not usable):
                raise Refused(-32600, "Not a JSON-RPC 2.0 request")
            if "id" not in message:
                return None
            params = message.get("params", {})
            if not isinstance(params, dict):
                raise Refused(-32602, "`params` has to be an object")
            return {"jsonrpc": "2.0", "id": number, "result": self.answer(message["method"], params)}
        except Refused as refused:
            code, text, *details = refused.args
        except Exception as error:
            print(f"gamedev-superpowers: {type(error).__name__}: {error}", file=sys.stderr, flush=True)
            code, text, details = -32603, f"Internal error: {type(error).__name__}", []
        return {"jsonrpc": "2.0", "id": number if usable else None, "error": {"code": code, "message": text, **({"data": details[0]} if details else {})}}


def main():
    # Bytes, because text on Windows has another encoding and another end of line.
    wire, sys.stdout = sys.stdout.buffer, sys.stderr
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    server = Server()
    for line in sys.stdin.buffer:
        if not line.strip():
            continue
        try:
            answer = server.respond(json.loads(line.decode("utf-8")))
        except (ValueError, RecursionError):
            answer = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}
        if answer:
            wire.write(json.dumps(answer, separators=(",", ":")).encode("ascii") + b"\n")
            wire.flush()


if __name__ == "__main__":
    try:
        main()
    except (BrokenPipeError, KeyboardInterrupt):
        sys.exit(0)
