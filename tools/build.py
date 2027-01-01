"""Compile chapter-organized human, agent, refs, questions, library, sources, cases, and people records
into the build-time relational graph (web/src/generated/handbook.json), and the public
Markdown export (web/public/gamedev-superpowers.md).

Usage: python tools/build.py"""
import datetime
import importlib.util
import json
import re
import subprocess
import unicodedata
from collections import Counter
from pathlib import Path

from translations import compile_translations

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "data"
CHAPTERS_DIR = D / "chapters"

FREE_BOOK_RE = re.compile(
    r"gameprogrammingpatterns\.com|developer\.nvidia\.com/gpugems|pbr-book\.org|learnopengl\.com|"
    r"natureofcode\.com|redblobgames|gafferongames|raytracing\.github\.io|thebookofshaders\.com",
    re.I,
)


def unique_keys(pairs):
    record = dict(pairs)
    assert len(record) == len(pairs), f"Doubled key: {sorted(k for k, n in Counter(k for k, _ in pairs).items() if n > 1)}"
    return record


def load(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)


def addresses(r):
    """A source's DOI and URL, without the differences that still lead to the same page."""
    found = set()
    for a in filter(None, (r.get("doi"), r.get("url"))):
        a = re.sub(r"^(https?://)?(www\.)?((dx\.)?doi\.org/)?", "", a.strip()).rstrip("/")
        found.add(a.lower() if a.startswith("10.") else a)
    return found


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:64]


def first_sentences(text, longest=330):
    """As many whole sentences as fit, and at least one."""
    first, *rest = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", text)
    for sentence in rest:
        if len(first) + len(sentence) > longest:
            break
        first += f" {sentence}"
    return first


def normalize_book_key(title):
    return re.sub(r"\(.*?\)|[^a-z0-9]", "", title.lower())[:36]


curriculum = load(D / "chapters.json")
library = load(D / "library.json")
# Sources that two or more lessons cite. A lesson cites one as {"source": id} and adds what is about it.
sources = load(D / "sources.json")
LESSON_FIELDS = ("where", "why", "first", "facts")
FAMILY_FIELDS = ("kind", "title", "by", "year", "venue", "url", "check")
cited, written = set(), []


def resolve(r, slug, place):
    """A lesson's source as a whole record, whether it is cited by id or written out."""
    if "book" in r:
        b = library[r["book"]]
        return {
            "kind": "book",
            "title": b["title"],
            "by": b["by"],
            "year": b["year"],
            "venue": f'{b["publisher"]}' + (f', ISBN {b["isbn"]}' if b.get("isbn") else ""),
            "url": r.get("url", b["url"]),
            "bookId": r["book"],
            **{k: v for k, v in r.items() if k in LESSON_FIELDS},
        }
    if "source" not in r:
        written.append((slug, place, r))
        return dict(r)
    sid = r["source"]
    assert sid in sources, f"{place}: no source {sid!r} in data/sources.json"
    extra = set(r) - {"source", *LESSON_FIELDS}
    assert not extra, f"{place}: {sorted(extra)} belong in data/sources.json, under {sid!r}"
    cited.add(sid)
    return {**sources[sid], **{k: v for k, v in r.items() if k != "source"}}


def complete(r):
    if r.get("doi") and not r.get("url"):
        r["url"] = "https://doi.org/" + r["doi"]
    r["check"] = status(r.get("doi") or r.get("url"))
    return r
verif_path = D / "verification.json"
verif = load(verif_path) if verif_path.exists() else {}


def status(key):
    v = verif.get(key)
    if not v:
        return "unchecked"
    if v["ok"]:
        return "doi" if v["how"] == "crossref" else "link"
    return "blocked" if v.get("blocked") or v.get("status") in (429, 503) else "broken"


LEVELS = ("intro", "core", "deep")
chapters, stages, concepts, questions = {}, [], [], {}
seen_slugs = set()
titles = set()

for stage in curriculum:
    stages.append({"name": stage["name"], "pitch": stage["pitch"], "ids": list(stage["chapters"])})
    for key, chapter in stage["chapters"].items():
        assert key not in chapters and chapter["lessons"], key
        chapters[key] = [chapter["title"], chapter["description"]]
        ch_dir = CHAPTERS_DIR / key
        assert ch_dir.is_dir(), f"Missing chapter folder: {ch_dir}"

        human_list = load(ch_dir / "human.json")
        agent_map = load(ch_dir / "agent.json")
        refs_map = load(ch_dir / "refs.json")
        q_map = load(ch_dir / "questions.json")

        human_by_slug = {item["slug"]: item for item in human_list}
        assert len(human_by_slug) == len(human_list), f"Duplicate slug in {ch_dir / 'human.json'}"

        for index, slug in enumerate(chapter["lessons"], 1):
            assert slug not in seen_slugs, f"Duplicate lesson slug across chapters: {slug}"
            assert slug in human_by_slug, f"{ch_dir / 'human.json'} missing lesson: {slug}"
            assert slug in agent_map, f"{ch_dir / 'agent.json'} missing lesson: {slug}"
            assert slug in refs_map, f"{ch_dir / 'refs.json'} missing lesson: {slug}"
            assert slug in q_map, f"{ch_dir / 'questions.json'} missing lesson: {slug}"
            seen_slugs.add(slug)

            h = dict(human_by_slug.pop(slug))
            a = agent_map[slug]
            raw_refs = refs_map[slug]

            refs = [complete(resolve(r, slug, f"{key}/refs.json {slug}")) for r in raw_refs]
            refs.sort(key=lambda r: not r.get("first"))

            assert h.get("title"), f"{slug}: human.json needs a 'title', what a search engine shows"
            assert len(h["title"]) <= 60, f"{slug}: the title has {len(h['title'])} characters, and search engines cut it after 60"
            assert h["title"] not in titles, f"{slug}: another lesson has the title {h['title']!r}"
            titles.add(h["title"])

            tagline = h["tagline"][0].upper() + h["tagline"][1:]
            h["tagline"] = tagline if ". " in tagline else tagline.rstrip(".")

            if h.get("brain"):
                src = resolve(h["brain"]["source"], slug, f"{key}/human.json {slug} brain")
                h["brain"] = {**h["brain"], "source": complete(src)}

            assert {"unity", "unreal", "godot"} <= set(a["engines"]) <= {"unity", "unreal", "godot", "web"}, f"{slug}: engines needs unity, unreal and godot, and may have web"
            concept = {
                **h,
                "prompt": a["prompt"],
                "category_id": key,
                "category": chapter["title"],
                "position": f"{len(chapters)}.{index}",
                "refs": refs,
                "symptoms": a["symptoms"],
                "engines": a["engines"],
                "vr": a["vr"],
                "avoid": a.get("avoid", ""),
                "verify": a.get("verify", ""),
                "terms": a.get("terms", []),
            }
            # Optional agent fields: every lever behind the result, and what a shipped version
            # does that a first working one leaves out. The bar must name a source of this lesson.
            if a.get("levers"):
                concept["levers"] = a["levers"]
            if a.get("bar"):
                bar = dict(a["bar"])
                assert not set(bar) - {"shipped", "tells", "cost", "source"}, f"{slug}: unknown bar keys {sorted(bar)}"
                assert bar.get("shipped") and bar.get("source"), f"{slug}: a bar needs 'shipped' and 'source'"
                assert isinstance(bar["shipped"], str), f"{slug}: 'shipped' is written as sentences, not a list"
                assert isinstance(bar.get("tells", []), list), f"{slug}: 'tells' is a list with one sign in each entry"
                source = next((r for r in refs if r["title"] == bar["source"]), None)
                assert source, f"{slug}: bar source is not the title of one of its references: {bar['source']}"
                bar["source"] = {"title": source["title"], "url": source["url"]}
                concept["bar"] = bar
            concepts.append(concept)
            questions[slug] = q_map[slug]

        assert not human_by_slug, f"Unused lessons in {ch_dir / 'human.json'}: {list(human_by_slug)}"
        levels = [LEVELS.index(concept["level"]) for concept in concepts[-len(chapter["lessons"]):]]
        assert levels[0] == 0, f"data/chapters.json: {key} opens with a lesson that is not 'intro'"
        for before, after, slug in zip(levels, levels[1:], chapter["lessons"][1:]):
            assert before <= after, f"data/chapters.json: {key} gets easier again at {slug}"

# Resolve technique family cross-references (a row's src may point at any ref title across concepts)
by_title = {r["title"]: r for c in concepts for r in c["refs"]}
for c in concepts:
    f = c.get("family")
    if not f:
        continue
    for row in f["rows"]:
        src = row.get("src")
        place = f"family {c['slug']}/{row['name']}"
        if src and "ref" in src:
            assert src["ref"] in by_title, f"{place}: no ref titled {src['ref']!r}"
            row["src"] = {k: by_title[src["ref"]][k] for k in FAMILY_FIELDS if k in by_title[src["ref"]]}
        elif src:
            row["src"] = complete(resolve(src, c["slug"], place))

# One address, one place: a second lesson that writes it out would let the copies drift apart
holder, problems = {}, []
for bid, b in library.items():
    holder.update({a: f'{{"book": "{bid}"}}' for a in addresses(b)})
for sid, r in sources.items():
    for a in addresses(r):
        if a in holder:
            problems.append(f"data/sources.json {sid}: {a} is already {holder[a]}")
        holder[a] = f'{{"source": "{sid}"}}'
writers = {}
for slug, place, r in written:
    for a in addresses(r):
        if a in holder:
            problems.append(f"{place}: {a} is written out. Cite it as {holder[a]}")
        elif writers.setdefault(a, slug) != slug:
            problems.append(f"{place}: {a} is also written out in {writers[a]}. "
                            "Move it to data/sources.json and cite it by id in both")
problems += [f"data/sources.json {sid}: no lesson cites it" for sid in sorted(set(sources) - cited)]
assert not problems, "\n".join(sorted(set(problems)))

# Library book citations
for bid, b in library.items():
    b["id"] = bid
    b["cited"] = [c["slug"] for c in concepts if any(r.get("bookId") == bid for r in c["refs"])]

# Shipped-game case studies
cases_path = D / "cases.json"
cases = load(cases_path) if cases_path.exists() else []
slugs = {c["slug"] for c in concepts}
for k in cases:
    k["concepts"] = [s for s in k["concepts"] if s in slugs]
    k["check"] = status(k.get("doi") or k.get("url"))

# Cartridge label and plastic, one color for each talk about the same game
covers = load(D / "covers.json")
talks = {}
for k in cases:
    talk = talks[k["game"]] = talks.get(k["game"], -1) + 1
    if cover := covers.get(k["game"]):
        shells = cover["shells"]
        k["cartridge"] = {"cover": cover["slug"], "shell": shells[talk % len(shells)]}

# The long story of a case study, one file per case, named after the address of its page
def case_slug(title):
    """The same rule as caseSlug() in web/src/lib/handbook.ts."""
    title = re.sub("[\u0300-\u036f'’‘\"“”]", "", unicodedata.normalize("NFKD", title.lower()))
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", title))


case_pages = {case_slug(k["title"]): k for k in cases}
# CI checks a pull request without the clips on disk, but git still knows them.
clips = set(subprocess.run(["git", "ls-files", "web/public/footage"], cwd=ROOT, capture_output=True, text=True).stdout.splitlines())
for path in sorted((D / "cases").glob("*.json")):
    where = f"data/cases/{path.name}"
    assert path.stem in case_pages, f"{where}: no case in data/cases.json has this address"
    story = load(path)
    steps = story["steps"]
    cited = re.findall(r"\[\[(\w+)\]\]", " ".join(p for step in steps for p in step["text"]))
    cited += [row[3] for row in story["facts"]]
    cited += [row["source"] for key in ("tried", "quotes") for row in story.get(key, [])]
    cited += [step["watch"][0] for step in steps if "watch" in step]
    known = [source["id"] for source in story["sources"]]
    assert len(set(known)) == len(known), f"{where}: two sources share an id"
    assert set(cited) == set(known), f"{where}: cited but not listed, or listed but never cited: {set(cited) ^ set(known)}"
    assert sum(bool(source.get("first")) for source in story["sources"]) == 1, f"{where}: mark one source as first"
    assert not (unknown := {step[key] for step in steps for key in ("lesson", "read") if key in step} - slugs), f"{where}: unknown lessons {unknown}"
    assert len(story.get("searchTitle", story["title"])) <= 60, f"{where}: searchTitle is over 60 characters"
    links = {source["id"]: source["url"] for source in story["sources"]}
    for number, step in enumerate(steps, 1):
        if "watch" in step:
            assert "youtu" in links[step["watch"][0]], f"{where}: step {number} plays a source that is not on YouTube"
        if "clip" in step:
            clip = f"web/public/footage/{path.stem}/{number}.mp4"
            assert clip in clips or (ROOT / clip).exists(), f"{where}: run python tools/footage.py --only {path.stem} for step {number}"
    for source in story["sources"]:
        source["check"] = status(source["url"])
    case_pages[path.stem]["story"] = story

# How games found their players, one file per game, named after its slug
launches = []
for path in sorted((D / "launches").glob("*.json")):
    launch = {"slug": path.stem, **load(path)}
    where = f"data/launches/{path.name}"
    told = [p for part in launch["story"] for p in part["text"]] + [row[2] for row in launch.get("setup", []) if len(row) > 2]
    cited = re.findall(r"\[\[(\w+)\]\]", " ".join(told))
    cited += [row[3] for row in launch.get("setup", []) if len(row) > 2]
    cited += [row["source"] for key in ("channels", "misses", "quotes") for row in launch.get(key, [])]
    cited += [point[2] for point in launch["wishlists"]["points"]]
    known = [source["id"] for source in launch["sources"]]
    assert len(set(known)) == len(known), f"{where}: two sources share an id"
    assert set(cited) == set(known), f"{where}: cited but not listed, or listed but never cited: {set(cited) ^ set(known)}"
    assert set(launch["lessons"]) <= slugs, f"{where}: unknown lesson in {launch['lessons']}"
    dates = [point[0] for point in launch["wishlists"]["points"]]
    assert dates == sorted(dates), f"{where}: the wishlist points are not in order"
    assert launch["game"] in covers, f"{where}: name the cover in data/covers.json"
    cover = covers[launch["game"]]
    launch["cartridge"] = {"cover": cover["slug"], "shell": cover["shells"][0]}
    for source in launch["sources"]:
        source["check"] = status(source["url"])
    launches.append(launch)

for k in cases + launches:
    assert len(k.get("searchTitle", "")) <= 60, f"{k['title']}: searchTitle is over 60 characters"

# The Art page reads data/art/ itself. Every lesson it sends people to has to exist
def art_lessons(node):
    """Yield every lesson slug named under a "lesson" or "lessons" key."""
    if isinstance(node, list):
        for item in node:
            yield from art_lessons(item)
    elif isinstance(node, dict):
        for key, value in node.items():
            if key in ("lesson", "lessons"):
                yield from value if isinstance(value, list) else [value]
            else:
                yield from art_lessons(value)


for path in sorted((D / "art").glob("*.json")):
    unknown = {slug for slug in art_lessons(load(path)) if slug} - slugs
    assert not unknown, f"data/art/{path.name}: unknown lessons {sorted(unknown)}"
chapter_of = {c["slug"]: c["category_id"] for c in concepts}
for topic in load(D / "art/topics.json"):
    place = f"data/art/topics.json: {topic['id']}"
    assert set(topic["chapters"]) <= set(chapters), f"{place} names a chapter that does not exist"
    twice = [slug for slug in topic.get("lessons", []) if chapter_of[slug] in topic["chapters"]]
    assert not twice, f"{place} has {twice} through its chapter already"

# Consoles, each with the credit its photo has to show
consoles = load(D / "consoles.json")
photos = load(D / "console-photos.json")
console_slugs = {c["slug"] for c in consoles}
assert len(console_slugs) == len(consoles), "Duplicate console slug in data/consoles.json"


def photo_credit(key, where):
    photo = photos.get(key, {})
    assert photo.get("license"), f"{where}: no photo. Name one in data/console-photos.json and run tools/consoles.py"
    assert (ROOT / f"web/src/assets/consoles/{key}.webp").exists(), f"{where}: run tools/consoles.py"
    return {k: photo[k] for k in ("caption", "author", "license", "licenseUrl", "page") if k in photo}


model_photos = set()
case_titles = {k["title"] for k in cases}
console_sources = []
# Boards and computers share the pages with consoles and belong to no generation
CONSOLE_KINDS = ("home", "handheld", "hybrid")
hosts = {c["slug"] for c in consoles if c.get("kind") in CONSOLE_KINDS}
for c in consoles:
    where = f"data/consoles.json: {c['slug']}"
    for field in ("name", "maker", "tagline", "text", "released", "specs", "lessons", "refs"):
        assert c.get(field), f"{where} missing {field}"
    assert c["kind"] in (*CONSOLE_KINDS, "addon", "arcade", "computer"), f"{where}: unknown kind {c['kind']}"
    if c["kind"] in ("arcade", "computer"):
        assert "generation" not in c, f"{where}: only a console or an add-on has a generation"
    else:
        assert c.get("generation"), f"{where} missing generation"
    if c["kind"] == "arcade":
        assert "price" not in c, f"{where}: an arcade board has no launch price"
    if c["kind"] == "addon":
        assert c.get("plugsInto") in hosts, f"{where}: plugsInto has to name the console the add-on plugs into"
    else:
        assert "plugsInto" not in c, f"{where}: only an add-on has plugsInto"
    assert not set(c["lessons"]) - slugs, f"{where}: unknown lessons {set(c['lessons']) - slugs}"
    assert any("wikipedia.org" not in r["url"] for r in c["refs"]), f"{where}: add a source besides Wikipedia"
    c["photo"] = photo_credit(c["slug"], where)
    for m in c.get("models", []):
        if key := m.get("photo"):
            assert key not in console_slugs | model_photos, f"{where}: the photo name {key} is already used"
            model_photos.add(key)
            m["photo"] = {"slug": key, **photo_credit(key, f"{where} {m['name']}")}
    controller, games, limits = c.get("controller"), c.get("games", []), c.get("limits")
    sources = [*c["refs"]]
    if controller:
        assert all(controller.get(f) for f in ("text", "lessons", "refs")), f"{where}: controller needs text, lessons and refs"
        assert not set(controller["lessons"]) - slugs, f"{where}: unknown lessons {set(controller['lessons']) - slugs}"
        sources += controller["refs"]
    for g in games:
        assert all(g.get(f) for f in ("game", "year", "text", "source")), f"{where}: a game needs game, year, text and source"
        assert g.get("lesson") is None or g["lesson"] in slugs, f"{where}: unknown lesson {g['lesson']}"
        assert g.get("case") is None or g["case"] in case_titles, f"{where}: unknown case {g['case']}"
        sources.append(g["source"])
    if limits:
        for field in ("around", "memory", "bus", "tools", "claims", "refs"):
            assert limits.get(field), f"{where}: limits missing {field}"
        assert all(row.get("at") and row.get("holds") for row in limits["memory"]), f"{where}: a memory row needs at and holds"
        sources += limits["refs"]
    for r in sources:
        assert r.get("title") and r.get("url"), f"{where}: a source needs a title and url"
        r["check"] = status(r["url"])
        console_sources.append((c["name"], r))
consoles.sort(key=lambda c: min(r["date"] for r in c["released"]))
unused = set(photos) - console_slugs - model_photos
assert not unused, f"data/console-photos.json: no console or model names {sorted(unused)}"
for k in cases:
    assert k.get("console", "nes") in console_slugs, f"data/cases.json: {k['title']}: unknown console {k['console']}"

# Validate questions
assert slugs == set(questions), "Every lesson needs a question"
for slug, quiz in questions.items():
    bank = [quiz, *quiz.get("practice", [])]
    assert len({item["question"] for item in bank}) == len(bank), slug
    for item in bank:
        answers = item["answers"]
        assert item["question"].strip() and item["why"].strip(), slug
        assert len(answers) == len(set(answers)) == 3 and all(a.strip() for a in answers), slug

# Validate the Daily
daily = load(D / "daily.json")
daily_games = {row[0] for row in load(D / "daily-games.json")}
for day in daily["days"]:
    place = f"data/daily.json: {day['game']}"
    assert day["game"] in daily_games, f"{place}: missing from data/daily-games.json"
    assert (ROOT / f"web/public/covers/{day['cover']}.webp").exists(), f"{place}: no cover {day['cover']}"
    assert day.get("story") or day.get("wikipedia"), f"{place}: no source"
    assert len(day["secrets"]) == 5, f"{place}: needs five secrets"
    for secret in day["secrets"]:
        assert secret["lesson"] in slugs, f"{place}: unknown lesson {secret['lesson']}"
        assert secret["clip"] in daily["clips"], f"{place}: clip {secret['clip']} is not described under clips"
        assert (ROOT / f"web/public/daily/{secret['clip']}.mp4").exists(), f"{place}: run python tools/daily_clips.py --only {secret['clip']}"

# --- Canonical relational graph: People, Sources, Books ---
people_raw = load(D / "people.json") if (D / "people.json").exists() else []
assert len({p["slug"] for p in people_raw}) == len(people_raw), "Duplicate person slug in data/people.json"
person_matchers = []
for p in people_raw:
    for field in ("slug", "name", "discipline", "role", "knownFor", "bio"):
        assert p.get(field) and str(p[field]).strip(), f"data/people.json: {p.get('slug')} missing {field}"
    names = [p["name"], *p.get("aliases", [])]
    pat = re.compile(r"(?i)(?<![A-Za-z])(?:" + "|".join(re.escape(n) for n in names) + r")(?![A-Za-z])")
    person_matchers.append((p["slug"], pat))


def match_people(byline):
    if not byline:
        return []
    return [slug for slug, pat in person_matchers if pat.search(byline)]


# Canonical deduplicated Sources
sources_by_key = {}
for c in concepts:
    for r in c["refs"]:
        key = r.get("doi") or r["url"]
        row = sources_by_key.get(key)
        if not row:
            row = {
                "id": slugify(r["title"]),
                "key": key,
                **({"kind": r["kind"]} if r.get("kind") else {}),
                "title": r["title"],
                "url": r["url"],
                **({"by": r["by"]} if r.get("by") else {}),
                **({"year": r["year"]} if r.get("year") not in (None, "") else {}),
                **({"venue": r["venue"]} if r.get("venue") else {}),
                **({"why": r["why"]} if r.get("why") else {}),
                **({"where": r["where"]} if r.get("where") else {}),
                **({"doi": r["doi"]} if r.get("doi") else {}),
                **({"check": r["check"]} if r.get("check") else {}),
                **({"first": True} if r.get("first") else {}),
                "personSlugs": match_people(r.get("by")),
                "lessons": [],
            }
            sources_by_key[key] = row
        else:
            if r.get("first"):
                row["first"] = True
            for ps in match_people(r.get("by")):
                if ps not in row["personSlugs"]:
                    row["personSlugs"].append(ps)

        if not any(item["slug"] == c["slug"] for item in row["lessons"]):
            entry = {
                "slug": c["slug"],
                "name": c["name"],
                "chapterId": c["category_id"],
                **({"terms": c["terms"]} if c.get("terms") else {}),
                **({"first": True} if r.get("first") else {}),
                **({"where": r["where"]} if r.get("where") and r.get("where") != row.get("where") else {}),
                **({"why": r["why"]} if r.get("why") and r.get("why") != row.get("why") else {}),
            }
            row["lessons"].append(entry)

canonical_sources = sorted(sources_by_key.values(), key=lambda s: -len(s["lessons"]))

# Canonical merged Books (curated library + cited books)
concepts_by_slug = {c["slug"]: c for c in concepts}
books_index = {}
canonical_books = []


def make_book_link(slug, where=None):
    c = concepts_by_slug.get(slug)
    if not c:
        return None
    return {
        "slug": c["slug"],
        "name": c["name"],
        "chapterId": c["category_id"],
        **({"terms": c["terms"]} if c.get("terms") else {}),
        **({"where": where} if where else {}),
    }


def register_book(book):
    canonical_books.append(book)
    books_index[normalize_book_key(book["title"])] = book
    return book


sorted_library = sorted(library.values(), key=lambda b: -len(b["cited"]))
for item in sorted_library:
    linked = [lnk for s in item["cited"] if (lnk := make_book_link(s))]
    register_book({
        "key": item["url"],
        "title": item["title"],
        "url": item["url"],
        **({"by": item["by"]} if item.get("by") else {}),
        **({"year": item["year"]} if item.get("year") not in (None, "") else {}),
        **({"publisher": item["publisher"]} if item.get("publisher") else {}),
        **({"isbn": item["isbn"]} if item.get("isbn") else {}),
        **({"blurb": item["blurb"]} if item.get("blurb") else {}),
        "personSlugs": match_people(item.get("by")),
        "lessons": linked,
    })

for c in concepts:
    for r in c["refs"]:
        if r.get("kind") != "book":
            continue
        curated = library.get(r["bookId"]) if r.get("bookId") else None
        book = books_index.get(normalize_book_key(r["title"])) or (
            curated and books_index.get(normalize_book_key(curated["title"]))
        )
        if not book:
            book = register_book({
                "key": r["url"],
                "title": r["title"],
                "url": r["url"],
                **({"by": r["by"]} if r.get("by") else {}),
                **({"year": r["year"]} if r.get("year") not in (None, "") else {}),
                **({"publisher": r["venue"]} if r.get("venue") else {}),
                **({"blurb": r["why"]} if r.get("why") else {}),
                "personSlugs": match_people(r.get("by")),
                "lessons": [],
            })
        else:
            for ps in match_people(r.get("by")):
                if ps not in book["personSlugs"]:
                    book["personSlugs"].append(ps)
        existing_link = next((x for x in book["lessons"] if x["slug"] == c["slug"]), None)
        if existing_link:
            if r.get("where") and not existing_link.get("where"):
                existing_link["where"] = r["where"]
        else:
            added = make_book_link(c["slug"], r.get("where"))
            if added:
                book["lessons"].append(added)

for book in canonical_books:
    if FREE_BOOK_RE.search(book.get("url", "")) or re.search(r"free online|free to read", book.get("publisher", ""), re.I):
        book["free"] = True

canonical_books.sort(key=lambda b: -len(b["lessons"]))

# Attach personSlugs to cases & pre-compile Person profiles
lesson_order_idx = {c["slug"]: idx for idx, c in enumerate(concepts)}
for k in cases:
    k["personSlugs"] = match_people(k.get("by"))

for c in concepts:
    ps_set = []
    for r in c["refs"]:
        for ps in match_people(r.get("by")):
            if ps not in ps_set:
                ps_set.append(ps)
    for k in cases:
        if c["slug"] in k["concepts"]:
            for ps in k["personSlugs"]:
                if ps not in ps_set:
                    ps_set.append(ps)
    if ps_set:
        c["personSlugs"] = ps_set

canonical_people = []
for p in people_raw:
    pslug = p["slug"]
    book_keys = [b["key"] for b in canonical_books if pslug in b["personSlugs"]]
    book_url_set = set(book_keys)
    source_keys = [
        s["key"] for s in canonical_sources
        if pslug in s["personSlugs"] and not (s.get("kind") == "book" and s["url"] in book_url_set)
    ]
    case_indices = [idx for idx, k in enumerate(cases) if pslug in k["personSlugs"]]
    total_works = len(book_keys) + len(source_keys) + len(case_indices)
    assert total_works > 0, f"data/people.json: {pslug} matched no refs, books, or cases"

    lesson_set = set()
    for b in canonical_books:
        if pslug in b["personSlugs"]:
            lesson_set.update(l["slug"] for l in b["lessons"])
    for s in canonical_sources:
        if s["key"] in source_keys:
            lesson_set.update(l["slug"] for l in s["lessons"])
    for idx in case_indices:
        lesson_set.update(cases[idx]["concepts"])

    canonical_people.append({
        **p,
        "bookKeys": book_keys,
        "sourceKeys": source_keys,
        "caseIndices": case_indices,
        "lessonSlugs": sorted(lesson_set, key=lambda sl: lesson_order_idx.get(sl, 9999)),
        "totalWorks": total_works,
    })

canonical_people.sort(key=lambda p: (-len(p["lessonSlugs"]), -p["totalWorks"], p["name"]))

translations, translation_report = compile_translations()

path_shelves = load(D / "paths.json")
path_ids = [key for shelf in path_shelves for key in shelf["paths"]]
assert len(path_ids) == len(set(path_ids)), "data/paths.json: two paths have the same id"
for shelf in path_shelves:
    for key, path in shelf["paths"].items():
        place, slugs = f"data/paths.json: {key}", path["lessons"]
        unknown = [slug for slug in slugs if slug not in seen_slugs]
        assert not unknown, f"{place} names lessons that do not exist: {unknown}"
        assert len(slugs) == len(set(slugs)), f"{place} has a lesson twice"
        assert 10 <= len(slugs) <= 15, f"{place} has {len(slugs)} lessons, and a path has 10 to 15"
        assert path["cover"] in slugs, f"{place}: the cover is the demo of one of its lessons"
        assert all(other in path_ids and other != key for other in path["next"]), f"{place}: 'next' names a path that does not exist, or itself"
        assert (ROOT / f"web/public/paths/{key}.webp").exists(), f"{place} has no picture yet: python tools/posters.py --paths --only {key}"

data = {
    "stages": stages,
    "paths": path_shelves,
    "questions": questions,
    "chapters": chapters,
    "concepts": concepts,
    "cases": cases,
    "launches": launches,
    "library": sorted_library,
    "sources": canonical_sources,
    "books": canonical_books,
    "people": canonical_people,
    "consoles": consoles,
    "languages": list(translations.keys()),
    "built": datetime.date.today().isoformat(),
}

out_dir = ROOT / "web/src/generated"
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / "handbook.json").write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8")
# The page of the plugin runs the plugin's own search, so its words and its index come from the plugin.
skill = ROOT / "skills/gamedev"
spec = importlib.util.spec_from_file_location("find", ROOT / "data/gamedev/find.py")
find = importlib.util.module_from_spec(spec)
spec.loader.exec_module(find)
checks = {c["slug"]: first_sentences(c.get("verify", "")) for c in concepts}
plugin = {
    "stopwords": sorted(find.STOPWORDS),
    "portuguese": sorted(find.PORTUGUESE),
    "synonyms": find.SYNONYMS,
    "weights": find.FIELDS,
    "near": find.NEAR,
    "lessons": [
        {
            "slug": e["slug"],
            "name": e["name"],
            "terms": e.get("terms", []),
            "asks": e.get("symptoms", []) + e.get("asks", []),
            "tagline": e.get("tagline", ""),
            "avoid": e.get("avoid", ""),
            "levers": e.get("levers", []),
            "tells": e.get("tells", []),
            "check": checks.get(e["slug"], ""),
            # Only the search reads these, so they hold the stems and not the text.
            "sources": " ".join(find.tokenize(" ".join(f"{r['title']} {r.get('why', '')}" for r in e.get("refs", [])))),
        }
        for e in load(skill / "data/index.json")
    ],
}
(out_dir / "plugin.json").write_text(json.dumps(plugin, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
# Keep each language in its own file so Astro prerender workers only parse the languages they touch.
for lang, payload in translations.items():
    (out_dir / f"translations-{lang}.json").write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")

# Markdown export (for agents / LLMs)
md = ["# GameDev Superpowers — Game development references\n", f"Built {data['built']}.\n"]
cat = None
for c in concepts:
    if c["category"] != cat:
        cat = c["category"]
        md.append(f"\n## {cat}\n")
    md.append(f"\n### {c['name']}\n\n*{c['tagline']}*\n")
    if c.get("terms"):
        md.append(f"**Also called:** {', '.join(c['terms'])}\n")
    md.append(f"\n**Spec:** {c['prompt']}\n")
    md.append("\n**Symptoms:** " + "; ".join(c["symptoms"]) + "\n")
    if c.get("avoid"):
        md.append(f"**When not to use it:** {c['avoid']}\n")
    if c.get("verify"):
        md.append(f"**Check that it worked:** {c['verify']}\n")
    if c.get("levers"):
        md.append("**Levers:** " + " ".join(f"({i}) {lever}" for i, lever in enumerate(c["levers"], 1)) + "\n")
    if c.get("bar"):
        bar = c["bar"]
        md.append(
            f"**Shipping bar:** {bar['shipped']}"
            + (f" First-try signs: {'; '.join(bar['tells'])}." if bar.get("tells") else "")
            + (f" Cost: {bar['cost']}" if bar.get("cost") else "")
            + f" ([{bar['source']['title']}]({bar['source']['url']}))\n"
        )
    md.append("\n**References**\n")
    for r in c["refs"]:
        where = f" — *{r['where']}*" if r.get("where") else ""
        star = "★ " if r.get("first") else ""
        byline = ", ".join(str(x) for x in (r.get("by"), r.get("year")) if x)
        md.append(f"- {star}[{r['title']}]({r['url']}) — {byline}{where}. {r['why']}")
    md.append("\n**Engines**\n")
    for k, note in c["engines"].items():
        md.append(f"- {k.title()}: {note}")
    if c.get("family"):
        md.append("\n**Technique family** (" + c["family"]["intro"] + ")\n")
        for row in c["family"]["rows"]:
            src = row.get("src")
            md.append(
                f"- **{row['name']}** ({row['when']}): {row['idea']} Cost: {row['cost']}. Good: {row['good']}. Watch out: {row['bad']}."
                + (f" [{src['title']}]({src['url']})" if src else "")
            )
    md.append(f"\n**VR:** {c['vr']}\n")
    if c.get("brain"):
        b = c["brain"]
        md.append(
            f"**Why it works (brain):** {b['fact']}"
            + (f" *Caveat: {b['caveat']}*" if b.get("caveat") else "")
            + f" — [{b['source']['title']}]({b['source']['url']}), {b['source']['by']}, {b['source']['year']}\n"
        )

# ==term== is a reader-facing highlight on the website; the agent bundle gets plain text.
(ROOT / "web/public/gamedev-superpowers.md").write_text(re.sub(r"==([^=\n]+?)==", r"\1", "\n".join(md)), encoding="utf-8")

n = sum(len(c["refs"]) for c in concepts)
bad = [
    (c["slug"], r["title"])
    for c in concepts
    for r in c["refs"]
    + ([c["brain"]["source"]] if c.get("brain") else [])
    + [row["src"] for row in (c.get("family") or {}).get("rows", []) if row.get("src")]
    if r["check"] in ("broken", "unchecked")
]
bad += [(k["game"], k["title"]) for k in cases if k["check"] in ("broken", "unchecked")]
bad += [(k["game"], r["title"]) for k in launches for r in k["sources"] if r["check"] in ("broken", "unchecked")]
bad += [(k["game"], r["title"]) for k in cases if "story" in k for r in k["story"]["sources"] if r["check"] in ("broken", "unchecked")]
bad += [(name, r["title"]) for name, r in console_sources if r["check"] in ("broken", "unchecked")]
print(
    f"{len(concepts)} concepts, {n} references ({len(canonical_sources)} unique sources), "
    f"{len(library)} books, {len(canonical_people)} people, {len(consoles)} machines. Unverified: {bad or 'none'}"
)
if translation_report:
    print("Translations\n" + "\n".join(translation_report))
