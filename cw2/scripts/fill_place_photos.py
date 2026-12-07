"""Fill city/category pairs that still lack two photographs.

Tries several query forms per pair and accepts a candidate when the city or the
category appears in its title or tags. Appends to the existing SOURCES.json.
Usage: python cw2/scripts/fill_place_photos.py
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fetch_place_photos as base  # noqa: E402

KEYWORD = {
    'museum': r'\b(museum|gallery|exhibition)\b',
    'park': r'\b(park|garden|botanic|forest|green)\b',
    'cafe': r'\b(caf[eé]|coffee|bakery|tea)\b',
    'restaurant': r'\b(restaurant|dining|cuisine|kitchen|bistro|izakaya|sushi|ramen)\b',
    'attraction': r'\b(landmark|temple|shrine|castle|church|cathedral|tower|bridge|square|monument|palace|street|old town)\b',
}


def incomplete():
    combos = json.loads((base.OUT / 'combos.json').read_text())
    rows = []
    for combo in combos:
        folder = base.OUT / base.slug(combo['city'])
        count = len(list(folder.glob(f"{combo['category'].lower()}-*.jpg"))) if folder.exists() else 0
        if count < base.PER_PAIR:
            rows.append((combo, count))
    return rows


def keep(result, city, category):
    if base.REJECT.search(result.get('title') or ''):
        return False
    if result.get('license') not in base.ACCEPT:
        return False
    if (result.get('width') or 0) < 500:
        return False
    text = base.text_of(result)
    return city.split()[0].lower() in text or re.search(KEYWORD[category.lower()], text) is not None


def main():
    existing = base.OUT / 'SOURCES.json'
    if existing.exists():
        base.RECORDS.extend(json.loads(existing.read_text()).get('photos', []))
    rows = incomplete()
    print(f'缺图组合 {len(rows)}')
    filled = 0
    for combo, have in rows:
        city, category = combo['city'], combo['category']
        folder = base.OUT / base.slug(city)
        folder.mkdir(parents=True, exist_ok=True)
        saved = have
        seen = set()
        for variant in (f'{city} {category.lower()}', f'{category.lower()} {city}', city):
            if saved >= base.PER_PAIR:
                break
            for page in (1, 2):
                if saved >= base.PER_PAIR:
                    break
                for result in base.search(variant, page):
                    if saved >= base.PER_PAIR:
                        break
                    if result['url'] in seen or not keep(result, city, category):
                        continue
                    seen.add(result['url'])
                    target = folder / f'{category.lower()}-{saved + 1}.jpg'
                    if target.exists() or not base.download(result, target):
                        continue
                    base.RECORDS.append({
                        'city': city, 'country': combo['country'], 'category': category,
                        'file': f'/photos/places/{base.slug(city)}/{target.name}',
                        'title': result.get('title'), 'creator': result.get('creator') or '',
                        'license': f"{result['license'].upper()} {result.get('license_version', '')}".strip(),
                        'license_url': result.get('license_url') or '',
                        'source': result.get('foreign_landing_url') or result.get('detail_url') or '',
                    })
                    saved += 1
                    filled += 1
        print(f'{city:<18} {category:<11} {have}->{saved}', flush=True)
        base.write_sources()
    print(f'\n补入 {filled} 张')


if __name__ == '__main__':
    main()
