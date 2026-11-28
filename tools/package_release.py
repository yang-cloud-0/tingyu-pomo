from pathlib import Path
import zipfile,json
root=Path(__file__).resolve().parents[1]
version=json.loads((root/'package.json').read_text(encoding='utf-8'))['version']
report=root/'tests/final-controls-acceptance.json' if version=='0.2.1' else root/'tests/final-acceptance-v2.json'
acceptance=json.loads(report.read_text(encoding='utf-8'))
release=root.parent/('听雨破墨_'+version+'_试玩与工程.zip')
files=[]
for folder in ['assets','settings','extensions','build/web-desktop','tests/compiled']:
 files.extend(p for p in (root/folder).rglob('*') if p.is_file())
files.extend(p for p in root.iterdir() if p.is_file() and p.suffix in ['.json','.cmd','.txt'])
files.extend(p for p in (root/'tools').iterdir() if p.is_file() and p.suffix in ['.py','.json','.js','.css'])
files.extend(p for p in (root/'tests').iterdir() if p.is_file())
for folder in [root/'tests/evidence',root/'tests/evidence/v2',root/'tests/evidence/v021']:
 files.extend(p for p in folder.iterdir() if p.is_file() and p.suffix in ['.json','.png','.log'] and p.name not in ['failure.png','phone-before.png','resize-menu.png','touch-diagnosis.png'])
with zipfile.ZipFile(release,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as archive:
 for p in sorted(set(files)):archive.write(p,'tingyu-reborn/'+str(p.relative_to(root)))
with zipfile.ZipFile(release) as archive:assert archive.testzip() is None
print(json.dumps({'release':str(release),'sizeMB':round(release.stat().st_size/1024**2,1),'verifiedChecks':acceptance['total']},ensure_ascii=False))
