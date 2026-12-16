"""Shade the approved ETOPO1 grid for the broad physical-geography view.

Run build_nation_dem.py first. Only the derived WebP and 3D mesh ship.
The mesh uses every eighth node of the north-up 0.05 degree input. It is
for visual relief only, never for elevations, profiles or point lookup.
"""
import hashlib
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image

WORK = Path("dist/nation-work")
DATA = Path("data/terrain")


def load(name, dtype):
    entry = json.loads((DATA / "nation-dem.json").read_text())["grids"][name]
    blob = (WORK / name).read_bytes()
    assert hashlib.sha256(blob).hexdigest() == entry["sha256"]
    assert (entry["w"], entry["h"]) == (1761, 1201)
    return np.frombuffer(blob, dtype=dtype).reshape(1201, 1761)


def palette(field, stops):
    values, colours = zip(*stops)
    return np.stack([np.interp(field, values, channel) for channel in zip(*colours)], axis=-1)


def shade(height, sea):
    # A fixed NW key light, and broader illumination on the ridge shoulders.
    land = np.maximum(0, height)
    cosine = np.cos(np.deg2rad(np.linspace(60, 0, land.shape[0])))[:, None]
    slope = np.zeros_like(land)
    for radius, strength in [(1, .54), (3, .31), (8, .15)]:
        pad = np.pad(land, radius, mode='edge')
        mid = slice(radius, -radius)
        east = (pad[mid, 2*radius:] - pad[mid, :-2*radius]) / cosine
        south = pad[2*radius:, mid] - pad[:-2*radius, mid]
        slope += strength * np.tanh((.77*east+.63*south)/(470 * radius**.42))
    coast = np.asarray(sea, dtype=bool)
    colours = palette(land, [
        (0, (149, 192, 156)), (200, (143, 184, 145)), (650, (164, 189, 139)),
        (1100, (197, 198, 147)), (1850, (225, 202, 151)), (3000, (215, 181, 144)),
        (4100, (197, 164, 140)), (4850, (216, 192, 164)), (5800, (251, 242, 212)),
        (6900, (255, 251, 241))])
    lit = np.maximum(0, slope)[:, :, None]
    shadow = np.maximum(0, -slope)[:, :, None]
    colours += lit * [94, 80, 60]
    colours = colours * (1 - shadow*.91) + shadow*.91 * [23, 57, 74]
    colours[coast] = palette(-height[coast], [
        (0, (165, 205, 195)), (60, (134, 187, 185)), (520, (105, 163, 171)),
        (2400, (82, 139, 153)), (5300, (64, 119, 138))])
    return Image.fromarray(np.clip(colours, 0, 255).astype('uint8'))


def main():
    height = load('heights.bin', '<i2').astype('float32')
    sea = load('ocean.bin', 'u1')
    photo = shade(height, sea)
    stream = io.BytesIO()
    photo.save(stream, 'WEBP', quality=80, method=6)
    mesh = np.clip(np.rint(height[::8, ::8]/32), 0, 255).astype('uint8')
    assert mesh.shape == (151, 221)
    payload = mesh.tobytes() + stream.getvalue()
    (DATA/'national-view.bin').write_bytes(payload)
    print(len(payload), hashlib.sha256(payload).hexdigest())
    photo.thumbnail((880, 600))
    photo.save(WORK/'national-proof.png')


if __name__ == '__main__':
    main()
