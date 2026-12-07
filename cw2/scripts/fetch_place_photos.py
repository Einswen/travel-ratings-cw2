"""Fetch two licensed photographs for every city/category pair from Openverse.

Writes frontend/public/photos/places/<city>/<category>-<n>.jpg and places/SOURCES.json.
Resumable: pairs that already hold two files are skipped. Only licences that allow
reuse with attribution and modification are accepted.
Usage: python cw2/scripts/fetch_place_photos.py
"""
import concurrent.futures
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'cw2/frontend/public/photos/places'
OUT.mkdir(parents=True, exist_ok=True)

UA = 'TravelRatings-CW2/1.0 (coursework photo set; contact: coursework@example.invalid)'
WIDTH = 500
PER_PAIR = 2
ACCEPT = {'by', 'by-sa', 'cc0', 'pdm'}
REJECT = re.compile(r'(map|locator|logo|coat[ _]of[ _]arms|flag|seal|emblem|diagram|plan|poster|screenshot)', re.I)
LOCK = threading.Lock()
RECORDS = []
SEARCH_LOCK = threading.Lock()
LAST_SEARCH = [0.0]


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def get(url, timeout=30):
    request = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def search(term, page=1):
    url = 'https://api.openverse.org/v1/images/?' + urllib.parse.urlencode(
        {'q': term, 'page_size': 20, 'page': page, 'license_type': 'all'})
    for attempt in range(4):
        with SEARCH_LOCK:
            wait = 1.3 - (time.time() - LAST_SEARCH[0])
            if wait > 0:
                time.sleep(wait)
            LAST_SEARCH[0] = time.time()
        try:
            return json.loads(get(url).decode()).get('results', [])
        except urllib.error.HTTPError as error:
            if error.code == 429:
                time.sleep(8 + attempt * 4)
                continue
            time.sleep(1.5 * (attempt + 1))
        except Exception:
            time.sleep(1.5 * (attempt + 1))
    return []


def thumb_url(original):
    if '/wikipedia/commons/' not in original or '/thumb/' in original:
        return original
    head, tail = original.split('/wikipedia/commons/', 1)
    parts = tail.split('/', 2)
    if len(parts) != 3:
        return original
    return f'{head}/wikipedia/commons/thumb/{parts[0]}/{parts[1]}/{parts[2]}/{WIDTH}px-{parts[2]}'


def text_of(result):
    return ((result.get('title') or '') + ' ' +
            ' '.join(str(tag.get('name', '')) for tag in result.get('tags') or [])).lower()


def acceptable(result, city):
    if REJECT.search(result.get('title') or ''):
        return False
    if result.get('license') not in ACCEPT:
        return False
    if (result.get('width') or 0) < 500:
        return False
    return city.split()[0].lower() in text_of(result)


def download(result, target):
    for attempt in range(3):
        try:
            raw = get(thumb_url(result['url']), timeout=45)
            image = Image.open(BytesIO(raw)).convert('RGB')
            if image.width > WIDTH:
                image = image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)
            image.save(target, 'JPEG', quality=80, optimize=True, progressive=True)
            return True
        except Exception:
            time.sleep(1.5 * (attempt + 1))
    return False


def folder_for(city):
    folder = OUT / slug(city)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def fetch_pair(combo):
    city, country, category = combo['city'], combo['country'], combo['category']
    folder = folder_for(city)
    existing = sorted(folder.glob(f'{category.lower()}-*.jpg'))
    if len(existing) >= PER_PAIR:
        return city, category, len(existing), False
    saved = 0
    seen = set()
    try:
        for page in (1, 2):
            results = search(f'{city} {category.lower()}', page)
            strict = [r for r in results if acceptable(r, city)]
            loose = [r for r in results if r not in strict and acceptable_or_ranked(r)]
            for result in strict + loose:
                if saved >= PER_PAIR:
                    break
                if result['url'] in seen:
                    continue
                seen.add(result['url'])
                target = folder / f'{category.lower()}-{saved + 1}.jpg'
                if target.exists() or not download(result, target):
                    continue
                with LOCK:
                    RECORDS.append({
                        'city': city, 'country': country, 'category': category,
                        'file': f'/photos/places/{slug(city)}/{target.name}',
                        'title': result.get('title'), 'creator': result.get('creator') or '',
                        'license': f"{result['license'].upper()} {result.get('license_version', '')}".strip(),
                        'license_url': result.get('license_url') or '',
                        'source': result.get('foreign_landing_url') or result.get('detail_url') or '',
                    })
                saved += 1
            if saved >= PER_PAIR:
                break
    except Exception:
        pass
    return city, category, saved, saved < PER_PAIR


def acceptable_or_ranked(result):
    return (result.get('license') in ACCEPT and (result.get('width') or 0) >= 500
            and not REJECT.search(result.get('title') or ''))


def write_sources():
    with LOCK:
        payload = {'generated': time.strftime('%Y-%m-%d'),
                   'source': 'Openverse API (Wikimedia Commons, Flickr and other open collections)',
                   'usage': 'Coursework, non-commercial. Attribution and licence recorded per file.',
                   'photos': sorted(RECORDS, key=lambda r: (r['city'], r['category'], r['file']))}
    (OUT / 'SOURCES.json').write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding='utf-8')


def main():
    combos = json.loads((OUT / 'combos.json').read_text())
    previous = OUT / 'SOURCES.json'
    if previous.exists():
        try:
            RECORDS.extend(json.loads(previous.read_text()).get('photos', []))
        except Exception:
            pass
    workers = int(os.environ.get('WORKERS', '8'))
    started = time.time()
    done = short = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        for city, category, saved, missed in pool.map(fetch_pair, combos):
            done += 1
            short += int(missed)
            if done % 20 == 0:
                print(f'{done:>3}/{len(combos)} 已完成，缺图组合 {short}，记录 {len(RECORDS)}', flush=True)
                write_sources()
    write_sources()
    print(f'\n完成 {done} 组，缺图 {short} 组，图片 {len(RECORDS)} 张，用时 {time.time() - started:.0f}s')


if __name__ == '__main__':
    main()
