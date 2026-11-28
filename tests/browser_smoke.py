from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1];out=root/'tests/evidence';out.mkdir(exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':1280,'height':720});errors=[];logs=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:logs.append(m.type+': '+m.text))
 page.goto('http://127.0.0.1:8768/',wait_until='networkidle',timeout=60000);page.wait_for_timeout(6000)
 page.screenshot(path=str(out/'01-menu.png'))
 print('state',page.evaluate('({cc:typeof window.cc,System:typeof window.System,canvases:document.querySelectorAll("canvas").length})'))
 print('errors',errors);print('logs','\\n'.join(logs[-15:]))
 (out/'smoke-log.json').write_text(json.dumps({'errors':errors,'console':logs},ensure_ascii=False,indent=2),encoding='utf-8')
 browser.close()
