from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence';expr="window.cc.director.getScene().getChildByName('Canvas').getComponent('ArenaGame')"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':1280,'height':720});page=c.new_page();errors=[];checks=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8768/',wait_until='networkidle');page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000);page.mouse.click(640,300);page.wait_for_timeout(1000)
 def state(code):return page.evaluate('()=>{const a='+expr+';'+code+'}')
 def ck(v,s):assert v,s;checks.append(s);print('PASS',s,flush=True)
 state("a.model.player.invuln=1e6;a.auto=false;a.model.world.seed=27;a.model.world.nextWeather=10000;a.model.level=5;a.profile.nodes.nova=1;return true;")
 loc=state("const w=a.model.world;for(let x=-4000;x<4000;x+=80){const y=Math.sin(x*.0013+w.seed)*180+Math.sin(x*.0031)*55+160;if(w.sample(x,y).biome==='grass')return {x,y};}return {x:0,y:180};")
 state('a.model.player.x='+str(loc['x'])+';a.model.player.y='+str(loc['y'])+';return true;')
 for weather,hour,freeze,mood in [('sun',10,0,'wander'),('heat',14,0,'warm'),('cloud',16,0,'wander'),('rain',17,0,'rainy'),('storm',21,0,'rainy'),('snow',8,1,'frost')]:
  state("a.model.world.weather='"+weather+"';a.model.world.hour="+str(hour)+";a.model.world.freeze="+str(freeze)+";a.model.world.mood='"+mood+"';a.model.world.nextWeather=10000;a.model.spawned=0;a.model.enemies=[];return true;")
  page.wait_for_timeout(500);page.screenshot(path=str(out/('world-'+weather+'.png')))
  ck(state('return a.worldPainter.count<=20&&a.worldPainter.count>0;'),'bounded chunks in '+weather)
  ck(state('return a.envLabel.string.includes('+json.dumps({'sun':'晴空','heat':'炎夏','cloud':'阴天','rain':'细雨','storm':'雷暴','snow':'飞雪'}[weather])+');'),'weather HUD '+weather)
 # Travel across many chunks while checking recycling and camera position.
 for i in range(25):
  state('a.model.player.x='+str(i*600)+';a.model.player.y='+str(i*410)+';return true;');page.wait_for_timeout(50)
 ck(state('return a.worldPainter.count===20;'),'travel recycles chunk cache')
 ck(state('return a.actors.position.x===-a.model.player.x&&a.actors.position.y===-a.model.player.y;'),'camera follows world coordinates')
 state("a.model.world.weather='sun';a.model.world.freeze=0;a.model.world.hour=10;a.model.enemies=[];a.model.player.invuln=1e6;return true;")
 page.wait_for_timeout(3200);ck(state('return a.sceneRoot.children.filter(n=>n.name==="HUD meters").length===1;'),'autosave does not grow HUD node count')
 # Keyboard elemental skills; no fixture funds touch user data.
 for key,skill in [('g','flame'),('r','frost'),('t','storm')]:
  page.keyboard.press(key);page.wait_for_timeout(80);ck(state('return a.model.cd.'+skill+'>0;'),'cast '+skill)
 ck(not errors,'weather and streamed terrain have no runtime errors')
 page.set_viewport_size({'width':896,'height':414});page.wait_for_timeout(700);page.screenshot(path=str(out/'world-mobile.png'))
 (out/'weather-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'device':'desktop Chrome and emulated phone landscape'},ensure_ascii=False,indent=2),encoding='utf-8');b.close()
