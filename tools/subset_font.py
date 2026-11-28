from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
root=Path(__file__).resolve().parents[1]
source=Path(r'D:/work/game/claudecodeopous5.5/04_素材/字体_思源黑体SC/OTF/SimplifiedChinese/SourceHanSansSC-Regular.otf')
font=TTFont(source);text=''.join(p.read_text(encoding='utf-8') for p in (root/'assets/scripts').glob('*.ts'))
opts=subset.Options();opts.name_IDs=['*'];s=subset.Subsetter(options=opts);s.populate(text=text);s.subset(font)
for record in font['name'].names:
 if record.nameID in (1,4,6):record.string=('TingyuInterfaceSubset' if record.nameID==6 else 'Tingyu Interface Subset').encode(record.getEncoding())
font.save(root/'assets/resources/ui/fonts/interface.otf')
print('Interface font subset updated')
