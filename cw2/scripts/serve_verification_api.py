"""Run unchanged CW1 API on a temporary database clone for frontend verification."""
import sys,json,hashlib
from pathlib import Path
from datetime import datetime,timezone
from pymongo import MongoClient
from bson import BSON
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from travel_api import create_app,ensure_indexes
name='travel_ratings_frontend_verification_'+datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')
client=MongoClient('mongodb://127.0.0.1:27019');source=client['travel_ratings_cw2'];target=client[name]
assert name not in client.list_database_names()
def snapshot():
 return {collection:{'count':source[collection].count_documents({}),'sha256':hashlib.sha256(b''.join(BSON.encode(d) for d in source[collection].find().sort('_id',1))).hexdigest()} for collection in ['cities','users','audit_log']}
before=snapshot()
for collection in source.list_collection_names():
 docs=list(source[collection].find())
 if docs:target[collection].insert_many(docs)
 else:target.create_collection(collection)
ensure_indexes(target)
state=ROOT/'cw2/runtime/verification-runtime.json';state.write_text(json.dumps({'database':name,'api_port':5003,'web_port':4201},indent=2))
app=create_app({'MONGO_URI':'mongodb://127.0.0.1:27019','DB_NAME':name})
try:app.run(host='127.0.0.1',port=5003,debug=False,use_reloader=False)
finally:
 client.drop_database(name)
 after=snapshot();report={'source_unchanged':before==after,'before':before,'after':after,'temporary_database_removed':name not in client.list_database_names()}
 (ROOT/'cw2/evidence/verification-isolation.json').write_text(json.dumps(report,indent=2));client.close();assert report['source_unchanged'];print('Temporary verification database removed; original dataset unchanged.')
