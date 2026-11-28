from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence';expr="window.cc.director.getScene().getChildByName('Canvas').getComponent('ArenaGame')"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':896,'height':414},has_touch=True);page=c.new_page();errors=[];checks=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8768/',wait_until='networkidle');page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000)
 def state(code):return page.evaluate('()=>{const a='+expr+';'+code+'}')
 def pos(x,y):return page.evaluate('([x,y])=>{const cc=window.cc,v=cc.view.getViewportRect(),r=document.querySelector("canvas").getBoundingClientRect(),d=window.devicePixelRatio;return {x:r.x+(v.x+(x+640)*cc.view.getScaleX())/d,y:r.y+r.height-(v.y+(y+360)*cc.view.getScaleY())/d}}',[x,y])
 def check(v,s):assert v,s;checks.append(s);print('PASS',s,flush=True)
 q=pos(0,60);page.touchscreen.tap(q['x'],q['y']);page.wait_for_timeout(700);check(state('return a.page==="play";'),'phone touch starts game')
 state('a.model.player.invuln=100;return true;');before=state('return {x:a.model.player.x,y:a.model.player.y};')
 left=pos(-450,-215);heavy=pos(405,-257);cdp=c.new_cdp_session(page)
 pts=[{'x':left['x'],'y':left['y'],'id':1},{'x':heavy['x'],'y':heavy['y'],'id':2}]
 cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pts});pts[0]['x']+=32;pts[0]['y']-=20;cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':pts});page.wait_for_timeout(1300)
 check(state('return a.model.player.charging&&a.model.player.charge>=1.1;'),'two finger full charge')
 after=state('return {x:a.model.player.x,y:a.model.player.y};');check(after['x']>before['x']+15 and after['y']>before['y']+10,'joystick moves while other finger charges')
 page.screenshot(path=str(out/'09-phone-multitouch.png'))
 cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(80);check(state('return !a.model.player.charging&&a.model.cd.heavy>0;'),'phone release launches charged attack')
 page.wait_for_timeout(100);check(state('return a.stickId===null;'),'touch release clears joystick')
 page.wait_for_timeout(700);cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':heavy['x'],'y':heavy['y'],'id':3}]});page.wait_for_timeout(150);cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]});check(state('return !a.model.player.charging&&a.model.cd.heavy===0;'),'touch cancel clears charge without attacking')
 check(not errors,'mobile simulation has no runtime errors');(out/'mobile-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'hardwareTested':False},ensure_ascii=False,indent=2),encoding='utf-8');b.close()
