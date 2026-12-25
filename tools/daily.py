"""Choose the rounds of GameDev Daily for a year ahead and write them to data/daily-days.json.
Usage:
  python tools/daily.py    Deal every day after the next week again, so that new questions get their turn

Everybody has to get the same five rounds on the same day, so a day that has started never changes. When a question
of such a day was removed or its text was changed, this keeps the old question, taken from the last commit."""
import argparse
import datetime
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLAN = ROOT / "data/daily-days.json"
LAUNCH = datetime.date(2026, 12, 16)  # Day 1. The page counts from the same date, in puzzle.ts.
FIXED = 7  # A visitor may have the next days open already, and a merge can take a while.
AHEAD = 365
WARN = 60


def day_number():
    return (datetime.datetime.now(datetime.timezone.utc).date() - LAUNCH).days + 1


def digest(text):
    return hashlib.sha1(text.encode("utf-8")).hexdigest()


def key_of(question):
    return f"{question['kind']}-{digest(question['lesson'] + question['prompt'])[:8]}"


def pool_of(read):
    """Every question by its key: the ones written for the Daily, and the questions of the lessons."""
    questions = json.loads(read("data/daily.json"))
    for chapter in (chapter for stage in json.loads(read("data/chapters.json")) for chapter in stage["chapters"]):
        for lesson, entry in json.loads(read(f"data/chapters/{chapter}/questions.json")).items():
            for one in [entry, *entry.get("practice", [])]:
                questions.append({"kind": "quiz", "lesson": lesson, "prompt": one["question"], "answers": one["answers"], "why": one["why"]})
    return {key_of(question): question for question in questions}


def on_disk(path):
    return (ROOT / path).read_text(encoding="utf-8")


def in_last_commit(path):
    return subprocess.run(["git", "show", f"HEAD:{path}"], cwd=ROOT, capture_output=True, check=True).stdout.decode("utf-8")


def load():
    return json.loads(PLAN.read_text(encoding="utf-8"))


def rounds():
    """The questions of every day, for the site. Stops when one of them is gone."""
    plan = load()
    known = {**pool_of(on_disk), **plan["kept"]}
    gone = sorted({key for day in plan["days"] for key in day} - known.keys())
    assert not gone, f"data/daily-days.json: {len(gone)} chosen questions were removed or reworded. Run python tools/daily.py. {gone[:5]}"
    left = len(plan["days"]) - day_number()
    if left < WARN:
        print(f"data/daily-days.json: planned for {left} more days. Run python tools/daily.py.")
    return [[known[key] for key in day] for day in plan["days"]]


def kinds_on(day):
    return ["look", "order", "quiz", "tune" if day % 2 == 0 else "estimate", "bug"]


def deal(days, pool, until):
    """Add days up to `until`. Each round is the question of its kind that has waited longest."""
    last = {key: number for number, day in enumerate(days, 1) for key in day}
    while len(days) < until:
        number, day, lessons = len(days) + 1, [], set()
        for kind in kinds_on(number):
            deck = [key for key, question in pool.items() if question["kind"] == kind and question["lesson"] not in lessons]
            key = min(deck, key=lambda k: (last.get(k, 0), digest(k)))
            last[key] = number
            lessons.add(pool[key]["lesson"])
            day.append(key)
        days.append(day)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.parse_args()
    plan, pool = load(), pool_of(on_disk)
    today = day_number()
    days = plan["days"][: today + FIXED]
    kept = {key: question for key, question in plan["kept"].items() if any(key in day for day in days)}
    gone = {key for day in days for key in day} - pool.keys() - kept.keys()
    if gone:
        before = pool_of(in_last_commit)
        assert gone <= before.keys(), f"The last commit does not have these questions either: {sorted(gone - before.keys())}"
        kept.update({key: before[key] for key in sorted(gone)})
    deal(days, pool, today + AHEAD)
    rows = ",\n".join("  " + json.dumps(day) for day in days)
    PLAN.write_text(f'{{"kept": {json.dumps(kept, ensure_ascii=False, indent=1)},\n"days": [\n{rows}\n]}}\n', encoding="utf-8", newline="\n")
    print(f"{len(days)} days, today is day {today}. {len(gone)} questions kept from the last commit.")


if __name__ == "__main__":
    main()
