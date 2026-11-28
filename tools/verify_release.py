from pathlib import Path
import subprocess,sys,json,hashlib,datetime,urllib.request
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence/v2';out.mkdir(parents=True,exist_ok=True)
tsc=r'C:/ProgramData/cocos/editors/Creator/3.8.8/resources/resources/3d/engine/node_modules/typescript/lib/tsc.js'
results={}
resume_from=sys.argv[sys.argv.index('--from')+1] if '--from' in sys.argv else None
source_stamp=max([p.stat().st_mtime for p in (root/'assets/scripts').glob('*.ts')]+[(root/'build/web-desktop/src/settings.json').stat().st_mtime])

def run(name,args,report=None):
 global resume_from
 if resume_from and name!=resume_from:
  previous=root/report if report else out/(name+'-results.json')
  assert previous.exists() and previous.stat().st_mtime>=source_stamp, 'Cannot reuse stale gate '+name
  data=json.loads(previous.read_text(encoding='utf-8'));assert not data.get('errors'),data
  results[name]={'count':len(data['checks']),'report':str(previous.relative_to(root))}
  print('Reused current-source gate '+name+' '+str(results[name]['count']),flush=True);return
 if resume_from==name:resume_from=None
 print('Running '+name,flush=True)
 result=subprocess.run(args,cwd=root,text=True,encoding='utf-8',errors='replace',capture_output=True)
 (out/(name+'-output.log')).write_text(result.stdout+result.stderr,encoding='utf-8')
 if result.returncode:print((result.stdout+result.stderr)[-4500:]);raise SystemExit(name+' failed')
 if report:
  data=json.loads((root/report).read_text(encoding='utf-8'));assert not data.get('errors'),data;results[name]={'count':len(data['checks']),'report':report}
 else:
  checks=[s[5:] for s in result.stdout.splitlines() if s.startswith('PASS ')];results[name]={'count':len(checks)}
  (out/(name+'-results.json')).write_text(json.dumps({'checks':checks,'errors':[]},ensure_ascii=False,indent=2),encoding='utf-8')
 print('PASS '+name+' '+str(results[name]['count']),flush=True)
with urllib.request.urlopen('http://127.0.0.1:8768/__tingyu_health') as response:assert json.load(response)['root']==str(root)
assert json.loads((root/'build/web-desktop/src/settings.json').read_text(encoding='utf-8'))['screen']['exactFitScreen'] is True
run('typecheck',['node',tsc,'--noEmit','-p','tsconfig.json'])
run('compile-model',['node',tsc,*['assets/scripts/'+s+'.ts' for s in ['GameModel','SaveStore','World','Assist','Ranked','RankedRival']],'--target','ES2020','--module','commonjs','--outDir','tests/compiled','--skipLibCheck'])
for name in ['model','world','combat','systems']:run(name,['node','tests/'+name+'.test.cjs'])
# Browser suites run sequentially to keep focus and GPU load stable.
for name,script,report in [
 ('browser','browser_gameplay','tests/evidence/browser-results.json'),
 ('weather','weather_browser','tests/evidence/weather-results.json'),
 ('touch','touch_matrix','tests/evidence/v2/touch-matrix-results.json'),
 ('experience','experience_browser','tests/evidence/v2/experience-results.json'),
 ('ranked-match','ranked_match','tests/evidence/v2/ranked-match-results.json'),
 ('recovery','recovery_browser','tests/evidence/recovery-results.json')]:run(name,[sys.executable,'tests/'+script+'.py'],report)
acceptance={'date':datetime.datetime.now().isoformat(),'version':json.loads((root/'package.json').read_text(encoding='utf-8'))['version'],'results':results,'total':sum(v['count'] for v in results.values()),'limits':['Touch verified in emulated phone viewports and pixel densities; physical phone not certified','Membership is a clearly labelled free local experience','Ranked mode is a real local AI shadow race; no network players or payments'],'sha256':{str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'assets/scripts').glob('*.ts')}}
(root/'tests/final-acceptance-v2.json').write_text(json.dumps(acceptance,ensure_ascii=False,indent=2),encoding='utf-8')
print('Verified checks '+str(acceptance['total']),flush=True)
