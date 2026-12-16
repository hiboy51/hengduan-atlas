"""Derive a display-only relief field from the previously verified Terrarium DEM.
Run with NumPy and Pillow. Reads only the existing tile cache, never downloads.
"""
from pathlib import Path
import hashlib
import json
import sys
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT/'scripts'))
from build_atlas_shade import project, blur, BBOX


def surface():
    audit = json.loads((ROOT/'data/terrain/atlas-shade.json').read_text())
    assert list(BBOX) == audit['bounds']
    cache = ROOT/'dist/relief-sources/cache/9'
    if not cache.exists():
        cache = ROOT/'dist/v24/shade/cache/9'
    raw = np.empty((3840, 3840), dtype=np.float32)
    for y in range(204, 219):
        for x in range(391, 406):
            key = f'{x}/{y}.png'
            file = cache/key
            if hashlib.sha256(file.read_bytes()).hexdigest() != audit['tiles'][key]:
                raise ValueError(f'Unexpected elevation source {key}')
            rgb = np.asarray(Image.open(file), dtype=np.float32)
            i, j = (y-204)*256, (x-391)*256
            raw[i:i+256, j:j+256] = rgb[:,:,0]*256 + rgb[:,:,1] + rgb[:,:,2]/256 - 32768
    for i, j, old, new in audit['negativeCells']:
        assert raw[i,j] == old
        raw[i,j] = new
    return project(raw, (391*256, 204*256), 1800, 1800, True)


def light(h):
    # Angular horizon in eight azimuths. The NW quadrant also occludes direct light.
    rows, cols = h.shape
    west, south, east, north = BBOX
    dx = (111320*np.cos(np.radians(np.linspace(north,south,rows)))[:,None]*(east-west)/(cols-1)).astype('f4')
    dy = 111320*(north-south)/(rows-1)
    edge = np.pad(h, 48, mode='reflect')
    occlusion = np.zeros_like(h)
    cast = np.zeros_like(h)
    for x,y in [(-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)]:
        sky = np.zeros_like(h)
        length = np.hypot(x*dx, y*dy)
        for step in (1,2,3,5,8,13,21,32,48):
            i,j = 48+y*step,48+x*step
            sky = np.maximum(sky, (edge[i:i+rows,j:j+cols]-h)/(length*step))
        occlusion += np.arctan(sky)/8
        if x == -1 and y in (-1,0):
            cast += np.clip((sky-.165)/.23,0,1)*(.75 if y else .25)
    def sun(plane):
        sy,sx = np.gradient(plane)
        p,q = sx/dx,sy/dy
        return (.77*p + .57*q + .28)/np.sqrt(1 + p*p + q*q)
    # Local rock faces and a second, softer source for the overall ridgeline.
    ridge = np.tanh((h - blur(h,8))/365)
    value = .51 + .84*(sun(h)-.28) + .50*(sun(blur(h,3))-.28) - .20*cast
    value += .085*ridge + .49*(.10-occlusion)
    elevation = h / 7200
    exposure = .55 + .23*ridge - .81*occlusion
    # Keep fine luminance in both red and green to tolerate 4:2:0 compression.
    return np.stack((.82*value+.18*exposure, value, elevation), axis=-1)


if __name__ == '__main__':
    values = (light(surface())*255).round().clip(0,255).astype('uint8')
    path = HERE/'field.webp'
    Image.fromarray(values).save(path, 'WEBP', quality=91, method=6)
    print(path, path.stat().st_size, hashlib.sha256(path.read_bytes()).hexdigest())
