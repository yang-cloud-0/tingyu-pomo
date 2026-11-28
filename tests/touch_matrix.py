from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence/v2';out.mkdir(parents=True,exist_ok=True)
expr="window.cc.director.getScene().getChildByName('Canvas').getComponent('ArenaGame')"
checks=[];errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist'])
 for width,height,dpr in [(1280,720,1),(896,414,1),(896,414,2),(932,430,3)]:
  mobile={}
  if dpr==2:mobile={'is_mobile':True,'user_agent':'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}
  if dpr==3:mobile={'is_mobile':True,'user_agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'}
  context=b.new_context(viewport={'width':width,'height':height},device_scale_factor=dpr,has_touch=True,**mobile);page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  def state(code):return page.evaluate('()=>{const a='+expr+';'+code+'}')
  def ck(v,s):assert v,s;checks.append(f'{width}x{height} dpr{dpr}: '+s);print('PASS',checks[-1],flush=True)
  def point(name):
   return state("const find=n=>n.name==="+json.dumps(name)+"?n:n.children.map(find).find(Boolean),n=find(a.sceneRoot),camera=a.root.components.find(c=>c.constructor.name==='Canvas').cameraComponent,pt=camera.worldToScreen(n.worldPosition),canvas=document.querySelector('canvas'),r=canvas.getBoundingClientRect();return {x:r.x+pt.x/canvas.width*r.width,y:r.y+r.height-pt.y/canvas.height*r.height};")
  page.goto('http://127.0.0.1:8768/',wait_until='networkidle');page.wait_for_function('window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("ArenaGame")?.page==="menu"',timeout=30000);page.wait_for_timeout(250)
  start=point('button 全新试炼');page.touchscreen.tap(**start);page.wait_for_timeout(400);ck(state('return a.page==="play";'),'touch starts trial')
  state('a.model.player.invuln=1000;return true;');cd=context.new_cdp_session(page);pad=point('movement pad');heavy=point('skill heavy')
  cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pad,id=1)]});page.wait_for_timeout(150);ck(state('return Math.hypot(a.stick.x,a.stick.y)<.05;'),'visible centre has no direction bias');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  for name,dx,dy in [('right',42,0),('left',-42,0),('up',0,-38),('down',0,38)]:
   before=state('return {x:a.model.player.x,y:a.model.player.y};')
   cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pad,id=1)]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':pad['x']+dx,'y':pad['y']+dy,'id':1}]});page.wait_for_timeout(400)
   after=state('return {x:a.model.player.x,y:a.model.player.y};');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   difference=after['x']-before['x'] if dx else after['y']-before['y'];ck(difference*(1 if dx>0 or dy<0 else -1)>15,'visible joystick moves '+name)
  before=state('return a.model.player.x;');cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pad,id=1),dict(heavy,id=2)]})
  cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':pad['x']+42,'y':pad['y'],'id':1},dict(heavy,id=2)]});page.wait_for_timeout(1250)
  ck(state('return a.model.player.charging&&a.model.player.charge>=1.1;'),'two-finger full charge');ck(state('return a.model.player.x;')>before+20,'moves during other finger charge');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(100)
  ck(state('return a.model.cd.heavy>0&&!a.model.player.charging&&a.stickId===null;'),'release attacks and clears movement')
  state('a.hide();return true;');page.wait_for_timeout(100);resume=point('button 继 续 试 炼');page.touchscreen.tap(**resume);page.wait_for_timeout(100);ck(state('return a.page==="play"&&!a.pauseLayer;'),'touch resumes after background pause')
  cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pad,id=5)]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':pad['x']+180,'y':pad['y']-150,'id':5}]});cd.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]});ck(state('return a.stickId===null&&Math.hypot(a.stick.x,a.stick.y)===0;'),'drag outside pad and cancel cannot stick')
  cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pad,id=9)]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':pad['x']+40,'y':pad['y'],'id':9}]})
  page.set_viewport_size({'width':414,'height':896});page.wait_for_timeout(400)
  ck(state('return a.stickId===null&&!a.model.player.charging;'),'orientation resize clears active gesture')
  cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(400)
  ck(page.evaluate('()=>Math.abs(document.querySelector("canvas").width-window.innerWidth*Math.min(window.devicePixelRatio,2))<2'),'framebuffer follows resized window')
  pad=point('movement pad');before=state('return a.model.player.x;');cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pad,id=11)]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':pad['x']+40,'y':pad['y'],'id':11}]});page.wait_for_timeout(300);cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  ck(state('return a.model.player.x;')>before+15,'movement survives portrait-to-landscape resize')
  page.screenshot(path=str(out/f'touch-{width}-{dpr}.png'));context.close()
 b.close()
assert not errors,errors
(out/'touch-matrix-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'hardwareTested':False,'profiles':['desktop touch','phone-size touch','Android UA/mobile viewport','iPhone UA/mobile viewport (Chromium emulation)']},ensure_ascii=False,indent=2),encoding='utf-8')
