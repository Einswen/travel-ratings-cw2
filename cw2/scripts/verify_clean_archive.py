"""Extract the code archive and verify reproducible dependency installation/build/tests."""
import hashlib,json,os,shutil,subprocess,tempfile
from pathlib import Path
from zipfile import ZipFile
root=Path(__file__).resolve().parents[1]
bundle=root/'deliverables/Travel_Ratings_Frontend.zip'
(root/'runtime').mkdir(exist_ok=True)
work=Path(tempfile.mkdtemp(prefix='archive-rebuild-',dir=root/'runtime'))
result={'source':bundle.name,'sha256':hashlib.sha256(bundle.read_bytes()).hexdigest(),'commands':[],'passed':False}
try:
 with ZipFile(bundle) as archive:archive.extractall(work)
 with (root/'evidence/clean-rebuild.txt').open('w') as log:
  for command in [['npm','ci','--offline','--no-audit'],['npm','run','build'],['npm','run','test:ci']]:
   log.write('\n'+' '.join(command)+'\n');log.flush()
   run=subprocess.run(command,cwd=work/'Travel_Ratings_Frontend',stdout=log,stderr=subprocess.STDOUT)
   result['commands'].append({'command':command,'exit_code':run.returncode})
   if run.returncode:raise RuntimeError('Extracted archive verification failed')
 result['passed']=True
finally:
 (root/'evidence/clean-rebuild.json').write_text(json.dumps(result,indent=2))
 if result['passed']:shutil.rmtree(work)
print(json.dumps(result,indent=2))
