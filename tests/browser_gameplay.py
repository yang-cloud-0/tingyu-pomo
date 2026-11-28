from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence';out.mkdir(exist_ok=True)
expr="window.cc.director.getScene().getChildByName('Canvas').getComponent('ArenaGame')"
with sync_playwright() as p:
 opts={'executable_path':r'C:/Program Files/Google/Chrome/Application/chrome.exe','headless':True,'args':['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist'],'viewport':{'width':1280,'height':720}}
 context=p.chromium.launch_persistent_context(str(out/'browser-profile'),**opts);page=context.pages[0] if context.pages else context.new_page();errors=[];checks=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def check(v,s):
  assert v,s
  checks.append(s);print('PASS',s,flush=True)
 def state(code):return page.evaluate('()=>{const a='+expr+';'+code+'}')
 page.goto('http://127.0.0.1:8768/',wait_until='networkidle',timeout=60000);page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000)
 page.evaluate('()=>{const a='+expr+';a.model=null;localStorage.clear();a.profile=a.store.load();a.menu();}')
 page.wait_for_function('window.cc.director.getScene().getChildByName("Canvas").getComponent("ArenaGame").heroFrames.length===12',timeout=15000)
 check(state('return a.heroFrames.length===12;'),'all twelve new animation frames loaded')
 page.wait_for_timeout(1000);page.screenshot(path=str(out/'01-menu.png'))
 page.mouse.click(640,300);page.wait_for_timeout(700)
 check(state('return a.page==="play"&&!!a.model;'),'start button opens real combat')
 initial=state('return {x:a.model.player.x,y:a.model.player.y};')
 page.keyboard.down('d');page.keyboard.down('w');frames=[]
 for i in range(5):
  page.wait_for_timeout(90);frames.append(state('return a.heroFrameIndex;'))
 page.screenshot(path=str(out/'10-running.png'));page.keyboard.up('d');page.keyboard.up('w')
 check(len(set(frames))>=2 and all(0<=f<=3 for f in frames),'running cycles through multiple atlas frames')
 moved=state('return {x:a.model.player.x,y:a.model.player.y};')
 check(moved['x']>initial['x']+20 and moved['y']>initial['y']+20,'WASD moves freely on both axes')
 page.keyboard.down('k');page.wait_for_timeout(1200)
 check(state('return a.model.player.charging&&a.model.player.charge>=1.1&&a.heroFrameIndex===8;'),'keyboard full charge uses new windup frame')
 page.screenshot(path=str(out/'02-charge.png'));page.keyboard.up('k');page.wait_for_timeout(80)
 check(state('return !a.model.player.charging&&a.fxViews.size>0;'),'release creates textured VFX objects')
 page.screenshot(path=str(out/'03-heavy-hit.png'))
 page.keyboard.press('Escape');saved=state('return {x:a.model.player.x,y:a.model.player.y,hp:a.model.player.hp};')
 check(state('return a.page==="pause";'),'pause preserves run')
 page.reload(wait_until='networkidle');page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000);page.wait_for_timeout(800)
 check(state('return !!a.profile.run;'),'browser reload retains run')
 page.mouse.click(640,382);page.wait_for_timeout(80)
 resumed=state('return {x:a.model.player.x,y:a.model.player.y,hp:a.model.player.hp};')
 check(abs(resumed['x']-saved['x'])<1 and abs(resumed['y']-saved['y'])<1,'continue restores position')
 # Isolated test profile only: funds and invulnerability allow UI screenshots without affecting the user browser.
 state('a.model.player.invuln=100;a.profile.coins=100;a.persist();a.menu();return true;')
 page.mouse.click(640,468);page.wait_for_timeout(400);page.screenshot(path=str(out/'04-training.png'))
 check(state('return a.page==="training";'),'training opens permanent progression UI')
 # Nova is the fifth card; first upgrade costs 18.
 page.mouse.click(795,148);page.wait_for_timeout(100);page.mouse.click(980,501);page.wait_for_timeout(150)
 check(state('return a.profile.nodes.nova===1&&a.profile.coins===82;'),'buy UI unlocks nova and deducts currency')
 page.reload(wait_until='networkidle');page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000);page.wait_for_timeout(800)
 check(state('return a.profile.nodes.nova===1&&a.profile.coins===82;'),'unlock survives real page reload')
 page.mouse.click(640,300);page.wait_for_timeout(700)
 state('a.model.player.invuln=100;a.model.player.x=0;a.model.player.y=0;return true;')
 page.keyboard.press('q');page.wait_for_timeout(80)
 check(state('return a.model.cd.rain>0&&a.fxViews.size>0;'),'rain creates cooldown and texture effects')
 page.screenshot(path=str(out/'05-rain.png'))
 page.keyboard.press('f');page.wait_for_timeout(80);page.screenshot(path=str(out/'06-nova.png'))
 check(state('return a.model.cd.nova>0;'),'unlocked nova can be cast')
 # Capture an enemy windup fixture from the same running game.
 state("a.model.enemies=[{id:900,kind:2,x:170,y:30,hp:40,max:40,state:'windup',timer:.8,aim:{x:0,y:0},flash:0}];return true;")
 page.wait_for_timeout(160);page.screenshot(path=str(out/'07-enemy-warning.png'))
 # Configure a real touch skill slot, then return to the same saved run.
 state('a.model.level=5;a.persist();return true;');page.mouse.click(1030,44);page.wait_for_timeout(200)
 check(state('return a.page==="loadout";'),'loadout screen opens from live run')
 page.screenshot(path=str(out/'11-loadout.png'));page.mouse.click(1115,466);page.wait_for_timeout(100)
 check(state('return a.profile.loadout[0]==="storm";'),'touch loadout equips selected skill')
 page.mouse.click(640,650);page.wait_for_timeout(200)
 check(state('return a.page==="play"&&a.skillPositions.has("storm")&&!a.skillPositions.has("rain");'),'return from loadout restores run with new skill UI')
 check(not errors,'no browser runtime errors')
 # Same game build at a phone landscape aspect ratio.
 page.set_viewport_size({'width':896,'height':414});page.wait_for_timeout(500);page.screenshot(path=str(out/'08-phone-landscape.png'))
 (out/'browser-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'saveScope':'isolated browser context; user saves untouched'},ensure_ascii=False,indent=2),encoding='utf-8')
 expected=state('a.persist();return {coins:a.profile.coins,nova:a.profile.nodes.nova};')
 context.close()
 context=p.chromium.launch_persistent_context(str(out/'browser-profile'),**opts);page=context.pages[0] if context.pages else context.new_page();page.goto('http://127.0.0.1:8768/',wait_until='networkidle');page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000)
 actual=state('return {coins:a.profile.coins,nova:a.profile.nodes.nova,hasRun:!!a.profile.run};')
 check(actual['coins']==expected['coins'] and actual['nova']==expected['nova'] and actual['hasRun'],'closing and reopening Chrome retains permanent and run saves')
 context.close()
 (out/'browser-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'saveScope':'isolated persistent Chrome test profile; user saves untouched'},ensure_ascii=False,indent=2),encoding='utf-8')
 print('TOTAL',len(checks))
