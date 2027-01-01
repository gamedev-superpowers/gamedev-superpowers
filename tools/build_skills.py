"""Generate skills/ from the built handbook data.
Usage:
  python tools/build.py && python tools/build_skills.py
  python tools/build_skills.py --plugin-dir .tmp-plugins/default
  python tools/build_skills.py --plugin-dir .tmp-plugins/b --variant map,no-hook

Two skills are written:
  gamedev      The method (data/gamedev/SKILL.md), the research guide, one page per lesson,
               the complaint translator, symptom pages, goals, build guides, a local search and
               an MCP server that gives the lessons to apps without skills.
  game-verify  data/verify/ copied as it is: measurement recipes and per-engine runners.

Variants exist to measure one design decision at a time. They need --plugin-dir or --out,
so skills/ in the repository always holds the default build.
  no-hook      Leave hooks/ out of the plugin (the SessionStart note for game projects).
  map          Put the lesson slug map inside SKILL.md instead of map.md.
  method-only  Only SKILL.md and research.md: no lessons, translator, search or build guides.

Skills are written for a coding agent, not for a person learning. Lesson pages use only the
agent-facing fields of a lesson (see data/README.md): prompt, avoid, verify, levers, bar, engines,
symptoms, vr, terms, refs, the "When to use it" and "Common mistakes" sections and any custom
section. The human-facing text stays on the website, and every lesson page links to it."""
import argparse
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://gamedevsuperpowers.com"
ENGINES = (("unity", "Unity"), ("unreal", "Unreal"), ("godot", "Godot"), ("web", "Web"))
VARIANTS = ("no-hook", "map", "method-only")
# Sections written for a person reading the website. Every other section reaches the agent.
HUMAN_SECTIONS = {"Implementation example", "Why it matters today", "Timeline", "Common myths", "Practice", "With an artist’s eye"}
# Shared sections that the lesson page places itself, under an agent-facing heading.
PLACED_SECTIONS = {"When to use it": "Use it when", "Common mistakes": "Traps"}

MARK = re.compile(r"==([^=\n]+?)==")
LINK_RE = re.compile(r"(?<!!)\[[^\]]+\]\(([^)\s]+)\)")
WRITTEN = set()
BLOCK_RE = re.compile(r"<!-- if ([a-z-]+) -->\n?(.*?)<!-- end -->\n?", re.S)


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def write(path, text):
    # ==term== is a reader-facing highlight on the website; agents get plain text.
    # A file that has not changed is left alone, because writing hundreds of small files is most of a build.
    WRITTEN.add(path)
    data = MARK.sub(r"\1", text).encode("utf-8")
    if not path.is_file() or path.read_bytes() != data:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


def remove_stale(folder):
    for path in sorted(folder.rglob("*"), reverse=True):
        if path.is_file() and path not in WRITTEN:
            path.unlink()
        elif path.is_dir() and not any(path.iterdir()):
            path.rmdir()


def citation(ref):
    where = f", {ref['where']}" if ref.get("where") else ""
    details = ", ".join(str(ref[key]) for key in ("by", "year") if ref.get(key))
    line = f"- [{ref['title']}]({ref['url']}) ({details}{where}). {ref.get('why', '')}".rstrip()
    facts = "".join(f"\n  - Verified fact: {fact}" for fact in ref.get("facts") or [])
    return line + facts


def ordered_refs(refs):
    # build.py puts the editor's choice first. Prefer a working link when it is unavailable.
    first = next((ref for ref in refs if ref["check"] in ("link", "doi")), refs[0])
    return [first] + [ref for ref in refs if ref is not first]


def lesson_page(lesson, cases, recipes):
    """One lesson as a brief. What good looks like comes before the design, so the reader has a
    target and the whole list of levers before it meets a recipe."""
    sections = dict(lesson["sections"])
    parts = [f"# {lesson['name']}"]
    if lesson.get("terms"):
        parts.append(f"Also called: {', '.join(lesson['terms'])}.")
    parts.append(f"{lesson['tagline'].rstrip('.')}. Background for people (explanation and interactive demo): {SITE}/lessons/{lesson['slug']}/")
    if lesson["symptoms"]:
        parts += ["## Symptoms", "\n".join(f"- {symptom}" for symptom in lesson["symptoms"])]
    if sections.get("When to use it"):
        parts += ["## Use it when", sections["When to use it"]]
    if lesson.get("avoid"):
        parts += ["## Not when", lesson["avoid"]]
    if lesson.get("levers"):
        parts += [
            "## Levers",
            "Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.",
            "\n".join(f"- {lever}" for lever in lesson["levers"]),
        ]
    if lesson.get("bar"):
        bar = lesson["bar"]
        lines = [f"What a shipped version does that a first working version leaves out: {bar['shipped']}"]
        if bar.get("tells"):
            lines.append("Signs of the first-try version, to look for in a render or a run:\n" + "\n".join(f"- {tell}" for tell in bar["tells"]))
        if bar.get("cost"):
            lines.append(f"Measured cost: {bar['cost']}")
        lines.append(f"From [{bar['source']['title']}]({bar['source']['url']}).")
        parts += ["## Shipping bar", "\n\n".join(lines)]
    if lesson.get("verify"):
        check = lesson["verify"]
        if recipes:
            check += " Runnable recipes: " + ", ".join(f"[{page}](../../game-verify/{page}.md)" for page in recipes) + "."
        parts += ["## Targets and checks", check]
    parts += [
        "## Reference design",
        "One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from "
        "the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, "
        "and let the project's conventions and engine overrule it.",
        lesson["prompt"],
        "\n".join(f"- **{label}:** {lesson['engines'][key]}" for key, label in ENGINES if key in lesson["engines"]),
    ]
    if sections.get("Common mistakes"):
        parts += ["## Traps", sections["Common mistakes"]]
    for title, body in lesson["sections"]:
        if title not in HUMAN_SECTIONS and title not in PLACED_SECTIONS:
            parts += [f"## {title}", body]
    if lesson.get("family"):
        family = lesson["family"]
        rows = [
            f"- **{row['name']}** ({row['when']}): {row['idea']} Cost: {row['cost']}. Good: {row['good']}. Watch out: {row['bad']}."
            for row in family["rows"]
        ]
        parts += ["## Variants", family["intro"], "\n".join(rows)]
    if lesson.get("vr"):
        parts += ["## In VR", lesson["vr"]]
    parts += [
        "## Sources",
        "This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does "
        "not settle it. Lines marked \"Verified fact\" were read in the source when the lesson was written. Start with the first.",
        "\n".join(citation(ref) for ref in ordered_refs(lesson["refs"])),
    ]
    if cases:
        parts += ["Shipped games:", "\n".join(f"- **{case['game']}**: {case['takeaway']} [{case['title']}]({case['url']})" for case in cases)]
    return "\n\n".join(parts) + "\n"


def also(lesson):
    terms = lesson.get("terms") or []
    return f" ({', '.join(terms[:6])})" if terms else ""


def match_symptoms(family, lessons):
    """Group the symptoms that belong to a family by lesson, in course order."""
    wanted = re.compile(rf"\b(?:{'|'.join(family['match'])})", re.IGNORECASE)
    unused = set(family["skip"])
    found = {}
    for lesson in lessons:
        for symptom in lesson["symptoms"]:
            if not wanted.search(symptom):
                continue
            skips = {skip for skip in family["skip"] if re.search(skip, symptom, re.IGNORECASE)}
            unused -= skips
            if not skips:
                found.setdefault(lesson["slug"], []).append(symptom)
    assert not unused, f"data/symptoms.json: {family['slug']} skips nothing with {sorted(unused)}"
    return found


def symptom_page(family, areas):
    parts = [
        f"# {family['name']}",
        "Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.",
        f"**Check first:** {family['check']}",
        "Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).",
    ]
    for title, rows in areas:
        parts += [
            f"## {title}",
            "\n".join(f"- {'; '.join(symptoms)}: [{name}](../lessons/{slug}.md)" for slug, name, symptoms in rows),
        ]
    return "\n\n".join(parts) + "\n"


def translator_page(translator, families, link):
    links = lambda slugs: ", ".join(link(slug) for slug in slugs)
    phrases = "\n\n".join(
        f"### {phrase['says']}\n\n" + "\n".join(f"- {check}: {links(slugs)}" for check, slugs in phrase["checks"])
        for phrase in translator["phrases"]
    )
    symptoms = "\n".join(f"- [{family['name']}](symptoms/{family['slug']}.md)" for family, _ in families)
    examples = "\n".join(f"| \"{said}\" | {meaning} | {links(slugs)} |" for said, meaning, slugs in translator["examples"])
    return f"""# What they say, what to check

People describe what they feel, not what causes it, and a request can pair a real symptom with a guessed fix. Find the complaint below, in any language, and go through its whole list against the code: several lines usually apply at once, and the first match is rarely the only cause. Each line names the lessons for that cause as `lessons/<slug>.md`, relative to this file.

A named fix ("add ECS", "raise the buffer", "more solver iterations") is a guess until the cause is known. If it fits the cause, build it. If it does not, fix the cause, say so, and say when the idea would help.

## Complaints

{phrases}

## Symptoms that cross areas

If the lists above do not settle it, or the first fix did not work, open the page for the symptom. Each one says what to check first and lists every area that can cause it.

{symptoms}

## Examples

| They said | It meant | Lessons |
| --- | --- | --- |
{examples}
"""


def goals_page(shelves, goals, by_slug):
    def rows(entries):
        unknown = {slug for _, slugs in entries for slug in slugs} - set(by_slug)
        assert not unknown, f"data/translator.json: unknown lessons {sorted(unknown)}"
        return "\n".join(f"| {name} | {', '.join(f'`{slug}`' for slug in slugs)} |" for name, slugs in entries)

    games = next(shelf["paths"] for shelf in shelves if shelf["name"] == "Make a game")
    return f"""# What they want to build

Where to start reading. These are starting points, not a checklist: open what the request needs now. A slug is the file `lessons/<slug>.md`.

## A kind of game

A row starts with what to build first.

| Game | Lessons |
| --- | --- |
{rows([(f"{path['name']} ({', '.join(path['terms'])})", path["lessons"]) for path in games.values()])}

## A look, a feature or a machine

| Goal | Lessons |
| --- | --- |
{rows(goals)}
"""


def index_page(chapters):
    parts = ["# All lessons", "Grep this file for a word from the symptom, the technique or its other names. Do not read it whole: [map.md](map.md) is the short version."]
    for title, lessons in chapters:
        rows = [
            f"- [{lesson['name']}](lessons/{lesson['slug']}.md){also(lesson)}: {'; '.join(lesson['symptoms']) or lesson['tagline']}"
            for lesson in lessons
        ]
        parts += [f"## {title}", "\n".join(rows)]
    return "\n\n".join(parts) + "\n"


def slug_map(chapters):
    return "\n".join(f"- **{title}:** " + ", ".join(f"`{lesson['slug']}`" for lesson in lessons) for title, lessons in chapters)


def search_index(lessons, translator):
    """What the search reads. `asks` are the causes of the translator, in the words people complain in."""
    asks = {}
    for phrase in translator["phrases"]:
        for check, slugs in phrase["checks"]:
            for slug in slugs:
                asks.setdefault(slug, []).append(check)
    for said, _, slugs in translator["examples"]:
        for slug in slugs:
            asks.setdefault(slug, []).append(said)
    entries = []
    for lesson in lessons:
        bar = lesson.get("bar")
        entries.append({
            "slug": lesson["slug"],
            "name": lesson["name"],
            "chapter": lesson["category_id"],
            "chapter_title": lesson["category"],
            "skill": "gamedev",
            "path": f"lessons/{lesson['slug']}.md",
            "terms": lesson.get("terms", []),
            "symptoms": lesson.get("symptoms", []),
            **({"asks": asks[lesson["slug"]]} if lesson["slug"] in asks else {}),
            "tagline": lesson.get("tagline", ""),
            "avoid": lesson.get("avoid", ""),
            "engines": lesson.get("engines", {}),
            **({"levers": lesson["levers"]} if lesson.get("levers") else {}),
            **({"tells": bar["tells"]} if bar and bar.get("tells") else {}),
            "refs": [
                {
                    "title": ref["title"],
                    "by": ref.get("by", ""),
                    "year": ref.get("year", ""),
                    "url": ref["url"],
                    "why": ref.get("why", ""),
                    "check": ref.get("check", ""),
                    **({"facts": ref["facts"]} if ref.get("facts") else {}),
                }
                for ref in ordered_refs(lesson["refs"])[:4]
            ],
        })
    return entries


def build_page(build, lesson_link):
    parts = [
        f"# {build['name']}",
        f"*{build['tagline']}* · {build['level']} · {build['time']}",
        build["why"],
        f"**You end up with:** {build['result']}",
    ]
    if build.get("prereqs"):
        parts.append("**Build first:** " + ", ".join(f"[{slug}]({slug}.md)" for slug in build["prereqs"]))
    for number, step in enumerate(build["steps"], 1):
        lines = [f"## {number}. {step['title']}", step["do"], f"**Check:** {step['check']}"]
        if step.get("lessons"):
            lines.append("**Lessons:** " + ", ".join(lesson_link(slug) for slug in step["lessons"]))
        if step.get("sources"):
            lines.append("\n".join(citation(source) for source in step["sources"]))
        parts.append("\n\n".join(lines))
    if build.get("stretch"):
        parts += ["## Go further", "\n".join(f"- {idea}" for idea in build["stretch"])]
    parts.append(f"Background for people: {SITE}/build/{build['slug']}/")
    return with_contents("\n\n".join(parts) + "\n")


def builds_index(guides):
    rows = "\n".join(f"| [{build['name']}](builds/{build['slug']}.md) | {build['level']} | {build['tagline']} |" for build in guides["builds"])
    teachers = "\n".join(f"- [{t['name']}]({t['url']}): {t['what']} Best for {t['best_for']}." for t in guides["teachers"])
    return f"""# Build it from scratch

Projects that teach a piece of game technology by building it, in learning order. Each guide is a sequence of steps, and each step says what to build, how to check it works, which lessons cover it and which sources teach it best. Use one when the user wants to build or learn a raycaster, rasterizer, ray tracer, physics engine or similar from first principles, not to add a feature to an existing game.

1. **Find where the project is.** Match the existing code to a step instead of starting at step 1.
2. **Build the smallest version that passes the step's check**, run the check, then move on.
3. **Teach when the user is learning.** Explain the idea behind each step in a sentence before the code, and offer to let them write the next step themselves.

## Guides

| Guide | Level | What it is |
| --- | --- | --- |
{rows}

## People who teach by building

{teachers}
"""


def with_contents(text, minimum=100):
    """Long reference files get a list of their sections near the top, so a partial read still shows what is there."""
    if text.count("\n") <= minimum:
        return text
    headings, fenced = [], False
    for line in text.splitlines():
        if line.startswith("```"):
            fenced = not fenced
        elif not fenced and line.startswith("## "):
            headings.append(line[3:].strip())
    if len(headings) < 3:
        return text
    head, _, rest = text.partition("\n\n")
    return f"{head}\n\n**Contents:** {' · '.join(headings)}\n\n{rest}"


def render(text, flags, values):
    """Fill a hand-written page: keep `<!-- if NAME -->` blocks whose flag is on, then replace {{keys}}."""
    unknown = {name for name, _ in BLOCK_RE.findall(text)} - set(flags)
    assert not unknown, f"data/gamedev: unknown block flag {sorted(unknown)}"
    text = BLOCK_RE.sub(lambda m: m.group(2) if flags[m.group(1)] else "", text)
    for key, value in values.items():
        text = text.replace("{{" + key + "}}", value)
    left = re.findall(r"\{\{[a-z_]+\}\}", text) + re.findall(r"<!-- (?:if|end)[^>]*-->", text)
    assert not left, f"data/gamedev: unfilled placeholder or unclosed block {left}"
    return re.sub(r"\n{3,}", "\n\n", text)


def build_gamedev(data, output, variants):
    lessons = data["concepts"]
    by_slug = {lesson["slug"]: lesson for lesson in lessons}
    recipes_of = load("data/skills.json")
    recipe_pages = {page.stem for page in (ROOT / "data/verify").glob("*.md")}
    for chapter, entry in recipes_of.items():
        assert chapter in data["chapters"], f"data/skills.json: unknown chapter {chapter}"
        assert not set(entry) - {"verify"}, f"data/skills.json: {chapter} has unknown keys {sorted(set(entry) - {'verify'})}"
        missing = set(entry.get("verify", [])) - recipe_pages
        assert not missing, f"data/skills.json: {chapter} names unknown data/verify pages {sorted(missing)}"

    chapters = [
        (title, [lesson for lesson in lessons if lesson["category_id"] == chapter])
        for chapter, (title, _) in data["chapters"].items()
    ]
    families = []
    for family in load("data/symptoms.json"):
        found = match_symptoms(family, lessons)
        areas = [
            (data["chapters"][chapter][0], rows)
            for chapter in data["chapters"]
            if (rows := [(slug, by_slug[slug]["name"], found[slug]) for slug in found if by_slug[slug]["category_id"] == chapter])
        ]
        assert len(areas) > 1, f"data/symptoms.json: {family['slug']} needs symptoms from at least two areas"
        families.append((family, areas))

    folder = output / "gamedev"
    with_lessons = "method-only" not in variants
    flags = {
        "lessons": with_lessons,
        "no-lessons": not with_lessons,
        "map": with_lessons and "map" in variants,
        "no-map": with_lessons and "map" not in variants,
    }
    values = {
        "count": str(len(lessons)),
        "map": slug_map(chapters),
        "symptoms": ", ".join(family["slug"] for family, _ in families),
    }
    source = ROOT / "data/gamedev"
    write(folder / "SKILL.md", render((source / "SKILL.md").read_text(encoding="utf-8").replace("\r\n", "\n"), flags, values))
    write(folder / "research.md", with_contents(render((source / "research.md").read_text(encoding="utf-8").replace("\r\n", "\n"), flags, values)))
    if not with_lessons:
        return 0, 0

    def link(slug):
        assert slug in by_slug, f"data/translator.json: unknown lesson {slug}"
        return f"`lessons/{slug}.md`"

    for lesson in lessons:
        cases = [case for case in data["cases"] if lesson["slug"] in case["concepts"]]
        recipes = recipes_of.get(lesson["category_id"], {}).get("verify", [])
        write(folder / "lessons" / f"{lesson['slug']}.md", lesson_page(lesson, cases, recipes))
    translator = load("data/translator.json")
    write(folder / "translator.md", with_contents(translator_page(translator, families, link)))
    write(folder / "goals.md", goals_page(load("data/paths.json"), translator["goals"], by_slug))
    for family, areas in families:
        write(folder / "symptoms" / f"{family['slug']}.md", symptom_page(family, areas))
    write(folder / "lessons.md", index_page(chapters))
    write(folder / "map.md", "# Lesson map\n\nEvery lesson by area. A slug is the file `lessons/<slug>.md`.\n\n" + slug_map(chapters) + "\n")

    write(folder / "data" / "index.json", json.dumps(search_index(lessons, translator), ensure_ascii=False, separators=(",", ":")) + "\n")
    version = load(".claude-plugin/plugin.json")["version"]
    for name in ("find.py", "mcp_server.py", "mcp-server", "mcp-server.cmd"):
        script = folder / "scripts" / name
        write(script, (source / name).read_text(encoding="utf-8").replace("\r\n", "\n").replace("{{version}}", version))
    (folder / "scripts/mcp-server").chmod(0o755)  # agents start it by its path

    guides = load("data/builds.json")
    lesson_link = lambda slug: f"[{by_slug[slug]['name']}](../lessons/{slug}.md)"
    for build in guides["builds"]:
        for step in build["steps"]:
            missing = [slug for slug in step.get("lessons", []) if slug not in by_slug]
            assert not missing, f"data/builds.json: {build['slug']} links unknown lessons {missing}"
        write(folder / "builds" / f"{build['slug']}.md", build_page(build, lesson_link))
    write(folder / "builds.md", builds_index(guides))
    return len(families), len(guides["builds"])


def build_verify(output):
    """data/verify is already laid out as the skill: copy it, adding a contents line to long pages."""
    source = ROOT / "data/verify"
    for page in sorted(source.rglob("*.md")):
        text = page.read_text(encoding="utf-8").replace("\r\n", "\n")
        write(output / "game-verify" / page.relative_to(source), text if page.name == "SKILL.md" else with_contents(text))
    for script in sorted((source / "scripts").glob("*.py")):
        write(output / "game-verify/scripts" / script.name, script.read_text(encoding="utf-8"))


def validate_skills(output):
    """Fail the build on missing or invalid frontmatter and on broken relative links inside the skills."""
    descriptions = {}
    for skill_dir in sorted(p for p in output.iterdir() if p.is_dir()):
        skill_md = skill_dir / "SKILL.md"
        assert skill_md.exists(), f"{skill_dir.name}: missing SKILL.md"
        match = re.match(r"^---\n(.*?)\n---\n", skill_md.read_text(encoding="utf-8"), re.S)
        assert match, f"{skill_md}: missing YAML frontmatter"
        fields = dict(line.split(":", 1) for line in match.group(1).splitlines() if ":" in line)
        # Only the fields of the open Agent Skills format: other loaders reject Claude Code's extra ones.
        assert set(fields) == {"name", "description"}, f"{skill_md}: frontmatter must hold name and description only"
        assert fields["name"].strip() == skill_dir.name, f"{skill_md}: name does not match its folder"
        raw = fields["description"].strip()
        text = json.loads(raw) if raw.startswith('"') else raw
        assert 0 < len(text) <= 1024, f"{skill_md}: description is {len(text)} characters (limit 1024)"
        descriptions[skill_dir.name] = len(text)

    broken = []
    for page in sorted(output.rglob("*.md")):
        fenced = False
        for number, line in enumerate(page.read_text(encoding="utf-8").splitlines(), 1):
            if line.startswith("```"):
                fenced = not fenced
            if fenced:
                continue
            for target in LINK_RE.findall(line):
                path = target.split("#", 1)[0]
                if path and not target.startswith(("http://", "https://", "mailto:")) and not (page.parent / path).exists():
                    broken.append(f"{page.relative_to(output)}:{number} -> {target}")
    assert not broken, "Broken relative skill links:\n  " + "\n  ".join(broken)
    return descriptions


def write_plugin(plugin_dir, name, variants):
    """The files around skills/ that make a folder loadable as a plugin."""
    for manifest in (".claude-plugin/plugin.json", ".codex-plugin/plugin.json"):
        fields = load(manifest)
        fields["name"] = name
        if "no-hook" in variants:
            del fields["hooks"]
        if "method-only" in variants:
            del fields["mcpServers"]
        write(plugin_dir / manifest, json.dumps(fields, indent=2, ensure_ascii=False) + "\n")
    shutil.copytree(ROOT / "assets", plugin_dir / "assets", dirs_exist_ok=True)
    shutil.rmtree(plugin_dir / "hooks", ignore_errors=True)
    if "no-hook" not in variants:
        shutil.copytree(ROOT / "hooks", plugin_dir / "hooks")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, help="Write the skills to this folder instead of skills/")
    parser.add_argument("--plugin-dir", type=Path, help="Write a complete plugin: <dir>/skills, both manifests and hooks/")
    parser.add_argument("--variant", default="", help=f"Comma-separated: {', '.join(VARIANTS)}. Needs --plugin-dir or --out")
    parser.add_argument("--layout", choices=("unified",), help="Accepted for older callers. There is one layout now")
    args = parser.parse_args()

    variants = {name for name in args.variant.split(",") if name}
    assert variants <= set(VARIANTS), f"Unknown variant {sorted(variants - set(VARIANTS))}; choose from {VARIANTS}"
    assert not variants or args.plugin_dir or args.out, "A variant needs --plugin-dir or --out, so skills/ keeps the default build"
    output = args.plugin_dir / "skills" if args.plugin_dir else args.out or ROOT / "skills"

    data = load("web/src/generated/handbook.json")
    families, builds = build_gamedev(data, output, variants)
    build_verify(output)
    remove_stale(output)
    if args.plugin_dir:
        # Older callers passed --layout unified and expect that suffix in the plugin name.
        suffix = [args.layout] if args.layout else []
        write_plugin(args.plugin_dir, "-".join(["gamedev-superpowers", *suffix, *sorted(variants)]), variants)

    descriptions = validate_skills(output)
    sizes = ", ".join(f"{name} {(output / name / 'SKILL.md').stat().st_size} bytes" for name in descriptions)
    facts = sum(len(ref.get("facts", [])) for lesson in data["concepts"] for ref in lesson["refs"])
    bars = sum(1 for lesson in data["concepts"] if lesson.get("bar"))
    print(
        f"[{'+'.join(sorted(variants)) or 'default'}] {len(descriptions)} skills (SKILL.md: {sizes}; descriptions: "
        f"{sum(descriptions.values())} characters), {len(data['concepts'])} lessons, {bars} shipping bars, "
        f"{facts} verified facts, {families} symptom pages, {builds} build guides"
    )


if __name__ == "__main__":
    main()
