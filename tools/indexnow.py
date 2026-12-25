"""Tell IndexNow search engines (Bing, Yandex and others) which pages changed in a deploy.

Usage: python tools/indexnow.py compare DIST CHANGED_JSON    before the deploy
       python tools/indexnow.py send DIST CHANGED_JSON       after it

The site carries a fingerprint of every page in page-hashes.json. "compare" adds that file to the new
build and holds it against the one that is live.

A page changed when its title, description or text did. A new menu or a renamed script changes every
file, and an engine that is told about every page each time stops listening.
"""

import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path

SITE = 'https://gamedevsuperpowers.com/'
ENDPOINT = 'https://api.indexnow.org/indexnow'
HASHES = 'page-hashes.json'


def page_url(dist: Path, html: Path) -> str:
    path = html.relative_to(dist).parent.as_posix()
    return SITE if path == '.' else f'{SITE}{path}/'


def content(html: Path) -> list[str]:
    """What a reader and a search engine get from the page, without the markup around it."""
    page = html.read_text(encoding='utf-8')
    body = re.search(r'<main\b.*</main>', page, re.S)
    text = re.sub(r'<(script|style)\b.*?</\1>|<[^>]+>', ' ', body[0] if body else page, flags=re.S)
    head = re.findall(r'<title>.*?</title>|<meta name="(?:description|robots)"[^>]*>|<link rel="canonical"[^>]*>', page, re.S)
    return head + text.split()


def compare(dist: Path, changed_file: Path) -> None:
    listed = set(re.findall(r'<loc>([^<]+)</loc>', (dist / 'sitemap.xml').read_text(encoding='utf-8')))
    pages = {page_url(dist, html): html for html in sorted(dist.rglob('index.html'))}
    new = {
        url: hashlib.sha256('\n'.join(content(html)).encode()).hexdigest()[:16]
        for url, html in pages.items()
        if url in listed
    }
    (dist / HASHES).write_text(json.dumps(new, indent=0), encoding='utf-8')

    changed = []
    try:
        request = urllib.request.Request(SITE + HASHES, headers={'User-Agent': 'gamedev-superpowers-deploy'})
        with urllib.request.urlopen(request, timeout=30) as response:
            old = json.load(response)
        changed = [url for url in new if old.get(url) != new[url]]
        print(f'{len(changed)} of {len(new)} pages changed.')
    except (OSError, ValueError) as error:
        print(f'No fingerprints of the live site to compare with: {error}')
    changed_file.write_text(json.dumps(changed), encoding='utf-8')


def send(dist: Path, changed_file: Path) -> None:
    changed = json.loads(changed_file.read_text(encoding='utf-8'))
    if not changed:
        print('No pages to report.')
        return

    keys = [p.stem for p in dist.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}', p.stem)]
    if len(keys) != 1:
        sys.exit(f'Expected one IndexNow key file in {dist}, found {len(keys)}')
    key = keys[0]
    body = json.dumps({
        'host': 'gamedevsuperpowers.com',
        'key': key,
        'keyLocation': f'{SITE}{key}.txt',
        'urlList': changed,
    }).encode()
    request = urllib.request.Request(
        ENDPOINT, data=body, headers={'Content-Type': 'application/json; charset=utf-8'}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        print(f'IndexNow answered {response.status} for {len(changed)} changed pages:')
    for url in changed:
        print(f'  {url}')


if __name__ == '__main__':
    {'compare': compare, 'send': send}[sys.argv[1]](Path(sys.argv[2]), Path(sys.argv[3]))
