# Travel photography

## Category covers

The six category covers (attraction, cafe, journey, museum, park, restaurant) come from images.unsplash.com and are self-hosted under the Unsplash License: https://unsplash.com/license. `SOURCES.json` preserves the exact download URLs, descriptions and SHA-256 hashes.

## Destination photographs

`cities/` holds one photograph for each fixture city, collected through the MediaWiki API from Wikimedia Commons and resized locally. Each file keeps the licence recorded on its Commons file page; `cities/SOURCES.json` lists the photographer, licence, licence URL and file page for every city.

## Place photographs

`places/` holds two photographs for each city and place category, collected through Openverse, Wikimedia Commons and Unsplash and resized locally. `places/SOURCES.json` records the title, creator, licence, licence URL and source page for every file. The set accepts only licences that allow reuse with attribution and modification: CC BY, CC BY-SA, CC0 and public-domain marks. Files under share-alike licences stay under the same licence. The two replacement Aalborg cafe covers use the Unsplash License; their source URLs and category-only matching are recorded per file.

## Use

Photography provides travel atmosphere and destination covers. A photograph is not a verified depiction of an individual listing; place records in the fixture dataset are synthetic, and the photographs are matched by city and category where available; category-only covers are identified in the per-file source records. Image selection was made by the project; where a source records no photographer name, `SOURCES.json` leaves the creator field empty rather than asserting one.
