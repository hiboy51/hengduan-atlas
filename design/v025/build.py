"""Assemble the side-by-side art proof without changing the offline product."""
from pathlib import Path
import shutil
from base64 import b64encode

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DEST = ROOT/'dist/relief-025'
DEST.mkdir(parents=True, exist_ok=True)
entry = (ROOT/'dist/index.html').read_text()
def insert(key, value):
    global entry
    if entry.count(key) != 1:
        raise ValueError(f'Check proof hook {key!r} before building')
    entry = entry.replace(key, value)

insert('</head>', '<style>'+(HERE/'plate.css').read_text()+'</style></head>')
bridge = (HERE/'bridge.js').read_text().replace('field.webp', 'data:image/webp;base64,'+b64encode((HERE/'field.webp').read_bytes()).decode())
insert('const terrainVertex=', bridge+'\nconst terrainVertex=')
insert('uniform lowp sampler2D detailShade;', 'uniform float edition; uniform highp sampler2D field; uniform lowp sampler2D detailShade;')
insert('detailShade:null,shadeBlend:0,', 'edition:0,field:null,detailShade:null,shadeBlend:0,')
insert('detailShade:view.shadeTexture||rootTile.overviewRelief,',
       'edition:proofField?proofEdition:0,field:proofField||rootTile.overviewRelief,detailShade:view.shadeTexture||rootTile.overviewRelief,')
key = 'if(modelScene>=1.0){result=vec4(modelColor,1.0);return;}'
insert(key, (HERE/'relief.glsl').read_text()+key)
(DEST/'atlas.html').write_text(entry)
shutil.copyfile(HERE/'index.html', DEST/'index.html')
print(DEST/'index.html')
