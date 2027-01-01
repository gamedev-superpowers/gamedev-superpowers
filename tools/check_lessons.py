"""Find the mistakes in the lessons that somebody who learns from them would meet. tools/build.py runs this first.

Usage: python tools/check_lessons.py    Prints every problem at once, each with what to do about it. Takes seconds

It reads data/ and the demos, and writes nothing. data/README.md explains the rules. What a script cannot see is
whether an answer agrees with its lesson and whether a source says what the lesson claims: read those yourself.
"""
import json
import re
import sys
from collections import Counter

from content import DATA, LEVELS, ROOT, demos, load, prefetch, read

FILES = ("human", "agent", "refs", "questions")
HUMAN = ("name", "title", "level", "tagline", "text", "sections", "related")
AGENT = ("prompt", "symptoms", "engines", "vr", "avoid", "verify")
MARK = re.compile(r"==([^=\n]+?)==")
CODE = re.compile(r"```.*?```|`[^`\n]+`", re.S)
# "one-scene" belongs to the pages of the consoles, which draw it themselves.
DEMOS_WITHOUT_LESSON = {"one-scene"}
# Where the site and the plugin speak about themselves. A lesson may well say "7,319 demos" about Steam.
ABOUT_US = ("README.md", "data/chapters.json", "data/paths.json", "data/roadmap.json", "data/translations/en/interface.json",
            "data/gamedev/SKILL.md", ".claude-plugin/plugin.json", ".codex-plugin/plugin.json")
TYPED_COUNT = re.compile(r"\b\d[\d,]*\+? (?:\w+ )?(?:lessons|demos|case studies|courses|learning paths)\b")


def check_marks(text):
    marks = MARK.findall(text)
    if not 3 <= len(marks) <= 6:
        yield f"'text' marks {len(marks)} places with ==double equals==. Mark 3 to 6, so that the marks alone tell the lesson"
    for mark in marks:
        if len(mark.split()) > 9:
            yield f"the mark =={mark}== is {len(mark.split())} words long. Mark at most 9"
    plain = CODE.sub("", text)
    if "==" in MARK.sub("", plain):
        yield "'text' has a == without its partner, and readers would see it"
    if any(MARK.search(code) for code in CODE.findall(text)) or re.search(r"^#.*==|\[[^\]\n]*==[^\]\n]*\]\(", plain, re.M):
        yield "'text' has a mark inside code, a heading or a link. Move it into a sentence"


def check_related(slug, related, slugs):
    for entry in related:
        if not isinstance(entry, list) or len(entry) != 2:
            yield f"'related' holds {json.dumps(entry)}, and the site skips it. Write [\"slug\", \"Name of the lesson\"]"
        elif entry[0] not in slugs:
            yield f"'related' names {entry[0]!r}, and no lesson has that slug"
        elif entry[0] == slug:
            yield "'related' names the lesson itself"
    names = [entry[0] for entry in related if isinstance(entry, list)]
    if twice := sorted(name for name, count in Counter(names).items() if count > 1):
        yield f"'related' names {', '.join(twice)} twice"


def check_refs(refs):
    if not refs:
        yield "refs.json has no source. Every claim needs one that a reader can open"
        return
    if (first := sum(bool(ref.get("first")) for ref in refs)) != 1:
        yield f"{first} sources have \"first\": true. Mark exactly one, the one to open first"
    for ref in refs:
        name = ref.get("title") or ref.get("source") or ref.get("book") or json.dumps(ref)
        if not (ref.get("why") or "").strip():
            yield f"the source {name!r} needs a 'why': what it is worth to this lesson"
        if not {"source", "book"} & set(ref) and not (ref.get("title") and (ref.get("url") or ref.get("doi"))):
            yield f"the source {name!r} needs a 'title' and a 'url'"


def check_questions(quiz):
    bank = [quiz, *quiz.get("practice", [])]
    for item in bank:
        name = f"the question {item.get('question', '')[:60]!r}"
        answers = [answer.strip() for answer in item.get("answers", [])]
        if not (item.get("question") or "").strip() or not (item.get("why") or "").strip():
            yield f"{name} needs a 'question' and a 'why'"
        if len(answers) != 3 or not all(answers) or len(set(answers)) != 3:
            yield f"{name} needs three different 'answers', with the right one first"
    if len({item.get("question") for item in bank}) != len(bank):
        yield "questions.json asks the same question twice"


def check_lesson(slug, human, agent, refs, quiz, slugs):
    for name, record, fields in (("human.json", human, HUMAN), ("agent.json", agent, AGENT)):
        if missing := [field for field in fields if not record.get(field)]:
            yield f"{name} needs {', '.join(missing)}"
    if human.get("level") and human["level"] not in LEVELS:
        yield f"the level {human['level']!r} is none of {', '.join(LEVELS)}"
    if len(human.get("title") or "") > 60:
        yield f"the title has {len(human['title'])} characters, and search engines cut it after 60"
    if missing := [engine for engine in ("unity", "unreal", "godot") if not (agent.get("engines") or {}).get(engine)]:
        yield f"'engines' in agent.json needs {', '.join(missing)}"
    yield from check_marks(human.get("text") or "")
    yield from check_related(slug, human.get("related") or [], slugs)
    for title, body in human.get("sections") or []:
        if body.count("```") % 2:
            yield f"the section {title!r} opens a block of code with ``` and never closes it"
    if human.get("brain") and not human["brain"].get("source"):
        yield "'brain' needs a 'source'"
    yield from check_refs(refs)
    yield from check_questions(quiz)


def check_demos(slugs):
    found = demos()
    tested = set(re.findall(r"demos/([\w-]+\.js)", read(ROOT / "tools/demo-test.html")))
    posters = {path.stem for path in (ROOT / "web/public/posters").glob("*.webp")}
    for slug in sorted(slugs - set(found)):
        yield f"{slug}: no demo. Add Demo.define('{slug}', ...) to a script in web/public/handbook/demos"
    for slug in sorted(set(found) - slugs - DEMOS_WITHOUT_LESSON):
        yield f"web/public/handbook/demos/{found[slug][0][0]}: the demo {slug!r} has no lesson in data/chapters.json"
    for script in sorted({script for made in found.values() for script, _ in made} - tested):
        yield f"tools/demo-test.html does not list demos/{script}, so nothing tests its demos"
    for slug in sorted(slugs & set(found) - posters):
        yield f"{slug}: no picture of its demo. Run python tools/posters.py --only {slug}"


def check_long_reads(slugs):
    for path in sorted((DATA / "lessons").glob("*.md")):
        if path.stem not in slugs:
            yield f"data/lessons/{path.name}: no lesson has this slug"
        if read(path).count("```") % 2:
            yield f"data/lessons/{path.name}: a block of code opens with ``` and never closes"


def problems():
    """Every problem as one line: where it is, what is wrong and what to do."""
    prefetch("data/chapters/*/*.json", "data/lessons/*.md", "web/public/handbook/demos/*.js")
    chapters = {key: chapter for stage in load(DATA / "chapters.json") for key, chapter in stage["chapters"].items()}
    placed = Counter(slug for chapter in chapters.values() for slug in chapter["lessons"])
    slugs, titles = set(placed), {}
    found = [f"data/chapters.json names {slug} {count} times. A lesson belongs to one chapter" for slug, count in placed.items() if count > 1]
    for folder in sorted(path.name for path in (DATA / "chapters").iterdir() if path.is_dir()):
        if folder not in chapters:
            found.append(f"data/chapters/{folder}: data/chapters.json has no such chapter, so nobody can read its lessons")
    for key, chapter in chapters.items():
        folder = DATA / "chapters" / key
        if gone := [f"{name}.json" for name in FILES if not (folder / f"{name}.json").exists()]:
            found.append(f"data/chapters/{key}: no {', '.join(gone)}")
            continue
        listed = load(folder / "human.json")
        human, agent, refs, questions = {lesson["slug"]: lesson for lesson in listed}, *(load(folder / f"{name}.json") for name in FILES[1:])
        if len(human) != len(listed):
            found.append(f"data/chapters/{key}/human.json has a slug twice")
        whole = set(chapter["lessons"])
        for name, entries in zip(FILES, (human, agent, refs, questions)):
            found += [f"data/chapters/{key}/{name}.json: no entry for {slug}, which data/chapters.json lists" for slug in chapter["lessons"] if slug not in entries]
            found += [f"data/chapters/{key}/{name}.json: {slug} is not in this chapter of data/chapters.json" for slug in sorted(set(entries) - set(chapter["lessons"]))]
            whole &= set(entries)
        for slug in (slug for slug in chapter["lessons"] if slug in whole):
            found += [f"{key}/{slug}: {problem}" for problem in check_lesson(slug, human[slug], agent[slug], refs[slug], questions[slug], slugs)]
            title = human[slug].get("title")
            if title and titles.setdefault(title, slug) != slug:
                found.append(f"{key}/{slug}: {titles[title]} has the same title, {title!r}")
    found += [*check_demos(slugs), *check_long_reads(slugs)]
    for name in ABOUT_US:
        for count in TYPED_COUNT.findall(read(ROOT / name)):
            found.append(f"{name}: {count!r} is wrong within a week. Say it without the number")
    return found


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    listed = problems()
    print("\n".join(listed) or "The lessons are complete")
    sys.exit(bool(listed))
