"""The site in other languages, from data/translations/<language>/. tools/build.py compiles it.

Every translated file holds a fingerprint of the English text it came from, so that a later change of the
English shows up as out of date. Nothing here stops a build: a lesson without a usable translation stays English.

    python tools/translations.py                          what is out of date or cannot be used
    python tools/translations.py show easing              the English text of a lesson, in the shape of a translation
    python tools/translations.py stamp zh/lessons/easing  after translating: note the English text it now follows
"""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME = ROOT / "data/translations"
LANGUAGES = ("zh", "pt-br", "ja")
# Files with one text per entry, by the name or the English words of the thing.
ENTRIES = ("cases", "chapters", "paths", "daily", "techniques")
FAMILY_FIELDS = ("name", "when", "idea", "cost", "good", "bad")
QUOTED = r"'((?:[^'\\]|\\.)+)'"


def load(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]


def demo_hints():
    """What each demo says about itself, by lesson. The site reads it the same way in web/src/lib/handbook.ts."""
    hints = {}
    for path in (ROOT / "web/public/handbook/demos").glob("*.js"):
        for definition in re.split(r"(?=\b(?:define|timeline|sceneView)\('[a-z0-9-]+')", path.read_text(encoding="utf-8")):
            slug = re.match(r"\w+\('([a-z0-9-]+)'", definition)
            hint = re.search(rf"\bhint: ?{QUOTED}", definition)
            if slug and hint and not re.search(r"\bhelp(?:\(p\) \{|: \(p\))", definition, re.I):
                hints[slug[1]] = re.sub(r"\\(.)", r"\1", hint[1])
    return hints


def english_lessons():
    hints, found = demo_hints(), {}
    for folder in sorted((ROOT / "data/chapters").iterdir()):
        questions = load(folder / "questions.json")
        for lesson in load(folder / "human.json"):
            slug = lesson["slug"]
            text = {key: lesson[key] for key in ("name", "title", "tagline", "text")}
            text["sections"] = dict(lesson["sections"])
            if brain := lesson.get("brain"):
                text["brain"] = {key: brain[key] for key in ("fact", "caveat") if brain.get(key)}
            if family := lesson.get("family"):
                rows = [{key: row[key] for key in FAMILY_FIELDS if row.get(key)} for row in family["rows"]]
                text["family"] = {"intro": family["intro"], "rows": rows}
            text["question"] = questions[slug]
            if hint := hints.get(slug):
                text["hint"] = hint
            found[slug] = text
    return found


def usable(lesson, english):
    """Why a translated lesson cannot be shown, or None."""
    for key in ("name", "title", "tagline", "text", "sections", "question"):
        if not lesson.get(key):
            return f"has no {key}"
    if "==" not in lesson["text"]:
        return "marks no ==key term== in its text"
    for item in (lesson["question"], *lesson["question"].get("practice", [])):
        if len(item.get("answers", [])) != 3 or not item.get("question") or not item.get("why"):
            return "has a question without three answers and a why"
    if len(lesson.get("family", {}).get("rows", [])) != len(english.get("family", {}).get("rows", [])):
        return "has another number of rows in its family"
    return None


def gaps(lesson, english):
    """What the translation leaves out."""
    left = [title for title in english["sections"] if title not in lesson["sections"]]
    left += [key for key in ("brain", "family", "hint") if key in english and key not in lesson]
    if len(lesson["question"].get("practice", [])) < len(english["question"].get("practice", [])):
        left.append("practice questions")
    return left


def merge(english, own, path, missing):
    """The words of one language, with the English ones where a word is missing."""
    if isinstance(english, dict) and isinstance(own, dict):
        return {key: merge(value, own.get(key), f"{path}{key}.", missing) for key, value in english.items()}
    if own is None or type(own) is not type(english) or (isinstance(own, list) and len(own) != len(english)):
        missing.append(path.rstrip("."))
        return english
    return own


def usable_day(day, english):
    """Why a translated day of the Daily cannot be shown, or None."""
    if not day.get("about") or not day.get("by") or len(day.get("secrets", [])) != len(english["secrets"]):
        return "has no about, no by or another number of secrets"
    if any(text.count("*") != 2 for text in day["secrets"]):
        return "has a secret without one part between *asterisks*"
    return None


class Source:
    """The English text, in the pieces that are translated on their own."""

    def __init__(self):
        self.lessons = english_lessons()
        self.interface = load(HOME / "en/interface.json")
        self.cases = {case["title"]: case["takeaway"] for case in load(ROOT / "data/cases.json")}
        self.chapters = {
            key: chapter["title"] for stage in load(ROOT / "data/chapters.json") for key, chapter in stage["chapters"].items()
        }
        shelves = load(ROOT / "data/paths.json")
        self.paths = {shelf["name"]: shelf["name"] for shelf in shelves}
        self.paths |= {key: [path["name"], path["pitch"]] for shelf in shelves for key, path in shelf["paths"].items()}

        days = load(ROOT / "data/daily.json")["days"]
        self.daily = {day["game"]: {"about": day["about"], "by": day["by"], "secrets": [secret["text"] for secret in day["secrets"]]} for day in days}
        self.techniques = {secret["technique"]: secret["technique"] for day in days for secret in day["secrets"]}

    def prints(self, name, own):
        """The fingerprint a translated file should hold: one for a lesson, one per entry for the other files."""
        if name.startswith("lessons/"):
            return fingerprint(self.lessons[name.removeprefix("lessons/")])
        if name == "interface":
            return {f"{side}.{group}": fingerprint(words) for side in self.interface for group, words in self.interface[side].items()}
        entries = {name: getattr(self, name) for name in ENTRIES}[name]
        return {key: fingerprint(entries[key]) for key in own.get("text", {}) if key in entries}


def compile_translations():
    """Everything the site needs, by language, and a report with one line per problem."""
    source, result, report = Source(), {}, []
    for language in LANGUAGES:
        folder = HOME / language
        words = load(folder / "interface.json")
        if not words:
            continue
        old, broken, missing, partial = [], [], [], []
        interface = merge(source.interface, words, "", missing)
        lessons = {}
        for path in sorted((folder / "lessons").glob("*.json")):
            slug, lesson = path.stem, load(path)
            if slug not in source.lessons:
                broken.append(f"{slug} is not a lesson")
            elif problem := usable(lesson, source.lessons[slug]):
                broken.append(f"{slug} {problem}")
            else:
                if lesson.get("source") != source.prints(f"lessons/{slug}", lesson):
                    old.append(f"lessons/{slug}")
                partial += [f"{slug}: {part}" for part in gaps(lesson, source.lessons[slug])]
                lessons[slug] = {key: value for key, value in lesson.items() if key != "source"}
        texts = {}
        for name in ENTRIES:
            file = load(folder / f"{name}.json")
            texts[name] = file.get("text", {})
            old += [f"{name}: {key}" for key, value in source.prints(name, file).items() if file.get("source", {}).get(key) != value]
        for game, day in list(texts["daily"].items()):
            if problem := "is not a day of the Daily" if game not in source.daily else usable_day(day, source.daily[game]):
                broken.append(f"daily: {game} {problem}")
                del texts["daily"][game]
        partial += [f"daily: {game}" for game in source.daily if game not in texts["daily"]]
        partial += [f"paths: {key}" for key in source.paths if key not in texts["paths"]]
        partial += [f"techniques: {name}" for name in source.techniques if name not in texts["techniques"]]
        texts["games"] = load(folder / "games.json")
        old += [f"interface: {key}" for key, value in source.prints("interface", words).items() if words.get("source", {}).get(key) != value]
        result[language] = {"interface": interface, "lessons": lessons, **texts}
        report.append(f"{language}: {len(lessons)} of {len(source.lessons)} lessons")
        for label, items in (("out of date", old), ("not translated yet", partial), ("cannot be used", broken), ("words still in English", missing)):
            if items:
                report.append(f"  {label}: " + "; ".join(items))
    return result, report


def stamp(names):
    source = Source()
    for name in names:
        language, _, part = name.partition("/")
        path = HOME / language / f"{part}.json"
        own = load(path)
        assert own, f"No file {path.relative_to(ROOT)}"
        own.pop("source", None)
        path.write_text(json.dumps({"source": source.prints(part, own), **own}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    command, names = (sys.argv[1:2] or ["check"])[0], sys.argv[2:]
    if command == "stamp" and names:
        stamp(names)
    elif command == "show" and names:
        for slug in names:
            print(json.dumps(Source().lessons[slug], ensure_ascii=False, indent=2))
    elif command == "check":
        print("\n".join(compile_translations()[1]))
    else:
        sys.exit(__doc__)
