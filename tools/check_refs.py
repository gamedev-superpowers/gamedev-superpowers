"""Verify every reference: DOIs against Crossref (title match), URLs by fetching them.
Usage: python tools/check_refs.py        -> writes data/verification.json and prints failures
       python tools/check_refs.py --new  -> checks only the sources that file does not hold yet."""
from urllib.parse import urlparse
import json, re, sys, time, difflib, urllib.request, urllib.error, concurrent.futures as cf
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36"
BOT_UA = "game-reference-checker/1.0"  # Wikipedia refuses scripts that pose as a browser

def norm(s): return re.sub(r"[^a-z0-9 ]", "", s.lower())

def fetch(url, timeout=25):
    agent = BOT_UA if urlparse(url).netloc.endswith("wikipedia.org") else UA
    req = urllib.request.Request(url, headers={"User-Agent": agent, "Accept": "*/*"})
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
        if st != 429:
            break
    ok = 200 <= st < 400
    res = {"ok": ok, "how": "http", "status": st, "final": final, "blocked": st in (401, 403, 429, 503, 999) or (st == 400 and "developers.meta.com" in url)}  # Meta answers scripts with 400; pages confirmed by search
    # a deep link that lands on a shallow page (e.g. an article redirecting to a homepage) is a dead article
    src, dst = urlparse(url), urlparse(final)
    deep = lambda p: len([x for x in p.path.split("/") if x])
    if ok and dst.netloc != src.netloc and deep(dst) < deep(src) and deep(dst) <= 2:
        res.update(ok=False, why="redirected to a shallower page on another host; article probably removed")
    if ok:  # page <title> recorded for review
        m = re.search(rb"<title[^>]*>(.*?)</title>", body, re.S | re.I)
        res["page_title"] = m.group(1).decode("utf8", "ignore").strip()[:120] if m else None
    return res

def main():
    lib = json.loads((ROOT / "data/library.json").read_text(encoding="utf-8"))
    jobs = {}
    # Sources cited by id, {"source": id} in a lesson, are checked from their one record
    for r in json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8")).values():
        jobs.setdefault(r.get("doi") or r["url"], r)
    for ch_dir in sorted((ROOT / "data/chapters").iterdir()):
        if not ch_dir.is_dir():
            continue
        for slug, refs in json.loads((ch_dir / "refs.json").read_text(encoding="utf-8")).items():
            for r in refs:
                if "source" in r:
                    continue
                if "book" in r:
                    r = {**lib[r["book"]], **{k: v for k, v in r.items() if k == "url"}}
                key = r.get("doi") or r.get("url")
                if key and key not in jobs:
                    jobs[key] = r
        for c in json.loads((ch_dir / "human.json").read_text(encoding="utf-8")):
            if c.get("brain") and not {"source", "book"} & set(c["brain"]["source"]):
                src = c["brain"]["source"]
                jobs.setdefault(src.get("doi") or src["url"], src)
            if c.get("family"):
                for row in c["family"]["rows"]:
                    src = row.get("src")
                    if src and not {"ref", "source", "book"} & set(src):
                        jobs.setdefault(src.get("doi") or src["url"], src)
    cp = ROOT / "data/cases.json"
    for k in (json.loads(cp.read_text(encoding="utf-8")) if cp.exists() else []):
        jobs.setdefault(k.get("doi") or k["url"], k)
    for path in [*sorted((ROOT / "data/launches").glob("*.json")), *sorted((ROOT / "data/cases").glob("*.json"))]:
        for r in json.loads(path.read_text(encoding="utf-8"))["sources"]:
            jobs.setdefault(r["url"], r)
    for console in json.loads((ROOT / "data/consoles.json").read_text(encoding="utf-8")):
        sections = [console.get("controller"), console.get("limits")]
        refs = console["refs"] + [r for part in sections if part for r in part["refs"]]
        for r in refs + [g["source"] for g in console.get("games", [])]:
            jobs.setdefault(r["url"], r)
    for b in lib.values():
        jobs.setdefault(b["url"], b)
    for docs in json.loads((ROOT / "data/engines.json").read_text(encoding="utf-8")).values():
        for title, url, *_ in docs:
            jobs.setdefault(url, {"title": title})
    store = ROOT / "data/verification.json"
    out = json.loads(store.read_text(encoding="utf-8")) if "--new" in sys.argv else {}
    out = {k: v for k, v in out.items() if k in jobs}  # forget the sources nothing cites any more
    jobs = {k: r for k, r in jobs.items() if k not in out}
    with cf.ThreadPoolExecutor(12) as ex:
        futs = {ex.submit(check_doi if (r.get("doi") == k) else check_url, r if r.get("doi") == k else k): k for k, r in jobs.items()}
        for fu in cf.as_completed(futs):
            out[futs[fu]] = fu.result()
    man = ROOT / "data/verification-manual.json"  # hand-checked entries survive re-runs
    if man.exists():
        for k, v in json.loads(man.read_text(encoding="utf-8")).items():
            if k in out and not out[k]["ok"]:
                out[k] = v
    store.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    bad = {k: v for k, v in out.items() if not v["ok"]}
    print(f"{len(out)} checked, {len(out)-len(bad)} ok, {len(bad)} not ok")
    for k, v in sorted(bad.items()):
        print(" ", k, v)

if __name__ == "__main__":
    main()
