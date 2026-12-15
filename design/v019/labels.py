"""Render a separate label proof, without changing the map or the 0.19 comparison."""
import argparse
from pathlib import Path

HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--web', type=Path, help='Root of an already built streaming site')
args = parser.parse_args()
root = args.web or Path('dist')
out = root / 'labels'
out.mkdir(exist_ok=True)
# The web copy lives alongside its original so relative tile URLs keep working.
atlas = root / 'labels-atlas.html' if args.web else out / 'atlas.html'
entry = (root / 'index.html').read_text()
assert entry.count('id="hengduan-atlas"') == 1
assert entry.count('</style>') >= 1
css = (HERE / 'labels.css').read_text()
bridge = (HERE / 'labels-bridge.js').read_text()
entry = entry.replace('id="hengduan-atlas"', 'id="hengduan-atlas" data-label-style="b"', 1)
entry = entry.replace('</style>', css + '\n</style>\n<script>' + bridge + '</script>', 1)
atlas.write_text(entry)
template = (HERE / 'labels.html').read_text()
(out / 'index.html').write_text(template.replace('ATLAS_FILE', '../labels-atlas.html' if args.web else 'atlas.html'))
print(out / 'index.html')
