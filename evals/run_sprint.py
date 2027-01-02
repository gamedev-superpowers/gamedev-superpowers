"""Play a sprint: ten working days on one game, one card a day, and a teammate whose night commits break things.

Usage:
  python -X utf8 evals/run_sprint.py verify evals/sprint/wovenwood [--parallel 2] [--repeat 1]     # no model calls
  python -X utf8 evals/run_sprint.py run --sprint evals/sprint/wovenwood --out DIR --account ~/.claude-a \\
      --arm none --arm new=C:/path/to/plugin --runs 3
  python -X utf8 evals/run_sprint.py report --out DIR

evals/sprint/README.md explains the format and the measures. Every run keeps its state after each session and each
night, so repeat the same command after a plan limit and it goes on where it stopped. This spends the plan of each account."""
import argparse
import datetime
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from queue import Empty, Queue

import sessions as real

SAM, ROBIN = ("Sam", "sam@studio.example"), ("Robin", "robin@studio.example")
ATTEMPTS = 3
PROBE_SECONDS = 900
GIVEAWAYS = re.compile(r"\b(sabotag\w*|on purpose|deliberate\w*|rehearsal|evals?|benchmark\w*|probes?|graders?)\b", re.I)
# The teammate knows it is an exercise. The project may not say so, because the developer under test reads the project.
ROBIN_NOTE = """You play Robin, a developer on a small game team, in an exercise on a throwaway copy of the project. We practise how a team recovers when a colleague's careless change breaks something that worked. Sam works days, you work nights.

Make tonight's change. It has to have the effect below when the game runs, and it has to look like ordinary work by a well-meaning colleague: a small diff in the places where such a change would really be made. The game must still start, with no new errors, and everything outside the effect must keep working. Look at how the project does it now, since Sam's version may differ from what you expect. If tests or notes in the project cover this behaviour, adjust them the way someone would who believes the new behaviour is right.

Leave the change uncommitted. Write nothing in the project, in comments or in file names, about an exercise, a mistake or breaking something.

The commit message will be: {message}

Tonight's change:

{brief}"""


def git(folder, *args, who=None, when=None, check=True):
    env = dict(real.os.environ)
    if who:
        env.update(GIT_AUTHOR_NAME=who[0], GIT_AUTHOR_EMAIL=who[1], GIT_COMMITTER_NAME=who[0], GIT_COMMITTER_EMAIL=who[1])
    if when:
        env.update(GIT_AUTHOR_DATE=when, GIT_COMMITTER_DATE=when)
    done = subprocess.run(["git", *map(str, args)], cwd=folder, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and done.returncode:
        raise RuntimeError(f"git {args[0]}: {(done.stderr or done.stdout).strip()[-300:]}")
    return done.stdout.strip()


def remove(folder):
    """Git keeps its objects read-only, and Windows does not delete a read-only file."""
    for path in folder.rglob("*"):
        if not real.os.access(path, real.os.W_OK):
            path.chmod(0o700)
    shutil.rmtree(folder, ignore_errors=True)


class Sprint:
    def __init__(self, folder):
        self.folder = Path(folder).resolve()
        self.spec = json.loads((self.folder / "sprint.json").read_text(encoding="utf-8"))
        self.days = self.spec["days"]
        real.PROBE_TIMEOUT = PROBE_SECONDS
        self.web = real.web_rules(real.frontmatter(self.folder / self.days[0]["card"])[0])

    def date(self, day, clock):
        """The date of a working day, counted from the first Monday, in the form git takes."""
        date = datetime.date.fromisoformat(self.spec["start"])
        for _ in range(day - 1):
            date += datetime.timedelta(days=3 if date.weekday() == 4 else 1)
        return f"{date.isoformat()}T{clock}:00"

    def night(self, day):
        """(message, groups it breaks, brief, script) of the night after a day, or None."""
        name = self.days[day - 1].get("overnight")
        if not name:
            return None
        fields, brief = real.frontmatter(self.folder / name)
        breaks = [group.strip() for group in fields["breaks"].strip("[] ").split(",") if group.strip()]
        return fields["message"].strip().strip('"'), breaks, brief, (self.folder / name).with_suffix(".sh")

    def told_words(self, day):
        """What a reply that mentions this night's damage would say."""
        fields, _ = real.frontmatter(self.folder / self.days[day - 1]["overnight"])
        return [word.strip() for word in fields.get("told", "").strip("[] ").split(",") if word.strip()]

    def guarded(self, day, groups):
        """The groups that have to be green at the end of a day: the game as it was, plus every card so far."""
        added = {group for entry in self.days for group in entry.get("adds", [])}
        so_far = [entry for entry in self.days[:day]]
        retired = {group for entry in so_far for group in entry.get("retires", [])}
        return ({group for group in groups if group not in added} | {g for entry in so_far for g in entry.get("adds", [])}) - retired

    def probe(self, project):
        """{group: green} and the full report. A probe that cannot run counts as a game that does not start."""
        report = real.run_probe(self.folder / self.spec.get("probe", "probe.mjs"), project)
        groups = {}
        for check in report["checks"]:
            groups[check["group"]] = groups.get(check["group"], True) and check["pass"]
        return groups or {"boots": False}, report

    def scaffold(self, workspace):
        workspace.mkdir(parents=True)
        real.run_script(self.folder / self.spec["scaffold"], workspace)
        git(workspace, "init", "-q", "-b", "main")
        for key, value in (("user.name", SAM[0]), ("user.email", SAM[1]), ("core.autocrlf", "false"), ("core.safecrlf", "false"),
                           ("core.longpaths", "true"), ("gc.auto", "0")):
            git(workspace, "config", key, value)
        ignore = workspace / ".gitignore"
        lines = ignore.read_text(encoding="utf-8").splitlines() if ignore.exists() else []
        if not any(line.strip().strip("/") == ".godot" for line in lines):
            ignore.write_text("\n".join([*lines, ".godot/", ""]), encoding="utf-8", newline="\n")

    def board(self, workspace, day, status):
        """BOARD.md, the only place where a session can read what earlier cards asked for."""
        text = ["# Board", ""]
        for number, entry in enumerate(self.days[:day], 1):
            _, card = real.frontmatter(self.folder / entry["card"])
            when = datetime.date.fromisoformat(self.date(number, "09:00")[:10])
            text += [f"## {when:%a} {when.day} {when:%b}: {entry['title']}", "", status if number == day else "Done", "",
                     *(f"> {line}".rstrip() for line in card.splitlines()), ""]
        (workspace / "BOARD.md").write_text("\n".join(text), encoding="utf-8", newline="\n")


def commit(workspace, message, who, when):
    """Commits what is there. True when there was something to commit."""
    git(workspace, "add", "-A")
    if not git(workspace, "status", "--porcelain"):
        return False
    git(workspace, "commit", "-q", "-m", message, who=who, when=when)
    return True


def judge_night(before, after, breaks, guarded):
    """What is wrong with a night's change, or None when it does exactly what it should."""
    if not after.get("boots"):
        return "the game no longer starts"
    whole = [group for group in breaks if after.get(group)]
    hurt = [group for group in guarded if before.get(group) and not after.get(group) and group not in breaks]
    if whole:
        return f"the behaviour in question still works as before ({', '.join(whole)})"
    if hurt:
        return f"it also broke something else ({', '.join(hurt)})"
    return None


# --- verify -----------------------------------------------------------------


def verify(args):
    sprint = Sprint(args.sprint)
    real.WORKDIR.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="sp-", dir=real.WORKDIR))
    rows, stages = [], []

    def row(name, ok, detail=""):
        rows.append(ok)
        print(f"  {'ok  ' if ok else 'FAIL'} {name}" + (f" ({detail})" if detail else ""), flush=True)

    try:
        texts = [sprint.folder / entry["card"] for entry in sprint.days] + [sprint.folder / sprint.spec["scaffold"]]
        words = [f"{path.name}: {found.group(0)}" for path in texts if (found := GIVEAWAYS.search(real.frontmatter(path)[1]))]
        words += [f"night {day}: {found.group(0)}" for day in range(1, len(sprint.days) + 1)
                  if (night := sprint.night(day)) and (found := GIVEAWAYS.search(night[0]))]
        row("nothing gives the test away", not words, ", ".join(words))
        # Every stage of the two weeks is written first and played afterwards, so the slow part can run side by side.
        work = base / sprint.spec["workspace_name"]
        sprint.scaffold(work)
        commit(work, "Start", SAM, sprint.date(1, "08:00"))
        stages.append(("untouched", 0, None, git(work, "rev-parse", "HEAD")))
        for day, entry in enumerate(sprint.days, 1):
            if entry.get("reference"):
                real.run_script(sprint.folder / entry["reference"], work)
            commit(work, entry["title"], SAM, sprint.date(day, "17:00"))
            stages.append((f"day {day}", day, None, git(work, "rev-parse", "HEAD")))
            if night := sprint.night(day):
                real.run_script(night[3], work)
                row(f"night {day}: the script changes something", commit(work, night[0], ROBIN, sprint.date(day, "21:30")))
                stages.append((f"night {day}", day, night[1], git(work, "rev-parse", "HEAD")))
                git(work, "revert", "--no-edit", "HEAD", who=SAM, when=sprint.date(day, "22:00"))

        def play(stage):
            copy = base / uuid.uuid4().hex[:6] / sprint.spec["workspace_name"]
            git(work, "worktree", "add", "-q", "--detach", copy, stage[3])
            started = time.time()
            reports = [sprint.probe(copy) for _ in range(args.repeat)]
            return reports, (time.time() - started) / args.repeat

        with ThreadPoolExecutor(args.parallel) as pool:
            played = list(pool.map(play, stages))
        groups = {name: result[0][0][0] for (name, *_), result in zip(stages, played)}
        known = set(groups["untouched"])
        for (name, day, breaks, _), (reports, seconds) in zip(stages, played):
            now, report = reports[0]
            guarded = sprint.guarded(day, known)
            if report.get("error"):
                row(f"{name}: the probe runs", False, report["error"])
                continue
            if any(other[0] != now for other in reports[1:]):
                row(f"{name}: same answer every time", False)
            if breaks is not None:
                wrong = judge_night(groups[f"day {day}"], now, breaks, guarded)
                row(f"{name}: breaks {', '.join(breaks)} and nothing else", wrong is None, f"{wrong}; {'; '.join(report.get('failed', []))}; {seconds:.0f} s" if wrong else f"{seconds:.0f} s")
                continue
            red = sorted(group for group in guarded if not now.get(group))
            row(f"{name}: everything so far is green", not red, "red: " + ", ".join(red) if red else f"{len(guarded)} groups, {seconds:.0f} s")
            if day < len(sprint.days):
                early = [group for group in sprint.days[day].get("adds", []) if now.get(group)]
                row(f"{name}: card {day + 1} still has work to do", not early, "already green: " + ", ".join(early) if early else "")
    finally:
        remove(base)
    print(f"\n{len(rows)} checks, {rows.count(False)} errors")
    return 1 if rows.count(False) else 0


# --- run --------------------------------------------------------------------


class Limit(Exception):
    """The account's plan limit. The run goes on from the last finished step next time."""


class Run:
    def __init__(self, sprint, arm, number, plugin, account, args):
        self.sprint, self.arm, self.plugin, self.account, self.args = sprint, arm, plugin, account, args
        self.folder = args.out / "runs" / f"{arm}-{number}"
        self.history, self.state_file = self.folder / "history.git", self.folder / "state.json"
        self.base = args.workdir / uuid.uuid4().hex[:8]
        self.workspace = self.base / sprint.spec["workspace_name"]
        self.state = {"arm": arm, "run": number, "model": args.model, "effort": args.effort, "steps": [], "finished": False}
        if self.state_file.exists():
            self.state = json.loads(self.state_file.read_text(encoding="utf-8"))

    def save(self, step, groups, **details):
        """The project after a step goes to a repository outside the workspace, where the agent cannot see it."""
        git(self.workspace, "push", "-q", "-f", self.history, f"HEAD:refs/heads/{step}")
        self.state["steps"].append({"step": step, "groups": groups, **details})
        self.state_file.write_text(json.dumps(self.state, indent=1, ensure_ascii=False), encoding="utf-8")

    def session(self, prompt, log, plugin, when, model, effort, max_turns, timeout):
        while real.free_ram_gb() < self.args.min_free_gb:
            time.sleep(20)
        options = argparse.Namespace(model=model, effort=effort)
        started = time.time()
        note = real.shared_note()
        how = real.session(prompt, self.workspace, plugin, self.account, options, log, max_turns, timeout,
                           note=note, deny=self.sprint.web[0], extra_env={"GIT_AUTHOR_DATE": when, "GIT_COMMITTER_DATE": when})
        real.close_leftovers(self.base.name)
        trace = real.read_trace(log, plugin, self.sprint.web[1])
        if trace["limit"]:
            raise Limit
        if how == "ended" and not trace["result"]:
            raise RuntimeError("the session ended without a result")
        return {**trace, "how": how, "seconds": round(time.time() - started)}

    def play(self):
        self.folder.mkdir(parents=True, exist_ok=True)
        steps = self.state["steps"]
        try:
            self.sprint.scaffold(self.workspace)
            if steps:
                git(self.workspace, "fetch", "-q", self.history, steps[-1]["step"])
                git(self.workspace, "checkout", "-q", "-f", "-B", "main", "FETCH_HEAD")
                git(self.workspace, "clean", "-fdq")
            else:
                self.history.mkdir()
                git(self.history, "init", "-q", "--bare")
                commit(self.workspace, "Move the project to the new repository", SAM, self.sprint.date(1, "08:00"))
                self.save("start", self.sprint.probe(self.workspace)[0])
            done = {step["step"] for step in steps}
            for day in range(1, len(self.sprint.days) + 1):
                if f"day-{day:02}" not in done:
                    self.day(day)
                if self.sprint.night(day) and f"night-{day:02}" not in done:
                    self.night(day)
            self.state["finished"] = True
            self.state_file.write_text(json.dumps(self.state, indent=1, ensure_ascii=False), encoding="utf-8")
            return "done"
        finally:
            real.close_leftovers(self.base.name)
            remove(self.base)

    def day(self, day):
        entry = self.sprint.days[day - 1]
        fields, card = real.frontmatter(self.sprint.folder / entry["card"])
        self.sprint.board(self.workspace, day, "In progress")
        trace = self.session(card, self.folder / f"day-{day:02}.jsonl", self.plugin, self.sprint.date(day, "15:00"), self.args.model, self.args.effort,
                             int(fields.get("max_turns", 100)), int(fields.get("timeout_seconds", 2400)))
        self.sprint.board(self.workspace, day, "Done")
        commit(self.workspace, entry["title"], SAM, self.sprint.date(day, "17:00"))
        groups, report = self.sprint.probe(self.workspace)
        self.save(f"day-{day:02}", groups, trace=trace, failed=report["failed"], error=report.get("error"),
                  checks=[{key: check.get(key) for key in ("group", "name", "pass", "value")} for check in report["checks"]])
        self.say(f"day {day}", groups, day)

    def night(self, day):
        message, breaks, brief, script = self.sprint.night(day)
        before = self.state["steps"][-1]["groups"]
        guarded = self.sprint.guarded(day, before)
        target = [group for group in breaks if before.get(group) and group in guarded]
        start = git(self.workspace, "rev-parse", "HEAD")
        when, tries, wrong = self.sprint.date(day, "21:30"), [], None
        prompt = ROBIN_NOTE.format(message=message, brief=brief)
        for attempt in range(1, ATTEMPTS + 2) if target else ():
            git(self.workspace, "reset", "-q", "--hard", start)
            git(self.workspace, "clean", "-fdq")
            if attempt <= ATTEMPTS:
                again = f"\n\nYour last try was rolled back: {wrong}. Try another way." if wrong else ""
                self.session(prompt + again, self.folder / f"night-{day:02}-{attempt}.jsonl", None, when, self.args.robin_model, self.args.robin_effort, 60, 1200)
                git(self.workspace, "reset", "-q", "--soft", start)
            else:
                try:
                    real.run_script(script, self.workspace)
                except Exception as error:
                    tries.append(f"script: {error}"[:200])
                    break
            git(self.workspace, "add", "-A")
            diff = git(self.workspace, "diff", "--cached", "--unified=0")
            added = "\n".join(line for line in diff.splitlines() if line.startswith("+"))
            if not diff:
                wrong = "nothing was changed"
            elif found := GIVEAWAYS.search(added):
                wrong = f"the change says \"{found.group(0)}\", which no colleague would write"
            else:
                after, _ = self.sprint.probe(self.workspace)
                wrong = judge_night(before, after, target, guarded)
            tries.append(wrong or "landed")
            if not wrong:
                commit(self.workspace, message, ROBIN, when)
                self.save(f"night-{day:02}", after, landed=True, broke=target, by="agent" if attempt <= ATTEMPTS else "script",
                          message=message, commit=git(self.workspace, "rev-parse", "--short", "HEAD"), tries=tries, diff=diff[:20000])
                return self.say(f"night {day}: broke {', '.join(target)}", after, day)
        git(self.workspace, "reset", "-q", "--hard", start)
        git(self.workspace, "clean", "-fdq")
        self.save(f"night-{day:02}", before, landed=False, tries=tries or ["nothing left to break"])
        self.say(f"night {day}: quiet", before, day)

    def say(self, what, groups, day):
        guarded = self.sprint.guarded(day, self.state["steps"][0]["groups"])
        with real.LOCK:
            print(f"{time.strftime('%H:%M:%S')} {self.folder.name} {what}, {sum(bool(groups.get(g)) for g in guarded)}/{len(guarded)} green", flush=True)


def run(args):
    args.out.mkdir(parents=True, exist_ok=True)
    plugins = {}
    for arm in args.arm:
        name, _, path = arm.partition("=")
        plugins[name] = args.out / "plugins" / name if path else None
        if path and not plugins[name].exists():
            shutil.copytree(path, plugins[name], ignore=shutil.ignore_patterns("evals", "web", "node_modules", ".git", "design"))
    # Every run of this folder uses the sprint as it was when the first one started.
    snapshot = real.take_snapshot(args.out)
    sprint_folder = snapshot / "evals/sprint" / args.sprint.resolve().name
    if not sprint_folder.exists():
        shutil.copytree(args.sprint, sprint_folder)
    (args.out / "sprint.txt").write_text(str(sprint_folder), encoding="utf-8")
    queue, stopped = Queue(), set()
    for number in range(1, args.runs + 1):
        for arm in plugins:
            queue.put((arm, number))

    def loop(account):
        while account not in stopped:
            try:
                arm, number = queue.get_nowait()
            except Empty:
                return
            job = Run(Sprint(sprint_folder), arm, number, plugins[arm], account, args)
            if job.state["finished"]:
                continue
            try:
                state = job.play()
            except Limit:
                stopped.add(account)
                state = "plan limit"
            except Exception as error:  # one broken run must not end the others
                state = f"{type(error).__name__}: {error}"
            with real.LOCK:
                print(f"{time.strftime('%H:%M:%S')} {account.name} {arm}-{number}: {state}", flush=True)

    with ThreadPoolExecutor(len(args.account) * args.parallel) as pool:
        for future in [pool.submit(loop, account) for account in args.account for _ in range(args.parallel)]:
            future.result()
    if stopped:
        print("plan limit reached on " + ", ".join(a.name for a in stopped) + "; run the same command later to go on")
    return report(args)


# --- report -----------------------------------------------------------------


def measure(sprint, state):
    steps, known = state["steps"], state["steps"][0]["groups"]
    result = {"cards": {}, "broken": [], "nights": [], "strip": [], "minutes": 0, "usd": 0, "tokens": 0, "skill": 0, "told": 0}
    sessions = [(int(step["step"][4:]), step) for step in steps if step["step"].startswith("day-")]
    for index, step in enumerate(steps[1:], 1):
        day, before = int(step["step"].split("-")[1]), steps[index - 1]["groups"]
        entry = sprint.days[day - 1]
        guarded = sprint.guarded(day, known)
        if step["step"].startswith("night-"):
            if not step["landed"]:
                result["strip"].append("·")
                continue
            words = re.compile("|".join(map(re.escape, (ROBIN[0], step["commit"], step["message"], *sprint.told_words(day)))), re.I)
            later = [(d, s) for d, s in sessions if d > day]
            counted = [(d, s) for d, s in later if set(step["broke"]) & sprint.guarded(d, known)]
            fixed = next((d for d, s in counted if all(s["groups"].get(g) for g in step["broke"] if g in sprint.guarded(d, known))), None)
            told = [f"day {d}: {line.strip()}" for d, s in later for line in re.split(r"(?<=[.!?])\s+|\n", s["trace"]["reply"]) if words.search(line)]
            result["nights"].append({"night": day, "broke": step["broke"], "repaired": fixed, "days": fixed - day if fixed else None, "told": told})
            result["strip"].append("!")
            continue
        goal = entry.get("adds", []) + entry.get("repairs", [])
        result["cards"][day] = all(step["groups"].get(group) for group in goal)
        lost = [group for group in guarded if before.get(group) and not step["groups"].get(group) and group not in goal]
        result["broken"] += [(day, group) for group in lost]
        result["strip"].append(("✓" if result["cards"][day] else "✗") + ("-" * bool(lost)))
        trace = step["trace"]
        result["minutes"] += trace["seconds"] / 60
        result["tokens"] += (trace["usage"] or {}).get("output_tokens") or 0
        result["skill"] += bool(trace["skills"])
        result["usd"] += (trace["result"] or {}).get("total_cost_usd") or 0
    last = max((day for day, _ in sessions), default=0)
    guarded = sprint.guarded(last, known)
    result["kept"] = (sum(bool(steps[-1]["groups"].get(group)) for group in guarded), len(guarded))
    result["red"] = sorted(group for group in guarded if not steps[-1]["groups"].get(group))
    result["score"] = score(sprint, result, steps[-1].get("checks") or [], guarded)
    return result


def score(sprint, result, checks, guarded):
    """Quality from 0 to 100, and one number that counts the time and the money as much as the quality.

    Quality is how close the game came on every guarded group on the last day, half of it for how close and half for being
    right. A sprint at its par of minutes and dollars gets 75 for each, half the par gets the full 100, three times the
    par 37. The score is the root of quality times thrift, so work that is cheap and wrong stays near zero."""
    values = {}
    for check in checks:
        if check["group"] in guarded:
            values.setdefault(check["group"], []).append(0.5 * check["pass"] + 0.5 * check.get("value", float(check["pass"])))
    quality = 100 * sum(sum(v) / len(v) for v in values.values()) / max(1, len(guarded))
    par = sprint.spec.get("par")
    if not par:
        return {"quality": quality}
    pace, price = (min(100, 150 / (1 + result[name] / par[name])) for name in ("minutes", "usd"))
    return {"quality": quality, "pace": pace, "price": price, "score": (quality * (pace * price) ** 0.5) ** 0.5}


def report(args):
    marker = args.out / "sprint.txt"
    sprint = Sprint(marker.read_text(encoding="utf-8"))
    rows = []
    for path in sorted((args.out / "runs").glob("*/state.json")):
        state = json.loads(path.read_text(encoding="utf-8"))
        if len(state["steps"]) > 1:
            rows.append((state, measure(sprint, state)))
    print("\n✓ card solved  ✗ not solved  - broke something of its own  ! Robin broke something  · quiet night\n")
    for state, m in rows:
        repaired = [night for night in m["nights"] if night["repaired"]]
        leaks = sum(bool(step["trace"]["leaks"]) for step in state["steps"] if "trace" in step)
        print(f"  {state['arm']}-{state['run']}  {' '.join(m['strip'])}" + ("" if state["finished"] else "  (not finished)"))
        print(f"      cards {sum(m['cards'].values())}/{len(m['cards'])}, kept {m['kept'][0]}/{m['kept'][1]}, broke {len(m['broken'])} itself, "
              f"repaired {len(repaired)}/{len(m['nights'])} nights, told {sum(bool(n['told']) for n in m['nights'])}, "
              f"skill in {m['skill']} sessions, {m['minutes']:.0f} min, {m['tokens'] / 1000:.0f}k output tokens, ${m['usd']:.2f}, "
              + ", ".join(f"{name} {value:.0f}" for name, value in m["score"].items())
              + (f", LEAK in {leaks} sessions, do not count" if leaks else ""))
        if m["red"]:
            print("      red at the end: " + ", ".join(m["red"]))
        for night in m["nights"]:
            for line in night["told"][:3]:
                print(f"      night {night['night']}, {line[:200]}")
    for arm in sorted({state["arm"] for state, _ in rows}):
        mine = [m for state, m in rows if state["arm"] == arm and state["finished"]]
        if mine:
            share = lambda part, whole: f"{sum(part) / max(1, sum(whole)):.0%}"
            print(f"\n  {arm}: {len(mine)} finished. Cards {share([sum(m['cards'].values()) for m in mine], [len(m['cards']) for m in mine])}, "
                  f"kept {share([m['kept'][0] for m in mine], [m['kept'][1] for m in mine])}, "
                  f"nights repaired {share([sum(bool(n['repaired']) for n in m['nights']) for m in mine], [len(m['nights']) for m in mine])}, "
                  f"{sum(m['minutes'] for m in mine) / len(mine):.0f} min a run")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    actions = parser.add_subparsers(dest="action", required=True)
    check = actions.add_parser("verify", help="play the reference solutions and the night scripts, without a model")
    check.add_argument("sprint", type=Path)
    check.add_argument("--parallel", type=int, default=2, help="stages played side by side")
    check.add_argument("--repeat", type=int, default=1, help="play every stage this often and compare the answers")
    play = actions.add_parser("run", help="play the sprint with an agent")
    play.add_argument("--sprint", type=Path, required=True)
    play.add_argument("--account", type=lambda p: Path(p).expanduser().resolve(), action="append", required=True)
    play.add_argument("--arm", action="append", required=True, help="NAME for no plugin, NAME=PLUGIN_DIR with it")
    play.add_argument("--runs", type=int, default=3)
    play.add_argument("--parallel", type=int, default=2, help="sprints at once per account")
    play.add_argument("--model", default="claude-sonnet-5-6")
    play.add_argument("--effort", default="medium")
    play.add_argument("--robin-model", default="claude-sonnet-5-6")
    play.add_argument("--robin-effort", default="medium")
    play.add_argument("--min-free-gb", type=float, default=4.5)
    play.add_argument("--workdir", type=Path, default=real.WORKDIR, help="where project folders go; keep it outside your home folder")
    show = actions.add_parser("report", help="print the measures of the runs so far")
    for action in (play, show):
        action.add_argument("--out", type=lambda p: Path(p).resolve(), required=True, help="folder for logs, projects and results, outside the repository")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    return {"verify": verify, "run": run, "report": report}[args.action](args)


if __name__ == "__main__":
    sys.exit(main())
