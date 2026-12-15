"""Build Xinduqiao's regional satellite layer and village/viewpoint cores."""
import argparse
from base64 import b64decode, b64encode
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from build_detail_tiles import reviewed_layers, write_group
from check import read_literal
from extend_detail_tiles import crop_grid, crop_photo, inside_parent

parent = 'close-xindu-group'
bounds = [101.437, 29.816, 101.661, 30.255]


def build(cache):
    group = read_literal('content/travel-groups.js')['xindu']
    protected = reviewed_layers('xindu-group.js')
    mid = crop_grid(bounds)
    w, h = mid['w'], mid['h']
    samples = np.frombuffer(b64decode(mid['height']), dtype='<i2').reshape(h, w)
    ix = np.rint(np.linspace(0, w - 1, w//3+1)).astype(int)
    iy = np.rint(np.linspace(0, h - 1, h//3+1)).astype(int)
    mid.update(w=len(ix), h=len(iy), step=90, label=group['title'],
               height=b64encode(samples[np.ix_(iy, ix)].tobytes()).decode())
    middle = [(bounds[0]+bounds[2])/2, (bounds[1]+bounds[3])/2]
    photo = crop_photo(mid['bounds'], middle, parent, cache, resolution_m=35)

    def build_core(member):
        point = member['point']
        key = 'core-'+member['id']
        raster = crop_grid(inside_parent(point, mid['bounds'], 3.2))
        raster.update(parent=parent, label=member['label'])
        return key, raster, crop_photo(raster['bounds'], point, key, cache)

    members = [m for m in group['members'] if m.get('detailCore') and 'core-'+m['id'] not in protected]
    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = [(parent, mid, photo), *pool.map(build_core, members)]
    write_group('xindu-group.js', 'xinduGroup', {k:t for k,t,_ in rows}, {k:s for k,_,s in rows})
    for key, terrain, satellite in rows:
        print(f"{key}: {terrain['w']}x{terrain['h']} DEM; {satellite['w']}x{satellite['h']} RGB")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True, type=Path)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    build(args.cache)
