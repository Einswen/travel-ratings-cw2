"""Bind each fixture place to its own photograph and write src/app/shared/place-photos.ts.

Places of the same city and category receive different files when two exist.
"""
import json
import re
from collections import defaultdict
from pathlib import Path

from pymongo import MongoClient

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'cw2/frontend/public/photos/places/SOURCES.json'
TARGET = ROOT / 'cw2/frontend/src/app/shared/place-photos.ts'


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def main():
    photos = json.loads(SOURCES.read_text(encoding='utf-8'))['photos']
    available = defaultdict(list)
    for item in photos:
        available[(slug(item['city']), item['category'].lower())].append(item['file'])
    for paths in available.values():
        paths.sort()

    db = MongoClient('mongodb://127.0.0.1:27019')['travel_ratings_cw2']
    rows = db.cities.aggregate([
        {'$unwind': '$places'},
        {'$project': {'_id': 0, 'city': '$name', 'category': '$places.category', 'place': '$places._id'}},
    ])
    grouped = defaultdict(list)
    for row in rows:
        grouped[(slug(row['city']), row['category'].lower())].append(str(row['place']))

    binding = {}
    for key, places in grouped.items():
        paths = available.get(key, [])
        if not paths:
            continue
        for index, place in enumerate(sorted(places)):
            binding[place] = paths[index % len(paths)]

    lines = ['/** Photograph bound to each fixture place by id. */',
             'export const PLACE_PHOTO_BY_ID: Record<string, string> = {']
    lines += [f"  '{place}': '{path}'," for place, path in sorted(binding.items())]
    lines += ['};', '',
              'export function placePhotoById(id: string | undefined): string | undefined {',
              '  return id ? PLACE_PHOTO_BY_ID[id] : undefined;',
              '}', '']
    TARGET.write_text('\n'.join(lines), encoding='utf-8')
    print(f'{len(binding)} places bound, {len(available)} city/category pairs covered')


if __name__ == '__main__':
    main()
