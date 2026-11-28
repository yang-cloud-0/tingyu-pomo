from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import json,sys,urllib.request,subprocess,webbrowser,time
ROOT=Path(__file__).resolve().parents[1]
HOST='127.0.0.1';PORT=8768
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT/'build/web-desktop'),**kw)
 def do_GET(self):
  if self.path=='/__tingyu_health':
   body=json.dumps({'project':'tingyu-reborn','root':str(ROOT)}).encode();self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
  else:super().do_GET()
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
if __name__=='__main__':
 if '--serve' in sys.argv:ThreadingHTTPServer((HOST,PORT),Handler).serve_forever()
 else:
  if not (ROOT/'build/web-desktop/index.html').exists():raise SystemExit('Web build is not ready yet.')
  ready=False
  try:
   with urllib.request.urlopen(f'http://{HOST}:{PORT}/__tingyu_health',timeout=2) as r:ready=json.load(r).get('root')==str(ROOT)
   if not ready:raise SystemExit('Port 8768 belongs to another project.')
  except (OSError,ValueError):pass
  if not ready:
   log=open(ROOT/'tools/preview-server.log','a',encoding='utf-8')
   subprocess.Popen([sys.executable,str(Path(__file__).resolve()),'--serve'],cwd=ROOT,stdout=log,stderr=log,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
   for _ in range(40):
    try:
     with urllib.request.urlopen(f'http://{HOST}:{PORT}/__tingyu_health',timeout=.5) as r:ready=json.load(r).get('root')==str(ROOT)
     if ready:break
    except (OSError,ValueError):pass
    time.sleep(.1)
   if not ready:raise SystemExit('Preview server did not start; see tools/preview-server.log.')
  version=json.loads((ROOT/'package.json').read_text(encoding='utf-8')).get('version','0.2.0')
  webbrowser.open(f'http://{HOST}:{PORT}/?v={version}')
