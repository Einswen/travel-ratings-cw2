"""Write src/app/shared/city-photos.ts from the downloaded city photographs."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'cw2/frontend/public/photos/cities/SOURCES.json'
TARGET = ROOT / 'cw2/frontend/src/app/shared/city-photos.ts'


def key(name: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def main():
    photos = json.loads(SOURCES.read_text(encoding='utf-8'))['photos']
    entries = sorted({key(item['city']): item['file'] for item in photos}.items())
    lines = [
        '/** One licensed photograph per fixture city, keyed by lower-case city slug. */',
        'export const CITY_PHOTOS: Record<string, string> = {',
        *[f"  '{name}': '{file}'," for name, file in entries],
        '};',
        '',
        'export function cityPhoto(city: string | undefined): string | undefined {',
        '  return city ? CITY_PHOTOS[city.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")] : undefined;',
        '}',
        '',
    ]
    TARGET.write_text('\n'.join(lines), encoding='utf-8')
    print(f'{len(entries)} city photographs -> {TARGET.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
