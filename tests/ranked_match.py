from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,math
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence/v2'
expr="window.cc.director.getScene().getChildByName('Canvas').getComponent('ArenaGame')"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist'])
 page=b.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8768/',wait_until='networkidle');page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000)
 page.mouse.click(185,468);page.wait_for_timeout(200);page.mouse.click(420,650);page.wait_for_timeout(300);page.mouse.click(465,132);page.mouse.click(465,132)
 held=set();charging=False;captured=False;start=time.monotonic()
 while time.monotonic()-start<65:
  data=page.evaluate('()=>{const a='+expr+';return {page:a.page,p:a.model.player,enemies:a.model.enemies,cd:a.model.cd,time:a.model.elapsed};}')
  if data['page']=='results':break
  me=data['p'];enemies=data['enemies'];target=min(enemies,key=lambda e:math.hypot(e['x']-me['x'],e['y']-me['y'])) if enemies else None
  mx,my=math.cos(data['time']*.12),math.sin(data['time']*.12)
  if target:
   dx,dy=target['x']-me['x'],target['y']-me['y'];distance=math.hypot(dx,dy) or 1
   approach=1 if distance>135 else -1 if distance<75 else 0
   mx,my=dx/distance*approach-dy/distance*.65,dy/distance*approach+dx/distance*.65
   if distance<210 and data['cd']['heavy']==0 and not charging:page.keyboard.down('k');charging=True
  danger=False
  for e in enemies:
   if e['state']=='windup':
    dx,dy=me['x']-e['aim']['x'],me['y']-e['aim']['y'];distance=math.hypot(dx,dy)
    if distance<145:mx+=dx/(distance or 1)*3;my+=dy/(distance or 1)*3;danger=True
  desired=set()
  if mx>.2:desired.add('d')
  if mx<-.2:desired.add('a')
  if my>.2:desired.add('w')
  if my<-.2:desired.add('s')
  for key in held-desired:page.keyboard.up(key)
  for key in desired-held:page.keyboard.down(key)
  held=desired
  if charging and (me['charge']>=1.1 or not me['charging']):page.keyboard.up('k');charging=False
  for key in ['j','q','e','r','g','t','1']:page.keyboard.press(key)
  if danger:page.keyboard.press('l')
  if data['time']>40 and not captured:page.screenshot(path=str(out/'rank-live.png'));captured=True
  page.wait_for_timeout(110)
 for key in held:page.keyboard.up(key)
 page.keyboard.up('k')
 report=page.evaluate('()=>{const a='+expr+';return {page:a.page,elapsed:a.model.elapsed,kills:a.model.kills,hp:a.model.player.hp,rivalKills:a.rival.model.kills,rivalScore:a.rival.score,record:a.profile.rank?.history[0],matches:a.profile.rank?.matches};}')
 checks=[('complete real ranked round through keyboard controls',report['page']=='results'),('actual AI opponent fights during match',report['rivalKills']>0),('one stored rank result',report['matches']==1),('rating compares actual AI score',report['record']['target']==report['rivalScore']),('no runtime errors',not errors)]
 for label,ok in checks:assert ok,(label,report,errors);print('PASS',label,flush=True)
 page.screenshot(path=str(out/'rank-played-result.png'));report.update(checks=[s for s,v in checks],errors=errors,scope='Real-time 3x ranked round; only mouse and keyboard input, no health/currency/time fixtures')
 (out/'ranked-match-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');b.close()
