"""The site in other languages, from data/translations/<language>/. tools/build.py compiles it.

Every translated file holds a fingerprint of the English text it came from, so that a later change of the
English shows up as out of date. Nothing here stops a build: a lesson without a usable translation stays English.

    python tools/translations.py                          what is out of date or cannot be used
    python tools/translations.py show easing              the English text of a lesson, in the shape of a translation
    python tools/translations.py show stages              the English text of a site collection (stages, builds, art, ...)
    python tools/translations.py stamp zh/lessons/easing  after translating: note the English text it now follows
    python tools/translations.py stamp zh/all             stamp every existing translation file for zh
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
ENTRIES = ("cases", "chapters", "paths", "daily", "techniques", "symptoms", "books", "people")
# Whole-collection files whose fingerprint is a single hash or per-section dict.
COLLECTIONS = ("stages", "roadmap", "builds", "art", "consoles")
FAMILY_FIELDS = ("name", "when", "idea", "cost", "good", "bad")
QUOTED = r"'((?:[^'\\]|\\.)+)'"

CONSOLE_SHELVES = {
    "generation-1": ["First generation", "The game is the circuit. There is no program to change and no memory to fill."],
    "generation-2": ["Second generation", "Processors and cartridges arrive. Memory is counted in bytes."],
    "generation-3": ["Third generation", "Tiles, sprites and scrolling settle into the form 2D games still use."],
    "generation-4": ["Fourth generation", "More layers, more color and sampled sound, and the first handhelds that last."],
    "generation-5": ["Fifth generation", "Polygons and discs. Every maker bets on a different way to draw 3D."],
    "generation-6": ["Sixth generation", "3D stops wobbling. Shaders, hard drives and network ports reach the living room."],
    "generation-7": ["Seventh generation", "High definition and many cores, beside touch and motion."],
    "generation-8": ["Eighth generation", "PC-like parts, shared memory, and one game for two power levels."],
    "generation-9": ["Ninth generation", "Fast drives, ray tracing, AI upscaling and PCs that behave like consoles."],
    "arcade-boards": ["Arcade boards", "Hardware built to sell one coin at a time, often years ahead of what a home could buy."],
    "home-computers": ["Home computers", "Machines that loaded games and also made them, each with its own limits to learn."],
}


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


def english_case_stories():
    found = {}
    for path in sorted((ROOT / "data/cases").glob("*.json")):
        raw = load(path)
        item = {
            "title": raw["title"],
            "tldr": raw["tldr"],
            "facts": [[row[0], row[1], row[2]] for row in raw.get("facts", [])],
            "steps": [
                {
                    "title": s["title"],
                    "text": s["text"],
                    **({"number": s["number"]} if s.get("number") else {}),
                }
                for s in raw.get("steps", [])
            ],
            "copy": raw.get("copy", []),
            "avoid": raw.get("avoid", []),
            "sources": {s["id"]: s["why"] for s in raw.get("sources", []) if s.get("why")},
        }
        if raw.get("searchTitle"):
            item["searchTitle"] = raw["searchTitle"]
        if raw.get("tried"):
            item["tried"] = [t["text"] for t in raw["tried"]]
        if raw.get("quotes"):
            item["quotes"] = [q["text"] for q in raw["quotes"]]
        found[path.stem] = item
    return found


def english_launches():
    found = {}
    for path in sorted((ROOT / "data/launches").glob("*.json")):
        raw = load(path)
        item = {
            "genre": raw["genre"],
            "title": raw["title"],
            "strategy": raw["strategy"],
            "takeaway": raw["takeaway"],
            "wishlists": {
                "total": raw["wishlists"]["total"],
                "when": raw["wishlists"]["when"],
                "events": [pt[3] if len(pt) > 3 else None for pt in raw["wishlists"].get("points", [])],
            },
            "setup": [[row[0], row[1], *([row[2]] if len(row) > 2 and row[2] else [])] for row in raw.get("setup", [])],
            "tldr": raw["tldr"],
            "story": [
                {
                    "title": s["title"],
                    **({"when": s["when"]} if s.get("when") else {}),
                    **({"gain": s["gain"]} if s.get("gain") else {}),
                    **({"watch": [w["what"] for w in s["watch"]]} if s.get("watch") else {}),
                    "text": s["text"],
                }
                for s in raw.get("story", [])
            ],
            "channels": [{"name": c["name"], "did": c["did"], "brought": c["brought"]} for c in raw.get("channels", [])],
            "misses": [m["text"] for m in raw.get("misses", [])],
            "luck": raw.get("luck", []),
            "copy": raw.get("copy", []),
            "sources": {s["id"]: s["why"] for s in raw.get("sources", []) if s.get("why")},
        }
        if raw.get("searchTitle"):
            item["searchTitle"] = raw["searchTitle"]
        if raw.get("quotes"):
            item["quotes"] = [q["text"] for q in raw["quotes"]]
        found[path.stem] = item
    return found


def english_builds():
    raw = load(ROOT / "data/builds.json")
    teachers = {t["name"]: {"what": t["what"], "best_for": t["best_for"]} for t in raw.get("teachers", [])}
    builds = {}
    for b in raw.get("builds", []):
        entry = {
            "name": b["name"],
            "tagline": b["tagline"],
            "level": b["level"],
            "time": b["time"],
            "why": b["why"],
            "result": b["result"],
            "steps": [
                {
                    "title": s["title"],
                    "do": s["do"],
                    "check": s["check"],
                    **({"sources": [src.get("why", "") for src in s["sources"]]} if s.get("sources") else {}),
                }
                for s in b.get("steps", [])
            ],
        }
        if b.get("starter"):
            entry["starter"] = {"note": b["starter"]["note"], "plain": b["starter"]["plain"]}
        if b.get("stretch"):
            entry["stretch"] = b["stretch"]
        builds[b["slug"]] = entry
    return {"teachers": teachers, "builds": builds}


def english_art():
    art_dir = ROOT / "data/art"
    return {
        "topics": {t["id"]: t["name"] for t in load(art_dir / "topics.json")},
        "fixes": {
            f["id"]: {"name": f["name"], "steps": [{"title": s["title"], "text": s["text"]} for s in f["steps"]]}
            for f in load(art_dir / "fixes.json")
        },
        "flaws": [
            {
                "name": fl["name"],
                "area": fl["area"],
                "causes": [{"cause": c["cause"], "check": c["check"], "fix": c["fix"]} for c in fl["causes"]],
            }
            for fl in load(art_dir / "flaws.json")
        ],
        "paintings": {
            p["id"]: {
                **{k: p[k] for k in ("title", "year", "ask", "choices", "steal") if k in p},
                "points": [point["text"] for point in p["points"]],
            }
            for p in load(art_dir / "paintings.json")
        },
        "plan": [{k: w[k] for k in ("name", "exercise", "check")} for w in load(art_dir / "plan.json")],
        "processes": {
            pr["id"]: {
                "name": pr["name"],
                "text": pr["text"],
                "time": pr["time"],
                "steps": [{"title": s["title"], "text": s["text"]} for s in pr["steps"]],
            }
            for pr in load(art_dir / "processes.json")
        },
        "words": {w["term"]: {"term": w["term"], "text": w["text"]} for w in load(art_dir / "words.json")},
    }


def english_consoles():
    items = {}
    for c in load(ROOT / "data/consoles.json"):
        entry = {"tagline": c["tagline"], "text": c["text"]}
        if c.get("alsoCalled"):
            entry["alsoCalled"] = c["alsoCalled"]
        if c.get("price"):
            entry["price"] = c["price"]
        if c.get("discontinued"):
            entry["discontinued"] = c["discontinued"]
        if c.get("sold", {}).get("note"):
            entry["soldNote"] = c["sold"]["note"]
        if c.get("photo", {}).get("caption"):
            entry["photoCaption"] = c["photo"]["caption"]
        if c.get("specs"):
            entry["specs"] = c["specs"]
        if c.get("models"):
            notes = {m["name"]: m["note"] for m in c["models"] if m.get("note")}
            if notes:
                entry["models"] = notes
        if c.get("controller"):
            entry["controller"] = c["controller"]["text"]
        if c.get("games"):
            entry["games"] = [g["text"] for g in c["games"]]
        if lim := c.get("limits"):
            entry["limits"] = {
                "around": lim["around"],
                "memory": [{"at": m["at"], "holds": m["holds"]} for m in lim["memory"]],
                "bus": lim["bus"],
                "tools": lim["tools"],
                "claims": lim["claims"],
            }
        items[c["slug"]] = entry
    return {"shelves": CONSOLE_SHELVES, "items": items}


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


def usable_case_story(story, english):
    for key in ("title", "tldr", "facts", "steps", "copy", "avoid"):
        if key not in story:
            return f"missing {key}"
    if len(story["facts"]) != len(english["facts"]):
        return "wrong facts length"
    if len(story["steps"]) != len(english["steps"]):
        return "wrong steps length"
    if len(story.get("tried", [])) != len(english.get("tried", [])):
        return "wrong tried length"
    if len(story.get("quotes", [])) != len(english.get("quotes", [])):
        return "wrong quotes length"
    return None


def usable_launch(launch, english):
    for key in ("genre", "title", "strategy", "takeaway", "wishlists", "setup", "tldr", "story", "channels", "misses", "luck", "copy"):
        if key not in launch:
            return f"missing {key}"
    if len(launch["setup"]) != len(english["setup"]):
        return "wrong setup length"
    if len(launch["story"]) != len(english["story"]):
        return "wrong story length"
    if len(launch["channels"]) != len(english["channels"]):
        return "wrong channels length"
    if len(launch["misses"]) != len(english["misses"]):
        return "wrong misses length"
    if len(launch.get("quotes", [])) != len(english.get("quotes", [])):
        return "wrong quotes length"
    return None


class Source:
    """The English text, in the pieces that are translated on their own."""

    def __init__(self):
        self.lessons = english_lessons()
        self.interface = load(HOME / "en/interface.json")
        self.cases = {case["title"]: case["takeaway"] for case in load(ROOT / "data/cases.json")}
        self.cases_full = {
            case["title"]: {
                k: case[k]
                for k in ("takeaway", "title", "searchTitle", "problem", "tradeoff")
                if case.get(k)
            }
            for case in load(ROOT / "data/cases.json")
        }
        curriculum = load(ROOT / "data/chapters.json")
        self.chapters = {
            key: chapter["title"] for stage in curriculum for key, chapter in stage["chapters"].items()
        }
        shelves = load(ROOT / "data/paths.json")
        self.paths = {shelf["name"]: shelf["name"] for shelf in shelves}
        self.paths |= {key: [path["name"], path["pitch"]] for shelf in shelves for key, path in shelf["paths"].items()}
        self.stages = {
            "stages": {stage["name"]: [stage["name"], stage["pitch"]] for stage in curriculum},
            "chapterDescriptions": {key: chapter["description"] for stage in curriculum for key, chapter in stage["chapters"].items()},
            "pathDetails": {
                key: {"description": path["description"], "terms": path.get("terms", [])}
                for shelf in shelves
                for key, path in shelf["paths"].items()
            },
        }
        self.roadmap = [
            {"title": track["title"], "items": [{"title": it["title"], "text": it["text"]} for it in track["items"]]}
            for track in load(ROOT / "data/roadmap.json")
        ]
        self.symptoms = {
            s["slug"]: {"name": s["name"], "question": s["question"], "check": s["check"]}
            for s in load(ROOT / "data/symptoms.json")
        }
        self.builds = english_builds()
        self.art = english_art()
        self.books = {k: v["blurb"] for k, v in load(ROOT / "data/library.json").items() if v.get("blurb")}
        self.people = {p["slug"]: {"role": p["role"], "bio": p["bio"]} for p in load(ROOT / "data/people.json")}
        self.consoles = english_consoles()
        self.case_stories = english_case_stories()
        self.launches = english_launches()
        self.deep_dives = {p.stem: p.read_text(encoding="utf-8") for p in sorted((ROOT / "data/lessons").glob("*.md"))}

        days = load(ROOT / "data/daily.json")["days"]
        self.daily = {day["game"]: {"about": day["about"], "by": day["by"], "secrets": [secret["text"] for secret in day["secrets"]]} for day in days}
        self.techniques = {secret["technique"]: secret["technique"] for day in days for secret in day["secrets"]}

    def prints(self, name, own):
        """The fingerprint a translated file should hold: one for a lesson, one per entry for the other files."""
        if name.startswith("lessons/"):
            return fingerprint(self.lessons[name.removeprefix("lessons/")])
        if name.startswith("case-stories/"):
            return fingerprint(self.case_stories[name.removeprefix("case-stories/")])
        if name.startswith("launches/"):
            return fingerprint(self.launches[name.removeprefix("launches/")])
        if name == "interface":
            return {f"{side}.{group}": fingerprint(words) for side in self.interface for group, words in self.interface[side].items()}
        if name in COLLECTIONS:
            return fingerprint(getattr(self, name))
        entries = {k: getattr(self, k) for k in ENTRIES}[name]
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
            if file:
                old += [f"{name}: {key}" for key, value in source.prints(name, file).items() if file.get("source", {}).get(key) != value]
        for name in COLLECTIONS:
            file = load(folder / f"{name}.json")
            texts[name] = file.get("text", {})
            if file and file.get("source") != source.prints(name, file):
                old.append(name)
        case_stories = {}
        if (folder / "case-stories").is_dir():
            for path in sorted((folder / "case-stories").glob("*.json")):
                slug, story = path.stem, load(path)
                if slug not in source.case_stories:
                    broken.append(f"case-stories/{slug} is not a case story")
                elif problem := usable_case_story(story, source.case_stories[slug]):
                    broken.append(f"case-stories/{slug} {problem}")
                else:
                    if story.get("source") != source.prints(f"case-stories/{slug}", story):
                        old.append(f"case-stories/{slug}")
                    case_stories[slug] = {k: v for k, v in story.items() if k != "source"}
        launches = {}
        if (folder / "launches").is_dir():
            for path in sorted((folder / "launches").glob("*.json")):
                slug, launch = path.stem, load(path)
                if slug not in source.launches:
                    broken.append(f"launches/{slug} is not a launch")
                elif problem := usable_launch(launch, source.launches[slug]):
                    broken.append(f"launches/{slug} {problem}")
                else:
                    if launch.get("source") != source.prints(f"launches/{slug}", launch):
                        old.append(f"launches/{slug}")
                    launches[slug] = {k: v for k, v in launch.items() if k != "source"}
        deep_dives = 0
        if (folder / "deep-dives").is_dir():
            deep_dives = sum(1 for p in (folder / "deep-dives").glob("*.md") if p.stem in source.deep_dives)
        for game, day in list(texts["daily"].items()):
            if problem := "is not a day of the Daily" if game not in source.daily else usable_day(day, source.daily[game]):
                broken.append(f"daily: {game} {problem}")
                del texts["daily"][game]
        partial += [f"daily: {game}" for game in source.daily if game not in texts["daily"]]
        partial += [f"paths: {key}" for key in source.paths if key not in texts["paths"]]
        partial += [f"techniques: {name}" for name in source.techniques if name not in texts["techniques"]]
        texts["games"] = load(folder / "games.json")
        texts["caseStories"] = case_stories
        texts["launches"] = launches
        old += [f"interface: {key}" for key, value in source.prints("interface", words).items() if words.get("source", {}).get(key) != value]
        result[language] = {"interface": interface, "lessons": lessons, **texts}
        report.append(
            f"{language}: {len(lessons)}/{len(source.lessons)} lessons, "
            f"{deep_dives}/{len(source.deep_dives)} deep dives, "
            f"{len(case_stories)}/{len(source.case_stories)} case stories, "
            f"{len(launches)}/{len(source.launches)} launches"
        )
        for label, items in (("out of date", old), ("not translated yet", partial), ("cannot be used", broken), ("words still in English", missing)):
            if items:
                preview = "; ".join(items[:20]) + (f" ... (+{len(items) - 20} more)" if len(items) > 20 else "")
                report.append(f"  {label} ({len(items)}): {preview}")
    return result, report


def stamp_one(source, language, part):
    path = HOME / language / f"{part}.json"
    own = load(path)
    assert own, f"No file {path.relative_to(ROOT)}"
    own.pop("source", None)
    path.write_text(json.dumps({"source": source.prints(part, own), **own}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def stamp(names):
    source = Source()
    for name in names:
        language, _, part = name.partition("/")
        if part == "all":
            folder = HOME / language
            for single in ("interface", *ENTRIES, *COLLECTIONS):
                if (folder / f"{single}.json").exists():
                    stamp_one(source, language, single)
            for sub in ("lessons", "case-stories", "launches"):
                sub_dir = folder / sub
                if sub_dir.is_dir():
                    for p in sorted(sub_dir.glob("*.json")):
                        stamp_one(source, language, f"{sub}/{p.stem}")
        else:
            stamp_one(source, language, part)


def show(names):
    source = Source()
    for target in names:
        if target in source.lessons:
            print(json.dumps(source.lessons[target], ensure_ascii=False, indent=2))
        elif target == "cases":
            print(json.dumps(source.cases_full, ensure_ascii=False, indent=2))
        elif target.startswith("case-stories/"):
            print(json.dumps(source.case_stories[target.removeprefix("case-stories/")], ensure_ascii=False, indent=2))
        elif target.startswith("launches/"):
            print(json.dumps(source.launches[target.removeprefix("launches/")], ensure_ascii=False, indent=2))
        elif hasattr(source, target):
            print(json.dumps(getattr(source, target), ensure_ascii=False, indent=2))
        else:
            sys.exit(f"Unknown target: {target}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    command, names = (sys.argv[1:2] or ["check"])[0], sys.argv[2:]
    if command == "stamp" and names:
        stamp(names)
    elif command == "show" and names:
        show(names)
    elif command == "check":
        print("\n".join(compile_translations()[1]))
    else:
        sys.exit(__doc__)
