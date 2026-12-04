"""Compare real browser request evidence with CW1's registered business routes."""
import sys,re,json
from pathlib import Path
root=Path(__file__).resolve().parents[2];sys.path.insert(0,str(root))
from travel_api import create_app
cw2=root/'cw2'
observed=set()
for filename in ['browser-results.json','extended-browser-results.json','journey-browser-results.json']:
 report=json.loads((cw2/'evidence'/filename).read_text())
 assert all(x['status']=='passed' for x in report['checks'])
 if not filename.startswith('browser-results'):assert report['passed']
 observed.update(report.get('endpointCalls',[]))
normal=lambda path:re.sub(r'<[^>]+>','{id}',path)
rows=[]
for rule in create_app().url_map.iter_rules():
 if not rule.rule.startswith('/api/v1/'):continue
 for method in sorted(rule.methods-{'HEAD','OPTIONS'}):
  key=method+' '+normal(rule.rule)
  rows.append({'method':method,'path':rule.rule,'browser_request_observed':key in observed})
rows.sort(key=lambda row:(row['path'],row['method']))
result={'business_method_path_count':len(rows),'browser_observed_count':sum(r['browser_request_observed'] for r in rows),'rows':rows}
(cw2/'evidence/api-coverage.json').write_text(json.dumps(result,indent=2))
print(json.dumps({k:v for k,v in result.items() if k!='rows'},indent=2))
for row in rows:
 if not row['browser_request_observed']:print('MISSING',row['method'],row['path'])
assert result['browser_observed_count']==len(rows),'Not every CW1 method/path was observed from the browser UI'
