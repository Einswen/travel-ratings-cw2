"""Fetch one licensed city photograph per fixture city from Wikimedia and store it locally.

Writes frontend/public/photos/cities/<slug>.jpg and photos/cities/SOURCES.json.
Existing images are kept; their licence metadata is re-read from the file page.
Usage: python cw2/scripts/fetch_city_photos.py
"""
import concurrent.futures
import json
import re
import time
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'cw2/frontend/public/photos/cities'
OUT.mkdir(parents=True, exist_ok=True)
CITY_LIST = ROOT / 'cw2/frontend/public/photos/cities/cities.json'

UA = 'TravelRatings-CW2/1.0 (coursework photo set; contact: coursework@example.invalid)'
OVERRIDES = {
    'New York': 'New York City', 'Ayutthaya': 'Ayutthaya (city)',
    'Phuket': 'Phuket province', 'Queenstown': 'Queenstown, New Zealand',
    'Faro': 'Faro, Portugal',
}
REJECT = re.compile(r'(map|locator|logo|coat[ _]of[ _]arms|flag|seal|emblem|diagram|plan|blank|svg)', re.I)


def api(params):
    url = 'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json'})
    request = urllib.request.Request(url, headers={'User-Agent': UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.loads(response.read().decode())
        except Exception:
            if attempt == 2:
                raise
            time.sleep(1 + attempt)


def first_page(payload):
    pages = payload.get('query', {}).get('pages', {})
    return next(iter(pages.values()), {})


def candidate_file(city):
    payload = api({'action': 'query', 'titles': city, 'prop': 'pageimages', 'pithumbsize': 1200, 'redirects': 1})
    name = first_page(payload).get('pageimage', '')
    if name and not REJECT.search(name):
        return name
    listing = api({'action': 'query', 'titles': city, 'prop': 'images', 'imlimit': 30, 'redirects': 1})
    for item in first_page(listing).get('images', []):
        title = item.get('title', '')
        if title.lower().endswith(('.jpg', '.jpeg')) and not REJECT.search(title):
            return title.removeprefix('File:')
    return ''


def metadata(file_title):
    payload = api({'action': 'query', 'titles': 'File:' + file_title,
                   'prop': 'imageinfo', 'iiprop': 'extmetadata|url', 'iiurlwidth': 1200})
    info = first_page(payload).get('imageinfo', [{}])[0]
    meta = info.get('extmetadata', {})
    strip = lambda key: re.sub(r'<[^>]+>', '', str(meta.get(key, {}).get('value', ''))).strip()
    return {
        'author': strip('Artist'), 'license': strip('LicenseShortName'),
        'license_url': strip('LicenseUrl'), 'description': strip('ImageDescription')[:200],
        'file_page': info.get('descriptionurl', ''),
        'download': info.get('thumburl') or info.get('url', ''),
    }


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def fetch(city, country):
    target = OUT / f'{slug(city)}.jpg'
    record = {'city': city, 'country': country, 'file': f'/photos/cities/{target.name}'}
    try:
        file_title = candidate_file(OVERRIDES.get(city, city))
        if not file_title:
            return None, city
        meta = metadata(file_title)
        if not target.exists():
            if not meta['download']:
                return None, city
            request = urllib.request.Request(meta['download'], headers={'User-Agent': UA})
            with urllib.request.urlopen(request, timeout=45) as response:
                raw = response.read()
            image = Image.open(BytesIO(raw)).convert('RGB')
            if image.width > 960:
                image = image.resize((960, round(image.height * 960 / image.width)), Image.LANCZOS)
            image.save(target, 'JPEG', quality=82, optimize=True, progressive=True)
        record.update({k: meta[k] for k in ('author', 'license', 'license_url', 'file_page', 'description')})
        return record, None
    except Exception:
        return None, city


def main():
    workers = int(__import__('os').environ.get('WORKERS', '2'))
    cities = json.loads(CITY_LIST.read_text()) if CITY_LIST.exists() else []
    if not cities:
        raise SystemExit('missing cities.json next to the photo folder')
    sources, missing = [], []
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        for index, (record, failed) in enumerate(pool.map(lambda c: fetch(*c), cities), 1):
            if record:
                sources.append(record)
                print(f'{index:>3}/{len(cities)} {record["city"]:<22} {record["license"]}', flush=True)
            else:
                missing.append(failed)
                print(f'{index:>3}/{len(cities)} {failed:<22} failed', flush=True)
    (OUT / 'SOURCES.json').write_text(json.dumps({
        'generated': time.strftime('%Y-%m-%d'),
        'source': 'Wikimedia Commons via the MediaWiki API',
        'usage': 'Coursework, non-commercial. Each photograph keeps its licence and attribution.',
        'photos': sorted(sources, key=lambda item: item['city'])}, indent=2, ensure_ascii=False), encoding='utf-8')
    print(f'\nphotos: {len(sources)}   missing: {len(missing)}')
    if missing:
        print('missing:', ', '.join(missing))


if __name__ == '__main__':
    main()
