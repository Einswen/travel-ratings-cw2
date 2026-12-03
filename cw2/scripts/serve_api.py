"""Serve the unchanged CW1 API against a separate CW2 database."""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from travel_api import create_app, ensure_indexes

app = create_app({
    'MONGO_URI': os.getenv('CW2_MONGO_URI', 'mongodb://127.0.0.1:27019'),
    'DB_NAME': os.getenv('CW2_DB_NAME', 'travel_ratings_cw2'),
})
if __name__ == '__main__':
    ensure_indexes(app.extensions['db'])
    app.run(host='127.0.0.1', port=5002, debug=False)
