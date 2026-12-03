"""Populate the isolated database once, without changing CW1 files or records."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from scripts.seed import fixtures
from travel_api import create_app, ensure_indexes

app = create_app({'MONGO_URI': 'mongodb://127.0.0.1:27019', 'DB_NAME': 'travel_ratings_cw2'})
db = app.extensions['db']
if db.cities.count_documents({}) or db.users.count_documents({}):
    print('CW2 database already populated; existing records retained.')
else:
    cities, users = fixtures()
    db.cities.insert_many(cities)
    db.users.insert_many(users)
    print(f'Created {len(cities)} cities and {len(users)} accounts.')
ensure_indexes(db)
