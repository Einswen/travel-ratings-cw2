"""Reproducible Travel Ratings dataset fixtures."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import argparse
import hashlib
import json
import math
import random
from datetime import datetime, timezone, timedelta
from bson import ObjectId, json_util
from werkzeug.security import generate_password_hash
from travel_api import create_app, ensure_indexes

GROUPS = [
 ('United Kingdom', -0.1276, 51.5072, 'London|Edinburgh|Manchester|Belfast|Bristol'),
 ('France', 2.3522, 48.8566, 'Paris|Lyon|Nice|Bordeaux|Marseille'),
 ('Germany', 13.405, 52.52, 'Berlin|Munich|Hamburg|Cologne|Dresden'),
 ('Italy', 12.4964, 41.9028, 'Rome|Milan|Venice|Florence|Naples'),
 ('Spain', -3.7038, 40.4168, 'Madrid|Barcelona|Seville|Valencia|Bilbao'),
 ('Portugal', -9.1393, 38.7223, 'Lisbon|Porto|Coimbra|Faro|Braga'),
 ('Japan', 139.6917, 35.6895, 'Tokyo|Kyoto|Osaka|Nagoya|Fukuoka'),
 ('China', 116.4074, 39.9042, 'Beijing|Shanghai|Xian|Chengdu|Hangzhou'),
 ('South Korea', 126.978, 37.5665, 'Seoul|Busan|Incheon|Daegu|Daejeon'),
 ('Thailand', 100.5018, 13.7563, 'Bangkok|Chiang Mai|Phuket|Ayutthaya|Pattaya'),
 ('United States', -74.006, 40.7128, 'New York|Boston|Chicago|Seattle|San Francisco'),
 ('Canada', -79.3832, 43.6532, 'Toronto|Vancouver|Montreal|Ottawa|Quebec City'),
 ('Australia', 151.2093, -33.8688, 'Sydney|Melbourne|Brisbane|Perth|Adelaide'),
 ('New Zealand', 174.7633, -36.8485, 'Auckland|Wellington|Christchurch|Queenstown|Dunedin'),
 ('Netherlands', 4.9041, 52.3676, 'Amsterdam|Rotterdam|Utrecht|The Hague|Delft'),
 ('Belgium', 4.3517, 50.8503, 'Brussels|Bruges|Ghent|Antwerp|Leuven'),
 ('Switzerland', 8.5417, 47.3769, 'Zurich|Geneva|Basel|Bern|Lucerne'),
 ('Austria', 16.3738, 48.2082, 'Vienna|Salzburg|Innsbruck|Graz|Linz'),
 ('Sweden', 18.0686, 59.3293, 'Stockholm|Gothenburg|Malmo|Uppsala|Lund'),
 ('Denmark', 12.5683, 55.6761, 'Copenhagen|Aarhus|Odense|Aalborg|Roskilde')]
CATEGORIES = ['Attraction', 'Restaurant', 'Museum', 'Park', 'Cafe']
PASSWORDS = {'admin': 'CourseworkAdmin!2026', 'alice': 'CourseworkAlice!2026', 'bob': 'CourseworkBob!2026'}
COORDINATES_PATH = Path(__file__).resolve().parents[1] / 'data' / 'city_coordinates.json'
PLACE_LABELS = {
    'Attraction': ['Panorama Point', 'Discovery Centre', 'Market Quarter Walk', 'Riverside Lookout',
                   'Cultural Passage', 'City View Terrace', 'Heritage Courtyard', 'Festival Square'],
    'Restaurant': ['Garden Table', 'Lantern Kitchen', 'Seasonal Plate', 'Neighbourhood Dining Room',
                   'Market House', 'Terrace Kitchen', 'Harvest Room', 'Local Pantry'],
    'Museum': ['City Story Museum', 'Design Archive', 'Science Gallery', 'Living History Centre',
               'Community Collection', 'Art and Memory Museum', 'Innovation Hall', 'Local Heritage Room'],
    'Park': ['Riverside Green', 'Botanical Walk', 'Community Gardens', 'Lakeside Park',
             'Meadow Trail', 'Woodland Square', 'Urban Nature Reserve', 'Hilltop Gardens'],
    'Cafe': ['Corner Roastery', 'Reading Room Cafe', 'Courtyard Coffee', 'Morning Cup',
             'Workshop Cafe', 'Garden Espresso Bar', 'Neighbourhood Bakery Cafe', 'Station Coffee Room'],
}
STREETS = ['Market Lane', 'Museum Road', 'Garden Street', 'Station Avenue', 'Riverside Walk',
           'Library Square', 'Orchard Road', 'Canal Street', 'Civic Way', 'Harbour Lane',
           'Gallery Street', 'Park View', 'Bridge Road', 'College Lane', 'The Crescent',
           'High Street', 'Kingfisher Way', 'Maple Avenue', 'Foundry Road', 'Victoria Place']
RATING_TEXT = {
    1: ['The visit did not match the listing details.', 'The overall experience needs substantial improvement.',
        'Several basic visitor needs were not met.'],
    2: ['The experience was uneven and some details need attention.', 'There were useful elements, but the visit felt inconsistent.',
        'The venue has potential, although several practical issues remain.'],
    3: ['The visit was straightforward and broadly met expectations.', 'The experience was satisfactory with a few clear limitations.',
        'The venue delivered a reasonable visit without standing out.'],
    4: ['The visit was well organised and enjoyable.', 'The venue provided a strong experience with only minor issues.',
        'Most parts of the visit worked very well.'],
    5: ['The experience was excellent from arrival to departure.', 'The venue delivered an exceptionally welcoming visit.',
        'The visit exceeded expectations in several ways.'],
}
REVIEW_DETAILS = [
    'Signage made the main facilities easy to find.', 'Staff communication was clear and helpful.',
    'The information provided before arrival was accurate.', 'The layout supported a relaxed visit.',
    'Queues moved efficiently during the visit.', 'Accessibility information was easy to understand.',
    'The atmosphere suited both short and longer visits.', 'The pricing was explained clearly.',
    'Public transport directions were useful.', 'The busiest areas were managed sensibly.',
    'Facilities were clean and well maintained.', 'The visit worked well for a small group.',
    'Opening information matched the actual experience.', 'Wayfinding could be clearer at peak times.',
    'Seating and rest areas were available when needed.', 'The online description set realistic expectations.',
    'The location was convenient for a city-centre itinerary.', 'Service remained consistent throughout the visit.',
    'The venue offered enough detail without feeling overwhelming.', 'The experience felt good value for the time spent.',
]
REVIEW_CONTEXT = [
    'The visit took place during a weekend period.', 'Advance bookings were available.',
    'The venue was quieter early in the day.', 'Accessibility details were available online.',
    'The visit fitted into a half-day itinerary.', 'Public transport served the location.',
    'Rest areas supported family visits.', 'The quieter areas provided additional exhibits.',
    'Visitor information was available on site.', 'The visit followed a relaxed pace.',
]
REPLY_TEXT = [
    'Thank you for the detailed feedback; it helps improve the visitor information for this listing.',
    'Thank you for sharing this experience; the practical points have been recorded.',
    'We appreciate the review and the detailed observations.',
    'Thank you for commenting on accessibility and wayfinding; those details are useful to other visitors.',
    'We appreciate the balanced feedback and will use it to keep the listing information clear.',
]


def ident(label):
    return ObjectId(hashlib.sha256(label.encode()).hexdigest()[:24])


def load_city_coordinates():
    if not COORDINATES_PATH.exists():
        raise SystemExit('Missing data/city_coordinates.json. Run scripts/fetch_city_coordinates.py first.')
    snapshot = json.loads(COORDINATES_PATH.read_text())
    cities = snapshot.get('cities', {})
    expected = {name for _, _, _, names in GROUPS for name in names.split('|')}
    missing = expected - set(cities)
    if missing:
        raise SystemExit('Coordinate snapshot is incomplete: ' + ', '.join(sorted(missing)))
    return snapshot


def offset_coordinate(lon, lat, distance_km, bearing_degrees):
    """Return a small deterministic point around a real city centre."""
    radius_km = 6371.0088
    angular = distance_km / radius_km
    bearing = math.radians(bearing_degrees)
    lat1 = math.radians(lat)
    lon1 = math.radians(lon)
    lat2 = math.asin(math.sin(lat1) * math.cos(angular) +
                     math.cos(lat1) * math.sin(angular) * math.cos(bearing))
    lon2 = lon1 + math.atan2(math.sin(bearing) * math.sin(angular) * math.cos(lat1),
                             math.cos(angular) - math.sin(lat1) * math.sin(lat2))
    return [round(math.degrees(lon2), 6), round(math.degrees(lat2), 6)]


def map_image_url(coords, zoom):
    lon, lat = coords
    return ('https://staticmap.openstreetmap.de/staticmap.php'
            f'?center={lat},{lon}&zoom={zoom}&size=800x500&maptype=mapnik'
            f'&markers={lat},{lon},red-pushpin')


def fixtures():
    rng = random.Random(661)
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    coordinate_snapshot = load_city_coordinates()
    # Reuse one password hash for the visitor fixtures.
    visitor_hash = generate_password_hash('CourseworkVisitor!2026')
    users = []
    for name in list(PASSWORDS) + [f'visitor_{i:02}' for i in range(40)]:
        users.append({'_id': ident('user:'+name), 'username': name, 'display_name': name.title(),
            'password_hash': generate_password_hash(PASSWORDS[name]) if name in PASSWORDS else visitor_hash,
            'role': 'admin' if name=='admin' else 'user', 'active': True, 'created_at': start})
    cities = []
    global_city_index = 0
    for country, _, _, names in GROUPS:
        for city_index, name in enumerate(names.split('|')):
            source = coordinate_snapshot['cities'][name]
            coords = [source['longitude'], source['latitude']]
            c = {'_id': ident('city:'+name), 'name': name, 'country': country,
                 'description': (f'{name}, {country}, contains ten place records across attractions, '
                                 'restaurants, museums, parks and cafes.'),
                 'location': {'type':'Point', 'coordinates': coords},
                 'image_url': map_image_url(coords, 11),
                 'synthetic': True,
                 'places': [], 'version': 0, 'created_at': start}
            for i in range(10):
                cat = CATEGORIES[i % len(CATEGORIES)]
                label_pool = PLACE_LABELS[cat]
                label = label_pool[(global_city_index * 3 + i // len(CATEGORIES)) % len(label_pool)]
                place_name = f'{name} {label}'
                place_coords = offset_coordinate(coords[0], coords[1], 0.8 + i * 0.43, 31 + i * 137)
                access_text = 'step-free visitor access' if i % 3 != 0 else 'limited step-free access'
                description = (f'{place_name} is a {cat.lower()} entry in {name} with {access_text}, '
                               f'price level {i % 5}, mapped location details and visitor feedback.')
                p = {'_id': ident(f'place:{name}:{i}'), 'name': place_name, 'category': cat,
                     'address': f'{18 + i * 7} {STREETS[(global_city_index + i * 2) % len(STREETS)]}, {name}',
                     'description': description,
                     'location': {'type':'Point', 'coordinates': place_coords},
                     'image_url': map_image_url(place_coords, 15),
                     'synthetic': True,
                     'accessible': i%3!=0, 'price_level': i%5, 'reviews': [], 'created_at': start}
                for j in range(rng.randint(3,5)):
                    author = users[1+rng.randrange(len(users)-1)]
                    date = start+timedelta(days=rng.randrange(280), seconds=i*100+j)
                    rating = rng.randint(1,5)
                    tone_index = rng.randrange(3)  # Maintain the fixture random stream.
                    comment = (f'{place_name}: {RATING_TEXT[rating][tone_index]} '
                               f'{REVIEW_DETAILS[(global_city_index * 7 + i * 3 + j) % len(REVIEW_DETAILS)]} '
                               f'{REVIEW_CONTEXT[(global_city_index + i + j * 3) % len(REVIEW_CONTEXT)]}')
                    r = {'_id': ident(f'review:{name}:{i}:{j}'), 'user_id': author['_id'],
                         'rating': rating, 'comment': comment,
                         'synthetic': True,
                         'created_at': date, 'replies': [], 'likes': []}
                    if j%2==0:
                        r['replies'].append({'_id': ident(f'reply:{name}:{i}:{j}'), 'user_id': users[2]['_id'],
                            'text': (REPLY_TEXT[(global_city_index + i + j) % len(REPLY_TEXT)] +
                                     f' Reference: {place_name}.'), 'synthetic': True,
                            'created_at': date+timedelta(hours=1)})
                    for k in range(j%3):
                        r['likes'].append({'_id': ident(f'like:{name}:{i}:{j}:{k}'),
                            'user_id': users[k+1]['_id'], 'created_at': date+timedelta(hours=2)})
                    p['reviews'].append(r)
                c['places'].append(p)
            cities.append(c)
            global_city_index += 1
    return cities, users


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--reset', action='store_true', help='Replace only the named coursework database.')
    args = parser.parse_args()
    app = create_app()
    db = app.extensions['db']
    if not db.name.startswith('travel_ratings'):
        raise SystemExit('Seed restricted to databases named travel_ratings*.')
    if db.cities.count_documents({}) or db.users.count_documents({}):
        if not args.reset:
            raise SystemExit('Database already populated. The --reset flag replaces travel_ratings* records.')
        for collection in ['cities', 'users', 'audit_log', 'revoked_tokens']:
            db[collection].delete_many({})
    cities, users = fixtures()
    db.cities.insert_many(cities)
    db.users.insert_many(users)
    ensure_indexes(db)
    # Materialize empty supporting collections so mongoexport covers every collection.
    for collection in ['audit_log', 'revoked_tokens']:
        if collection not in db.list_collection_names():
            db.create_collection(collection)
    Path('data').mkdir(exist_ok=True)
    for name, docs in [('cities', cities), ('users', users)]:
        Path(f'data/{name}.seed.json').write_text(json_util.dumps(docs, indent=2))
    print({'cities': len(cities), 'places': sum(len(c['places']) for c in cities),
           'reviews': sum(len(p['reviews']) for c in cities for p in c['places']), 'users':len(users)})


if __name__=='__main__':
    main()
