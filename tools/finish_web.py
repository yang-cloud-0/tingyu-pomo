from pathlib import Path
import re,json,sys
root=Path(__file__).resolve().parents[1];web=Path(sys.argv[1]) if len(sys.argv)>1 else root/'build/web-desktop'
version=json.loads((root/'package.json').read_text(encoding='utf-8'))['version']
p=web/'index.html';s=p.read_text(encoding='utf-8')
s=re.sub(r'<h1 class="header">.*?</h1>','',s,flags=re.S)
s=re.sub(r'<p class="footer">.*?</p>','',s,flags=re.S)
s=s.replace('content="portrait"','content="landscape"').replace('cc_exact_fit_screen="false"','cc_exact_fit_screen="true"').replace('style="width: 1280px; height: 960px;"','style="width:100%;height:100%;"').replace('height="960"','height="720"')
s=re.sub(r'<title>.*?</title>',f'<title>听雨破墨 {version} · 触控试玩</title>',s)
s=re.sub(r'style="width:\s*\d+px;\s*height:\s*\d+px;"','style="width:100%;height:100%;"',s).replace('minimal-ui=true','viewport-fit=cover')
s=re.sub(r'<link[^>]+href="\./web-controls.css"[^>]*>','',s)
s=re.sub(r'<script src="\./web-controls.js"></script>','',s)
s=s.replace('</head>','<link rel="stylesheet" href="./web-controls.css"/></head>')
s=s.replace('<!-- Polyfills bundle. -->','<script src="./web-controls.js"></script>\n    <!-- Polyfills bundle. -->')
p.write_text(s,encoding='utf-8')
for name in ['web-controls.js','web-controls.css']:(web/name).write_text((root/'tools'/name).read_text(encoding='utf-8'),encoding='utf-8')
# Creator 3.8 reads this setting, not the legacy cc_exact_fit_screen HTML attribute.
# Without it CSS resize visually shrinks a stale framebuffer and breaks touch hit testing.
settings_file=web/'src/settings.json'
settings=json.loads(settings_file.read_text(encoding='utf-8'))
settings.setdefault('screen',{})['exactFitScreen']=True
settings_file.write_text(json.dumps(settings,ensure_ascii=False,indent=2),encoding='utf-8')
(web/'style.css').write_text("""html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0a171e;font-family:sans-serif;touch-action:none}*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;outline:none;user-select:none}#GameDiv{position:absolute;left:env(safe-area-inset-left,0px);right:env(safe-area-inset-right,0px);top:env(safe-area-inset-top,0px);bottom:env(safe-area-inset-bottom,0px);width:auto!important;height:auto!important;margin:0;padding:0;border:0}#Cocos3dGameContainer,#GameCanvas{width:100%;height:100%;display:block}canvas{background:#0a171e}""",encoding='utf-8')
print('Fullscreen landscape layout applied')
