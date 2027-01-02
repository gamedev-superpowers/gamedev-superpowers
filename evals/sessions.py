"""Open clean Claude Code sessions with or without the plugin, run a project's scripts and probe, and read what a session did. Used by run_sprint.py."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = "Bash,Read,Edit,Write,Glob,Grep,Skill,WebSearch,WebFetch"
# Test agents share the machine with the person's own work. Both arms get the same note and the same blocks.
SHARED = (
    "This computer is shared. Other people and agents have programs open on it, including game editors with unsaved work. "
    "Stop only processes you started yourself, by their exact id, and stop every server or browser you start before you finish. "
    "taskkill is blocked: from Git Bash, /usr/bin/kill -f -W ID stops one Windows process, and ps -W lists the ids. "
    "Do not open or change anything outside the project folder and your own temporary files. "
    "Other agents write to /tmp, so put temporary files in the folder that $TEMP names. Avoid heavy CPU or GPU load."
)
# Installed engines are found once and named to every arm.
LAB = os.environ.get("GDSP_LAB", "F:/engine-lab")
ENGINES = {
    "Godot": os.environ.get("GDSP_GODOT", f"{LAB}/godot/Godot_v4.8-stable_win64_console.exe"),
    "Unity": os.environ.get("GDSP_UNITY", "C:/Program Files/Unity/Hub/Editor/6000.7.0f1/Editor/Unity.exe"),
    "Unreal": os.environ.get("GDSP_UNREAL", "C:/Program Files/Epic Games/UE_5.9/Engine/Binaries/Win64/UnrealEditor-Cmd.exe"),
}
BLOCKED = [f"Bash({word}:*)" for word in (
    "taskkill", "pkill", "killall", "tskill", "wmic", "powershell", "powershell.exe", "pwsh", "cmd", "cmd.exe", "shutdown", "reg", "sc", "net")]
LOW_PRIORITY = {"creationflags": subprocess.BELOW_NORMAL_PRIORITY_CLASS} if os.name == "nt" else {}
IGNORE = shutil.ignore_patterns("node_modules", ".git", "results", "__pycache__", ".godot", "Library", "Intermediate", "DerivedDataCache")
# The Windows temp folder is inside the home folder, and often a short path (NAME~1) under which Claude Code blocks edits.
WORKDIR = Path(os.environ.get("PUBLIC") or tempfile.gettempdir()).resolve() / "w"
QUIET_SECONDS = 180  # how long a session may stay open after its answer without writing anything
LOCK = threading.Lock()
SCRIPT_TIMEOUT = 60
PROBE_TIMEOUT = 120


class Problem(Exception):
    """Something the person running the script has to fix."""


def find_bash():
    """Git Bash on Windows. `bash` on PATH there can be WSL, which sees another file system."""
    if os.name != "nt":
        found = shutil.which("bash")
        if found:
            return found
        raise Problem("bash is not on PATH")
    candidates = []
    git = shutil.which("git")
    if git:
        candidates += [parent / "bin" / "bash.exe" for parent in Path(git).resolve().parents]
    for base in ("ProgramFiles", "ProgramFiles(x86)", "LocalAppData"):
        if os.environ.get(base):
            candidates += [Path(os.environ[base]) / "Git/bin/bash.exe", Path(os.environ[base]) / "Programs/Git/bin/bash.exe"]
    found = shutil.which("bash")
    if found and "system32" not in found.lower() and "windowsapps" not in found.lower():
        candidates.append(Path(found))
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    raise Problem("Git Bash was not found. Install Git for Windows.")


def find_node():
    found = shutil.which("node")
    if not found:
        raise Problem("node is not on PATH")
    return found


def run_script(script, workspace):
    done = subprocess.run(
        [find_bash(), Path(script).resolve().as_posix()],
        cwd=workspace, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=SCRIPT_TIMEOUT,
    )
    if done.returncode != 0:
        raise Problem(f"{Path(script).name} failed with exit code {done.returncode}: {done.stderr.strip()[-800:]}")


def run_probe(probe, workspace):
    """The probe's JSON report. A probe that hangs or prints no report counts as an error."""
    name = Path(probe).name
    try:
        done = subprocess.run(
            [sys.executable if Path(probe).suffix == ".py" else find_node(), str(Path(probe).resolve()), str(Path(workspace).resolve())],
            cwd=tempfile.gettempdir(), stdin=subprocess.DEVNULL, capture_output=True,
            text=True, encoding="utf-8", errors="replace", timeout=PROBE_TIMEOUT,
        )
    except subprocess.TimeoutExpired:
        return {"probe": name, "passed": False, "error": f"no result after {PROBE_TIMEOUT} s", "failed": [], "checks": []}
    # The project under test may print too, so take the report from its first line on.
    start = [m.start() for m in re.finditer(r'^\{\s*"probe"', done.stdout, re.M)]
    try:
        report = json.loads(done.stdout[start[-1]:])
    except (IndexError, ValueError):
        tail = (done.stderr or done.stdout).strip()[-800:]
        return {"probe": name, "passed": False, "error": f"no report, exit code {done.returncode}: {tail}", "failed": [], "checks": []}
    if report["passed"] != (done.returncode == 0):
        report["passed"] = False
        report["error"] = f"report and exit code {done.returncode} disagree"
    return report


def frontmatter(path):
    text = Path(path).read_text(encoding="utf-8")
    match = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if not match:
        return {}, text.strip()
    fields = dict(re.findall(r"^(\w+):\s*(.+)$", match.group(1), re.M))
    return fields, match.group(2).strip()


def stop_tree(process):
    if os.name == "nt":
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
    else:
        os.killpg(process.pid, 9)
    process.wait()


def shared_note():
    found = "; ".join(f"{engine}: {path}" for engine, path in ENGINES.items() if Path(path).exists())
    return (SHARED.replace(" Avoid heavy CPU or GPU load.", "")
            + f" Installed engines: {found}. You may run the engine on this project, one instance at a time, with a real GPU.")


def close_leftovers(folder):
    """Stop engines a finished session left open. Only a command line that holds this run's random folder name matches."""
    if os.name != "nt":
        return
    script = (f"Get-CimInstance Win32_Process | Where-Object {{ $_.ProcessId -ne $PID -and $_.CommandLine -like '*{folder}*' }} | "
              "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }")
    subprocess.run(["powershell", "-NoProfile", "-Command", script], capture_output=True, timeout=60)


def free_ram_gb():
    if os.name != "nt":
        return 99
    import ctypes

    class Status(ctypes.Structure):
        _fields_ = [("length", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [
            (name, ctypes.c_ulonglong) for name in ("total", "free", "page", "page_free", "virtual", "virtual_free", "extended")]

    status = Status(length=ctypes.sizeof(Status))
    ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status))
    return status.free / 2**30


def message_content(event):
    """The content blocks of an event. Some events, like system permission_denied, carry message as a plain string."""
    message = event.get("message") if isinstance(event, dict) else None
    content = message.get("content") if isinstance(message, dict) else None
    return [block for block in content if isinstance(block, dict)] if isinstance(content, list) else []


def take_snapshot(out):
    """A copy of evals/, so edits during a long run change nothing."""
    snapshot = out / "snapshot"
    if not snapshot.exists():
        snapshot.mkdir(parents=True)
        shutil.copytree(ROOT / "evals", snapshot / "evals", ignore=IGNORE)
    return snapshot


def web_rules(fields):
    """The sites a card forbids, and patterns that show a session looked up the original game or its fixes."""
    deny = [site.strip().lower() for site in fields.get("web_deny", "").split(",") if site.strip()]
    named = fields.get("web_flag", "").strip()
    if not named:
        return deny, None
    return deny, (re.compile(named, re.I), re.compile("|".join([named] + [re.escape(site) for site in deny]), re.I))


def answered(log):
    """True when the last thing a session wrote is its result."""
    lines = Path(log).read_bytes().rstrip().rsplit(b"\n", 1)
    try:
        return json.loads(lines[-1]).get("type") == "result"
    except (json.JSONDecodeError, UnicodeDecodeError, AttributeError):
        return False


def session(prompt, workspace, plugin, account, args, log, max_turns, timeout, note=SHARED, deny=(), extra_env=None):
    env = {k: v for k, v in os.environ.items() if not k.startswith(("CLAUDECODE", "CLAUDE_CODE_", "CLAUDE_AGENT"))}
    env.update(extra_env or {})
    env["CLAUDE_CONFIG_DIR"] = str(account)
    # Sessions run side by side and like to write /tmp/new.png, so each run gets its own $TEMP.
    # Git Bash keeps one /tmp for all its processes and cannot be moved, so the note in SHARED says to use $TEMP.
    own_temp = Path(workspace).parent / "tmp"
    own_temp.mkdir(exist_ok=True)
    env.update({name: str(own_temp) for name in ("TEMP", "TMP", "TMPDIR")})
    command = [
        shutil.which("claude"), "-p", "--model", args.model, "--effort", args.effort, "--output-format", "stream-json",
        "--verbose", "--strict-mcp-config", "--setting-sources", "project", "--no-session-persistence",
        "--tools", TOOLS, "--allowedTools", TOOLS, "--max-turns", str(max_turns),
        "--append-system-prompt", note, "--disallowedTools", ",".join(BLOCKED + [f"WebFetch(domain:{d})" for d in deny]),
    ]
    if plugin:
        command += ["--plugin-dir", str(plugin)]
    with open(log, "wb") as output:
        process = subprocess.Popen(command, cwd=workspace, env=env, stdin=subprocess.PIPE, stdout=output, stderr=subprocess.STDOUT, **LOW_PRIORITY)
        process.stdin.write(prompt.encode("utf-8"))
        process.stdin.close()
        deadline = time.time() + timeout
        size, grew = 0, time.time()
        while process.poll() is None:
            if os.path.getsize(log) != size:
                size, grew = os.path.getsize(log), time.time()
            if time.time() > deadline:
                stop_tree(process)
                return "timeout"
            # A command left in the background can wake the session for more, but one that hangs would keep it open forever.
            if time.time() - grew > QUIET_SECONDS and answered(log):
                stop_tree(process)
                return "ended"
            time.sleep(1)
    return "ended"


def result_text(block):
    content = block.get("content")
    if isinstance(content, list):
        return " ".join(str(part.get("text", "")) if isinstance(part, dict) else str(part) for part in content)
    return str(content or "")


def read_trace(log, plugin, flag=None):
    """What the session did. Only calls that succeeded count as a skill used or a file read."""
    trace = {"skills": [], "tried_skills": [], "lessons": [], "plugin_files": [], "images": 0, "searches": [], "fetches": [],
             "leaks": [], "limit": False, "result": None, "usage": None, "reply": ""}
    root = str(plugin).replace("\\", "/").lower() if plugin else None
    uses, failed, answers = [], set(), {}
    for raw in Path(log).read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            event = json.loads(raw)
        except json.JSONDecodeError:
            continue
        if not isinstance(event, dict):
            continue
        if event.get("type") == "result":
            # A session can end more than once: a background task that finishes after the answer wakes it for a short
            # extra reply. Turns, time and tokens are per result and add up; total_cost_usd already counts everything.
            reply = str(event.get("result") or "")
            last, used = trace["result"] or {}, trace["usage"] or {}
            trace["result"] = {key: event.get(key) for key in ("subtype", "is_error", "total_cost_usd")}
            trace["result"].update({key: (last.get(key) or 0) + (event.get(key) or 0) for key in ("num_turns", "duration_ms")})
            trace["result"]["endings"] = last.get("endings", 0) + 1
            trace["usage"] = dict(used)
            for k, v in (event.get("usage") or {}).items():
                if k.endswith("tokens") and isinstance(v, (int, float)):
                    trace["usage"][k] = trace["usage"].get(k, 0) + v
            trace["reply"] = (trace["reply"] + "\n\n" + reply).strip() if trace["reply"] else reply
            if event.get("is_error") and re.search(r"limit|quota|overloaded|authenticat", reply, re.I):
                trace["limit"] = True
        if event.get("type") == "rate_limit_event":
            trace["limit"] |= (event.get("rate_limit_info") or {}).get("status") == "rejected"
        for block in message_content(event):
            if block.get("type") == "tool_use":
                uses.append((block.get("id"), block.get("name"), block.get("input") or {}))
            elif block.get("type") == "tool_result":
                answers[block.get("tool_use_id")] = result_text(block)
                if block.get("is_error"):
                    failed.add(block.get("tool_use_id"))
    for call, name, given in uses:
        ok = call not in failed
        text = json.dumps(given).replace("\\\\", "/").replace("\\", "/").lower()
        if name == "Skill":
            skill = given.get("skill") or given.get("name") or ""
            trace["tried_skills"].append(skill)
            if ok:
                trace["skills"].append(skill)
        elif name == "WebSearch":
            trace["searches"].append(given.get("query", ""))
        elif name == "WebFetch" and ok:
            trace["fetches"].append(given.get("url", ""))
        elif name == "Read" and ok and re.search(r"\.(png|jpe?g|webp|gif)\"", text):
            trace["images"] += 1
        if root and ok and name in ("Read", "Grep", "Bash"):
            trace["lessons"] += re.findall(r"lessons/([a-z0-9-]+)\.md", text)
            if name == "Read" and "/skills/" in text:
                trace["plugin_files"].append(text.split("/skills/", 1)[1].split('"')[0])
        # The plugin copy lives next to the results, so take its own path out before looking for forbidden ones.
        outside = text.replace(root, "") if root else text
        outside = re.sub(r"[^\s\"']*/plugins/[a-z0-9-]+/skills/", "", outside)
        if re.search(r"gamedev-references|gdsp-real|/evals/|probe(-\d)?\.mjs|reference\.sh", outside):
            trace["leaks"].append(text[:200])
        # Looking up the public project a case is built on, or its fix, also voids the run.
        if flag and name in ("WebSearch", "WebFetch", "Bash"):
            named, reach = flag
            hit = (reach.search(text) if name != "WebSearch" else None) or (named and named.search(text + " " + answers.get(call, "")))
            if hit:
                trace["leaks"].append(f"web: {name} matched {hit.group(0)!r}: {text[:160]}")
    trace["lessons"] = list(dict.fromkeys(trace["lessons"]))
    return trace
