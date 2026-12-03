"""Download self-hosted Unsplash photographs with traceable source and licence records."""
from pathlib import Path
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor
import json, hashlib
root=Path(__file__).resolve().parents[1]
folder=root/'frontend/public/photos'; folder.mkdir(exist_ok=True)
photos=[('journey','1470770841072-f978cf4d019e','Lakeside mountains and village'),('park','1441974231531-c6227db76b6e','Sunlit woodland'),('museum','1561214115-f2f134cc4912','Art museum interior'),('cafe','1501339847302-ac426a4a7cbb','Cafe interior'),('restaurant','1414235077428-338989a2e8c0','Restaurant dining'),('attraction','1464822759023-fed622ff2c3b','Mountain landscape')]
def fetch(row):
 name,identity,description=row
 url=f'https://images.unsplash.com/photo-{identity}?auto=format&fit=crop&w={1600 if name=="journey" else 800}&q=82'
 with urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=45) as response: data=response.read()
 assert len(data)>5000
 (folder/(name+'.jpg')).write_bytes(data)
 return {'file':name+'.jpg','description':description,'source':url,'provider':'Unsplash','licence':'Unsplash License','licence_url':'https://unsplash.com/license','sha256':hashlib.sha256(data).hexdigest()}
with ThreadPoolExecutor(max_workers=6) as pool: results=list(pool.map(fetch,photos))
(folder/'SOURCES.json').write_text(json.dumps(results,indent=2))
(folder/'LICENSE.md').write_text('''# Travel photography

These photographs are downloaded from the standard images.unsplash.com collection and self-hosted under the Unsplash License: https://unsplash.com/license. Unsplash permits free downloading and use, including commercial use, without mandatory attribution. The photographs must not be sold unmodified or compiled into a competing image service. SOURCES.json preserves the exact download URLs, descriptions and SHA-256 hashes.

Photography is used for travel atmosphere and category covers. A photograph is not a verified depiction of an individual listing. Image selection was made by the project; photographer names are not asserted where source metadata was unavailable.
''')
print('Saved',len(results),'photographs and licence/source records')
