"""Open every source that the site cites: a DOI at Crossref, where the title has to match, and a URL by fetching it.

Usage: python tools/check_refs.py --new  The sources you added, and those that failed the last time
       python tools/check_refs.py        All of them. Takes minutes

Writes data/verification.json and prints the sources that did not open. build.py stops at a source that is not in there.
"""
import concurrent.futures as cf
import difflib
import json
import re
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import quote, urlparse

from content import DATA, load, read

LINK = re.compile(r"\[([^\]\n]+)\]\((https?://(?:[^()\s]|\([^()\s]*\))+)\)")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36"
BOT_UA = "game-reference-checker/1.0"  # Wikipedia refuses scripts that pose as a browser

def norm(s): return re.sub(r"[^a-z0-9 ]", "", s.lower())

def fetch(url, timeout=25):
    agent = BOT_UA if urlparse(url).netloc.endswith("wikipedia.org") else UA
    address = quote(url, safe=":/?#[]@!$&'()*+,;=%~")  # an address may hold a letter such as é
    req = urllib.request.Request(address, headers={"User-Agent": agent, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.geturl(), r.read(200000)
    except urllib.error.HTTPError as e:
        return e.code, url, b""
    except Exception as e:
        return 0, url, str(e).encode()

def check_doi(ref):
    for attempt in range(4):
        st, _, body = fetch("https://api.crossref.org/works/" + ref["doi"])
        if st == 200:
            break
        if st in (429, 503):
            time.sleep(0.6 * (attempt + 1))
            continue
        return {"ok": False, "how": "crossref", "status": st}
    if st != 200:
        return {"ok": False, "how": "crossref", "status": st}
    msg = json.loads(body)["message"]
    title = (msg.get("title") or [""])[0]
    subtitle = (msg.get("subtitle") or [""])[0]
    full = f"{title}: {subtitle}" if subtitle else title
    score = max(difflib.SequenceMatcher(None, norm(t), norm(ref["title"])).ratio() for t in (title, full))
    year = (msg.get("issued", {}).get("date-parts") or [[None]])[0][0]
    return {"ok": score > 0.6, "how": "crossref", "found_title": title, "found_year": year, "score": round(score, 2)}

def check_url(url):
    for wait in (0, 2, 4, 8):
        time.sleep(wait)
        st, final, body = fetch(url)
        if st not in (0, 429):  # 0: no answer, as from a server that gets too many questions at once
            break
    ok = 200 <= st < 400
    res = {"ok": ok, "how": "http", "status": st, "final": final, "blocked": st in (401, 403, 429, 503, 999) or (st == 400 and "developers.meta.com" in url)}  # Meta answers scripts with 400; pages confirmed by search
    # a deep link that lands on a shallow page (e.g. an article redirecting to a homepage) is a dead article
    src, dst = urlparse(url), urlparse(final)
    deep = lambda p: len([x for x in p.path.split("/") if x])
    page = lambda p: p.path.rstrip("/").rsplit("/", 1)[-1]
    if ok and dst.netloc != src.netloc and page(dst) != page(src) and deep(dst) < deep(src) and deep(dst) <= 2:
        res.update(ok=False, why="redirected to a shallower page on another host; article probably removed")
    if not st:
        res["why"] = body.decode("utf8", "ignore")[:200]
    if ok:  # page <title> recorded for review
        m = re.search(rb"<title[^>]*>(.*?)</title>", body, re.S | re.I)
        res["page_title"] = m.group(1).decode("utf8", "ignore").strip()[:120] if m else None
    return res

def cited():
    """Everything the site sends a reader to, as (where it is cited, its DOI or address, the source).
    A source that a lesson cites by id is checked from its one record."""
    library = load(DATA / "library.json")
    found = [(f"data/library.json {key}", book) for key, book in library.items()]
    found += [(f"data/sources.json {key}", source) for key, source in load(DATA / "sources.json").items()]
    for folder in sorted(path for path in (DATA / "chapters").iterdir() if path.is_dir()):
        for slug, refs in load(folder / "refs.json").items():
            found += [(slug, {**library[ref["book"]], **ref} if "book" in ref else ref) for ref in refs if "source" not in ref]
        for lesson in load(folder / "human.json"):
            own = [(lesson.get("brain") or {}).get("source"), *(row.get("src") for row in (lesson.get("family") or {}).get("rows", []))]
            found += [(lesson["slug"], source) for source in own if source and not {"ref", "source", "book"} & set(source)]
    for path in sorted((DATA / "lessons").glob("*.md")):
        found += [(f"data/lessons/{path.name}", {"title": title, "url": url}) for title, url in LINK.findall(read(path))]
    found += [(f"data/cases.json {case['game']}", case) for case in load(DATA / "cases.json")]
    for path in [*sorted((DATA / "launches").glob("*.json")), *sorted((DATA / "cases").glob("*.json"))]:
        found += [(f"data/{path.parent.name}/{path.name}", source) for source in load(path)["sources"]]
    for console in load(DATA / "consoles.json"):
        parts = [console, console.get("controller") or {}, console.get("limits") or {}]
        sources = [source for part in parts for source in part.get("refs", [])] + [game["source"] for game in console.get("games", [])]
        found += [(f"data/consoles.json {console['slug']}", source) for source in sources]
    builds = load(DATA / "builds.json")
    found += [("data/builds.json teachers", {"title": teacher["name"], "url": teacher["url"]}) for teacher in builds["teachers"]]
    found += [(f"data/builds.json {build['slug']}", source) for build in builds["builds"] for step in build["steps"] for source in step.get("sources", [])]
    for day in load(DATA / "daily.json")["days"]:
        found += [(f"data/daily.json {day['game']}", {"title": kind, "url": day[kind]}) for kind in ("story", "wikipedia") if day.get(kind)]
    return [(where, source.get("doi") or source["url"], source) for where, source in found]


def main():
    fresh = "--new" in sys.argv
    jobs = {}
    for _, key, source in cited():
        jobs.setdefault(key, source)
    store = DATA / "verification.json"
    out = {k: v for k, v in load(store).items() if v["ok"] or v.get("blocked")} if fresh else {}
    out = {k: v for k, v in out.items() if k in jobs}  # forget the sources nothing cites any more
    jobs = {k: r for k, r in jobs.items() if k not in out}
    with cf.ThreadPoolExecutor(12) as ex:
        futs = {ex.submit(check_doi if (r.get("doi") == k) else check_url, r if r.get("doi") == k else k): k for k, r in jobs.items()}
        for fu in cf.as_completed(futs):
            out[futs[fu]] = fu.result()
    for k, v in load(DATA / "verification-manual.json").items():  # what a person checked survives a new run
        if k in out and not out[k]["ok"]:
            out[k] = v
    store.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    bad = {k: v for k, v in out.items() if not v["ok"]}
    print(f"{len(out)} checked, {len(out)-len(bad)} ok, {len(bad)} not ok")
    for k, v in sorted(bad.items()):
        print(" ", k, v)

if __name__ == "__main__":
    main()
