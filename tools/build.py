from pathlib import Path
import subprocess,sys,json
root=Path(__file__).resolve().parents[1];creator=Path(r'C:/ProgramData/cocos/editors/Creator/3.8.8/CocosCreator.exe')
log=root/'temp/release-build.log';log.parent.mkdir(exist_ok=True)
with log.open('w',encoding='utf-8') as f:
 p=subprocess.Popen([str(creator),'--project',str(root),'--build','configPath='+str(root/'tools/build-web.json')],cwd=root,stdout=f,stderr=subprocess.STDOUT,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
 print('Build process',p.pid,flush=True)
 code=p.wait(timeout=600)
text=log.read_text(encoding='utf-8',errors='replace')
if code not in (0,36) or 'build Task (web-desktop) Finished' not in text or not (root/'build/web-desktop/index.html').exists():
 print(text[-5000:]);raise SystemExit('Creator build failed: '+str(code))
subprocess.run([sys.executable,str(root/'tools/finish_web.py')],cwd=root,check=True)
(root/'tests/build-result.json').write_text(json.dumps({'exitCode':code,'log':str(log),'completed':True},indent=2),encoding='utf-8')
print('Playable web build complete',flush=True)
