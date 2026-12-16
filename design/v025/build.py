"""Assemble the side-by-side art proof without changing the offline product."""
from pathlib import Path
import hashlib
import shutil
from base64 import b64encode

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DEST = ROOT/'dist/relief-025'
DEST.mkdir(parents=True, exist_ok=True)
# This archived proof patches the 0.25 shaders. A current build has a
# different texture encoding and cannot serve as the 0.24 colour baseline.
source = ROOT/'dist/candidates/0.25.0-rc1/index.html'
if not source.exists():
    source = ROOT/'dist/index.html'
payload = source.read_bytes()
if hashlib.sha256(payload).hexdigest() != 'f4c4edcc65aeac19fc0866baf7db1fd370c7dd02990ce81c0dc6f59cdc29dda1':
    raise SystemExit('试印需要原始 0.25.0-rc1 离线页，见 docs/relief-art-025.md。')
entry = payload.decode('utf-8')
del payload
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
