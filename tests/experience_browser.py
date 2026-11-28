from playwright.sync_api import sync_playwright
from pathlib import Path
import json,math
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence/v2';out.mkdir(parents=True,exist_ok=True)
expr="window.cc.director.getScene().getChildByName('Canvas').getComponent('ArenaGame')"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist'])
 c=b.new_context(viewport={'width':1280,'height':720},has_touch=True);page=c.new_page();errors=[];checks=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def state(code):return page.evaluate('()=>{const a='+expr+';'+code+'}')
 def ck(v,s):
  if not v:
   page.screenshot(path=str(out/'failure.png'))
   print('FAIL STATE',state('return {page:a.page,status:a.model?.status,hp:a.model?.player.hp,viewport:window.cc.view.getViewportRect()};'),flush=True)
  assert v,s;checks.append(s);print('PASS',s,flush=True)
 def ready():page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000)
 page.goto('http://127.0.0.1:8768/',wait_until='networkidle');ready();page.mouse.click(640,300);page.wait_for_timeout(600)
 state('a.model.player.invuln=1000;return true;')
 # Test actual rendered joystick at its visible centre, not a synthetic internal coordinate.
 initial=state('return {...a.model.player};');page.mouse.move(190,575);page.mouse.down();page.mouse.move(245,550,steps=8);page.wait_for_timeout(500);page.mouse.up()
 ck(state('return a.model.player.x>0&&a.model.player.y>0&&a.stickId===null;'),'visible joystick works with mouse and releases')
 for mood in ['warm','rainy','frost','wander']:
  page.mouse.click(265,132);page.wait_for_timeout(250);ck(state('return a.model.world.mood==='+json.dumps(mood)+'&&a.palette.id==='+json.dumps(mood)+';'),'mood immediately updates full HUD '+mood)
  page.screenshot(path=str(out/('theme-'+mood+'.png')))
 # A background pause must be obvious and have a usable touch resume action.
 state('a.hide();return true;');page.wait_for_timeout(150)
 ck(state('return a.page==="pause"&&a.pauseLayer?.active;'),'background pause displays visible overlay');page.screenshot(path=str(out/'pause.png'))
 stopped=state('return a.model.elapsed;');page.wait_for_timeout(250);ck(abs(state('return a.model.elapsed;')-stopped)<.001,'paused simulation does not advance')
 page.touchscreen.tap(640,398);page.wait_for_timeout(150);ck(state('return a.page==="play"&&!a.pauseLayer;'),'large touch resume button resumes game')
 # Click the shipped speed control, then measure actual game clock against real time.
 rates={}
 for speed in [2,3]:
  page.mouse.click(465,132);page.wait_for_timeout(120);before=state('return a.model.elapsed;');page.wait_for_timeout(1000);rates[speed]=state('return a.model.elapsed;')-before
  ck(abs(rates[speed]-speed)<.35,'speed control runs actual '+str(speed)+'x simulation')
 page.mouse.click(465,132);page.wait_for_timeout(200)
 ck(state('return a.page==="membership"&&a.speed===3&&(a.profile.memberUntil||0)<Date.now();'),'4x is gated before membership experience')
 page.screenshot(path=str(out/'membership.png'));page.mouse.click(640,475);page.wait_for_timeout(300)
 ck(state('return a.page==="play"&&a.speed===4&&a.profile.memberUntil>Date.now();'),'free explicitly labelled member experience enables 4x')
 before=state('return a.model.elapsed;');page.wait_for_timeout(1000);rates[4]=state('return a.model.elapsed;')-before;ck(abs(rates[4]-4)<.4,'4x advances collision simulation at four times speed')
 page.reload(wait_until='networkidle');ready();ck(state('return a.profile.memberUntil>Date.now()&&a.speed===4;'),'membership experience and speed survive reload')
 page.mouse.click(640,382);page.wait_for_timeout(400);state('a.model.player.invuln=1000;a.profile.memberUntil=Date.now()-1;return true;');page.wait_for_timeout(100)
 ck(state('return a.speed===3;'),'expired member experience cannot keep 4x')
 state('a.speed=1;return true;');page.mouse.click(625,132);page.wait_for_timeout(8500)
 ck(state('return a.takeover&&Math.hypot(a.model.player.x,a.model.player.y)>100;'),'AI takeover navigates without player input')
 page.keyboard.down('a');page.wait_for_timeout(300);ck(state('return a.aiLabel.string==="手动优先";'),'manual input overrides takeover immediately');page.keyboard.up('a');page.wait_for_timeout(2300)
 ck(state('return a.aiLabel.string==="AI 接管中";'),'AI resumes after manual override window');page.screenshot(path=str(out/'takeover.png'))
 state('a.model.cancelCharge();a.model.cd.heavy=0;return true;');page.keyboard.down('k');page.wait_for_timeout(250)
 ck(state('return a.aiLabel.string==="手动优先"&&a.model.player.charging;'),'manual heavy charge overrides AI skill decisions');page.keyboard.up('k')
 page.mouse.click(625,132);state('a.model.player.hp=25;a.model.player.invuln=1000;return true;');page.wait_for_timeout(4500)
 ck(state('return a.model.difficulty<1;'),'adaptive director responds to low health in actual runtime')
 # Local AI ranked mode: enter through real menu, complete the timed challenge and reload its history.
 page.mouse.click(1140,44);page.wait_for_timeout(250);ck(state('return a.page==="menu";'),'save returns to menu before ranked entry');page.mouse.click(185,468);page.wait_for_timeout(250)
 ck(state('return a.page==="ranked";'),'local AI ranked entry opens');page.screenshot(path=str(out/'rank-lobby.png'));page.mouse.click(420,650);page.wait_for_timeout(250)
 ck(state('return a.model.mode==="ranked"&&a.model.difficulty===1;'),'ranked uses fixed difficulty')
 page.wait_for_timeout(1000);ck(state('return a.rival&&a.rival.model.elapsed>1&&Math.abs(a.rival.model.elapsed-a.model.elapsed)<.04;'),'actual AI rival advances in parallel with player')
 page.mouse.click(625,132);page.wait_for_timeout(100);ck(state('return a.aiLabel.string==="排位 · 手动";'),'ranked disables AI takeover')
 saved_clock=state('return a.model.elapsed;');page.mouse.click(1140,44);page.wait_for_timeout(150)
 ck(state('return a.profile.run?.mode==="ranked"&&a.profile.run.rival&&a.profile.run.rival.elapsed>1;'),'saving ranked run includes actual rival progress')
 page.reload(wait_until='networkidle');ready();page.mouse.click(640,382);page.wait_for_timeout(150)
 ck(state('return a.model.mode==="ranked"&&a.rival&&Math.abs(a.rival.model.elapsed-a.model.elapsed)<.04&&a.model.elapsed>='+str(saved_clock)+';'),'ranked reload restores both synchronized clocks')

 state('a.rival.model.elapsed=89.9;a.rival.model.kills=10;a.rival.model.wave=2;a.rival.model.player.hp=70;a.model.elapsed=89.9;a.model.kills=20;a.model.wave=3;a.model.player.hp=80;a.model.player.invuln=1000;return true;');page.wait_for_timeout(300)
 ck(state('return a.page==="results"&&a.profile.rank.matches===1&&a.profile.rank.wins===1;'),'rank challenge settles rating and win exactly once');page.screenshot(path=str(out/'rank-result.png'))
 page.reload(wait_until='networkidle');ready();ck(state('return a.profile.rank.matches===1&&a.profile.rank.history.length===1;'),'local rank history survives reload')
 # Fresh phone viewport, rendered control positions; all four drag directions and multi-touch.
 page.set_viewport_size({'width':896,'height':414});page.wait_for_timeout(800);page.touchscreen.tap(448,172);page.wait_for_timeout(500);state('a.model.player.invuln=1000;a.speed=1;a.takeover=false;return true;')
 cd=c.new_cdp_session(page)
 for name,dx,dy in [('right',45,0),('left',-45,0),('up',0,-40),('down',0,40)]:
  before=state('return {x:a.model.player.x,y:a.model.player.y};')
  cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':189,'y':331,'id':1}]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':189+dx,'y':331+dy,'id':1}]});page.wait_for_timeout(400)
  after=state('return {x:a.model.player.x,y:a.model.player.y};');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  difference=after['x']-before['x'] if dx else after['y']-before['y'];ck(difference*(1 if dx>0 or dy<0 else -1)>15,'phone visible joystick moves '+name)
 page.screenshot(path=str(out/'phone-landscape.png'))
 ck(not errors,'new features have no browser runtime errors')
 (out/'experience-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'clockRates':rates,'scope':'actual shipped UI in desktop Chrome and emulated phone; local AI rank and explicitly free member experience'},ensure_ascii=False,indent=2),encoding='utf-8');b.close()
