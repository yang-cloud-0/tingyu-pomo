from pathlib import Path
import json,time,subprocess,os
root=Path(__file__).resolve().parents[1];profile=Path.home()/'.Cocos/profiles/project.json'
profile.parent.mkdir(parents=True,exist_ok=True);(root/'temp').mkdir(exist_ok=True)
d=json.loads(profile.read_text(encoding='utf-8')) if profile.exists() else {'map':{}}
d.setdefault('map',{})[str(root)]={'type':'3D','version':'3.8.8','otime':int(time.time()*1000),'mtime':int(time.time()*1000),'description':'听雨破墨 · 无限漫游 / 随心天气 / 永久修炼','progress':'idle','state':'success','image':'../image/2.0/project-default-image.png','path':str(root.parent),'name':root.name}
profile.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
log=open(root/'temp/editor-open.log','a',encoding='utf-8')
subprocess.Popen([r'C:/ProgramData/cocos/editors/Creator/3.8.8/CocosCreator.exe','--project',str(root)],cwd=root,stdout=log,stderr=log)
