import json,subprocess
bad=0
for c in ['feats','actions','spells','equipment']:
  j=json.load(open(f'/tmp/PF2e-publish/dev/data/store/{c}.json'));d={}
  old={x['_id']:x.get('name_ko') for x in json.loads(subprocess.run(['git','show',f'596a68e~1:dev/data/store/{c}.json'],capture_output=True,text=True,cwd='/tmp/PF2e-publish').stdout)}
  for x in j: d.setdefault(x.get('name_ko'),{})[x['name_en']]=x
  for k,v in d.items():
    if len(v)>1 and any(old.get(x['_id'])!=k for x in v.values()): print('겹침',c,k,[(e,x.get('_pack'),x['system'].get('publication',{}).get('title')) for e,x in v.items()])
