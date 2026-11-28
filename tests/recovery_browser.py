from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence'
expr="window.cc.director.getScene().getChildByName('Canvas').getComponent('ArenaGame')"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist'])
 c=b.new_context(viewport={'width':1280,'height':720});page=c.new_page();errors=[];checks=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def state(code):return page.evaluate('()=>{const a='+expr+';'+code+'}')
 def ready():page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000)
 def ck(v,s):assert v,s;checks.append(s);print('PASS',s,flush=True)
 page.goto('http://127.0.0.1:8768/',wait_until='networkidle');ready();page.mouse.click(640,300);page.wait_for_timeout(800)
 state("a.auto=false;a.profile.coins=30;a.model.spawned=a.model.quota;a.model.enemies=[{id:900,kind:0,x:30,y:0,hp:1,max:10,state:'recover',timer:10,aim:{x:0,y:0},flash:0}];return true;")
 page.keyboard.press('j');page.wait_for_timeout(150);ck(state('return a.model.kills===1&&a.profile.coins===32;'),'real attack earns permanent reward')
 state("a.model.player.hp=9;a.model.player.invuln=0;a.model.enemies=[{id:901,kind:0,x:20,y:0,hp:1000,max:1000,state:'windup',timer:.01,aim:{x:a.model.player.x,y:a.model.player.y},flash:0}];return true;")
 page.wait_for_function('window.cc.director.getScene().getChildByName("Canvas").getComponent("ArenaGame").page==="results"',timeout=10000)
 ck(state('return a.profile.coins===32&&!a.profile.run;'),'death retains reward and clears dead run');page.screenshot(path=str(out/'12-results.png'))
 page.reload(wait_until='networkidle');ready();ck(state('return a.profile.coins===32&&!a.profile.run;'),'death state survives page reload')
 page.mouse.click(640,468);page.wait_for_timeout(300);page.mouse.click(300,501);page.wait_for_timeout(150)
 ck(state('return a.profile.nodes.blade===1&&a.profile.coins===22;'),'earned reward buys permanent upgrade')
 page.mouse.click(790,650);page.wait_for_timeout(150);page.mouse.click(640,300);page.wait_for_timeout(300)
 ck(state('return a.page==="play"&&a.model.damage===6&&a.model.player.hp===100;'),'new run uses permanent attack upgrade')
 page.mouse.click(1030,44);page.wait_for_timeout(200);page.keyboard.press('Escape');page.wait_for_timeout(200)
 ck(state('return a.page==="loadout";'),'escape cannot resume a removed gameplay scene')
 page.mouse.click(640,650);page.wait_for_timeout(300)
 state('a.model.player.invuln=1000;return true;');page.keyboard.down('d');page.keyboard.down('w')
 page.evaluate('window.__deltas=[];window.__last=performance.now();function record(t){window.__deltas.push(t-window.__last);window.__last=t;if(window.__deltas.length<6000)requestAnimationFrame(record)}requestAnimationFrame(record)')
 end=time.monotonic()+35
 while time.monotonic()<end:
  page.keyboard.press('q');page.keyboard.down('k');page.wait_for_timeout(1200);page.keyboard.up('k');page.wait_for_timeout(300)
 page.keyboard.up('d');page.keyboard.up('w')
 ck(state('return a.page==="play"&&a.worldPainter.count===20&&a.model.enemies.length<=18&&a.model.effects.length<=48;'),'continuous realtime play keeps scene bounded')
 ck(not errors,'recovery and continuous play have no runtime errors')
 page.screenshot(path=str(out/'13-continuous-play.png'))
 samples=page.evaluate('window.__deltas.slice(10)');samples.sort()
 report={'checks':checks,'errors':errors,'realtimeSeconds':35,'frameIntervalsMs':{'median':samples[len(samples)//2],'p95':samples[int(len(samples)*.95)],'max':max(samples)},'scope':'headless desktop Chrome; timing is not a real-device performance certification'}
 (out/'recovery-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');b.close()
