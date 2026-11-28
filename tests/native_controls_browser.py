from playwright.sync_api import sync_playwright
from pathlib import Path
import re,json
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence/v021';out.mkdir(parents=True,exist_ok=True)
checks=[];errors=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist'])
 profiles=[(665,675,1,False),(896,414,2,True),(390,844,3,True)]
 for width,height,dpr,mobile in profiles:
  opts={'viewport':{'width':width,'height':height},'device_scale_factor':dpr,'has_touch':True,'is_mobile':mobile}
  if mobile:opts['user_agent']='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
  context=browser.new_context(**opts);page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));cd=context.new_cdp_session(page)
  def ck(ok,label):
   assert ok,(width,label,page.locator('#web-status').inner_text());checks.append(f'{width}x{height}: {label}');print('PASS',checks[-1],flush=True)
  def phase(value):page.locator('#tingyu-web-controls[data-phase="'+value+'"]').wait_for(state='attached',timeout=30000)
  def coords():
   text=page.locator('#web-status').inner_text();m=re.search(r'坐标 (-?\d+),\s*(-?\d+)',text);assert m,text;return tuple(map(int,m.groups()))
  def center(selector):
   r=page.locator(selector).bounding_box();return {'x':r['x']+r['width']/2,'y':r['y']+r['height']/2}
  def drag(dx,dy,duration=350):
   a=center('#touch-joystick');before=coords();cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(a,id=1)]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':a['x']+dx,'y':a['y']+dy,'id':1}]});page.wait_for_timeout(duration);cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(130);return before,coords()
  page.goto('http://127.0.0.1:8768/?v=0.2.1',wait_until='networkidle');phase('menu')
  for n in [1,2,3,4]:
   button=page.locator(f'[data-speed="{n}"]');r=button.bounding_box();ck(button.is_visible() and r['width']>=40 and r['height']>=40,f'{n}x visibly tappable before start')
  page.locator('[data-action="start"]').click();phase('play')
  for label,dx,dy in [('right',40,0),('left',-40,0),('up',0,-40),('down',0,40)]:
   before,after=drag(dx,dy);delta=after[0]-before[0] if dx else after[1]-before[1];ck(delta*(1 if dx>0 or dy<0 else -1)>10,'touch joystick moves '+label)
  before=coords();page.wait_for_timeout(250);ck(coords()==before,'release stops movement')
  page.locator('[data-speed="2"]').click();ck(page.locator('[data-speed="2"]').get_attribute('aria-pressed')=='true','direct 2x selector updates game state')
  pad=center('#touch-joystick');heavy=center('#web-heavy');before=coords()
  cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pad,id=1),dict(heavy,id=2)]});cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':pad['x']+40,'y':pad['y'],'id':1},dict(heavy,id=2)]});page.wait_for_timeout(750)
  ck('100%' in page.locator('#web-heavy').inner_text(),'two-finger movement and full charge');ck(coords()[0]>before[0]+20,'movement continues while other finger charges');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(150)
  ck('100%' not in page.locator('#web-heavy').inner_text(),'release ends charge')
  page.locator('#web-pause').click();phase('pause');ck(page.locator('#web-dialog-title').inner_text()=='试炼已暂停' and page.locator('#touch-joystick').is_hidden(),'paused state clearly explains disabled movement');before=coords();page.wait_for_timeout(200);ck(coords()==before,'paused position stays fixed')
  page.locator('[data-action="resume"]').click();phase('play');before,after=drag(40,0,250);ck(after[0]>before[0]+10,'resume restores joystick control')
  page.set_viewport_size({'width':height,'height':width});page.wait_for_timeout(350);page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(350);before,after=drag(40,0,250);ck(after[0]>before[0]+10,'joystick survives viewport rotation')
  page.locator('[data-speed="4"]').click();phase('membership');ck('不收款' in page.locator('#web-dialog-copy').inner_text(),'4x opens explicit free membership gate')
  page.locator('#web-dialog-actions [data-action="back"]').click();phase('play');page.locator('#web-pause').click();phase('pause')
  page.locator('[data-speed="3"]').click();ck(page.locator('[data-speed="3"]').get_attribute('aria-pressed')=='true','3x selectable while paused')
  page.screenshot(path=str(out/f'native-{width}-{dpr}.png'))
  page.reload(wait_until='networkidle');phase('menu');ck(page.locator('[data-speed="3"]').get_attribute('aria-pressed')=='true','speed preference survives reload')
  page.locator('[data-action="continue"]').click();phase('play')
  if width==665:
   phase('results');ck(page.locator('#touch-joystick').is_hidden() and '摇杆已停用' in page.locator('#web-dialog-copy').inner_text(),'death clearly disables joystick and offers restart');page.locator('[data-action="restart"]').click();phase('play');ck(page.locator('#touch-joystick').is_visible(),'restart restores joystick')
  context.close()
 browser.close()
assert not errors,errors
(out/'native-controls-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'scope':'DOM controls on actual user aspect ratio, mobile landscape and mobile portrait; real in-app-tab proof saved separately'},ensure_ascii=False,indent=2),encoding='utf-8')
