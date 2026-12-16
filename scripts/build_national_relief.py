"""Shade the approved ETOPO1 grid for the broad physical-geography view.

Run build_nation_dem.py and build_national_lines.py first. Only the derived
WebP and 3D mesh ship.
The mesh uses every eighth node of the north-up 0.05 degree input. It is
for visual relief only, never for elevations, profiles or point lookup.
"""
import hashlib
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def map_plate(photo, height):
    """Feather along the geographic outline, in the DEM's native coordinates.

    Blur the *weight*, never the mountain ridges or boundary symbols. Keep
    enough of the neighbouring land to make the plateau legible to the west.
    """
    lines = json.loads((DATA / "national-lines.json").read_text())
    w, h = photo.size

    def project(points, scale=1):
        return [((x-60)*20*scale, (60-y)*20*scale) for x, y in points]

    shore = lines["coast"]
    outlines = [lines["land"][0] + shore[0][1:], *shore[1:]]
    mask = Image.new("L", (w, h))
    pen = ImageDraw.Draw(mask)
    for ring in outlines:
        pen.polygon(project(ring), fill=255)
    inner = np.asarray(mask.filter(ImageFilter.GaussianBlur(9)), dtype="float32") / 255
    for ring in outlines:
        pen.line(project(ring), fill=255, width=170, joint="curve")

    # Southern islands are separate points. Only soften the surrounding sea,
    # without inventing a closed polygon between independent maritime marks.
    for p in lines["islets"]:
        x, y = project([p])[0]
        pen.ellipse((x-66, y-66, x+66, y+66), fill=255)
    for arc in lines["maritime"]:
        pen.line(project(arc), fill=255, width=116)
    pen.ellipse((945, 734, 1230, 1125), fill=255)
    field = np.asarray(mask.filter(ImageFilter.GaussianBlur(83)), dtype="float32") / 255

    # Use a softly sampled elevation field and the local slope lighting to
    # vary the outer wash. A final guard only protects the source grid ends.
    coarse = Image.fromarray(np.clip((height+4000)/42, 0, 255).astype("uint8"))
    tone = np.asarray(coarse.filter(ImageFilter.GaussianBlur(19)), dtype="float32") / 255
    rgb = np.asarray(photo, dtype="float32")
    detail = (rgb[:,:,1]-162)/255
    ink = ease((field + .21*(tone-.48) + .12*detail - .045)/.91)
    y, x = np.mgrid[:h,:w]
    guard = ease(np.minimum(x,w-1-x)/148) * ease(y/108) * ease((h-1-y)/78)
    opacity = np.maximum(inner, ink) * guard
    # Desaturate the neighbouring relief without losing its valley forms.
    grey = (rgb @ np.array([.26,.61,.13],dtype="float32"))[:,:,None]
    outside = (1-inner)[:,:,None]
    rgb += outside * ((grey-rgb)*.32 + (np.array([240,235,213])-rgb)*.19)
    paper = np.array([244,240,222])
    rgb = paper + (rgb-paper) * opacity[:,:,None]
    plate = Image.fromarray(np.clip(rgb,0,255).astype("uint8"))

    # Antialias strokes in map coordinates. A pale casing holds the land line
    # over both the snow peaks and the dark river valleys.
    scale = 3
    ink = Image.new("RGBA", (w*scale, h*scale))
    pen = ImageDraw.Draw(ink)
    def stroke(kind, width, rgba):
        for polyline in lines[kind]:
            pen.line(project(polyline,scale), fill=rgba, width=round(width*scale), joint="curve")
    stroke("coast", 3.0, (250,245,208,202))
    stroke("coast", 1.6, (28,82,79,207))
    stroke("land", 6.6, (255,244,206,229))
    stroke("land", 3.1, (96,52,32,245))
    stroke("maritime", 5.0, (253,246,211,229))
    stroke("maritime", 2.6, (93,54,34,248))
    for x, y in project(lines["islets"],scale):
        r = 1.8 * scale
        pen.ellipse((x-r,y-r,x+r,y+r),fill=(255,242,194,240))
    ink = ink.resize((w,h),Image.Resampling.LANCZOS)
    plate.paste(ink,mask=ink.getchannel('A'))
    return plate


def main():
    height = load('heights.bin', '<i2').astype('float32')
    sea = load('ocean.bin', 'u1')
    photo = map_plate(shade(height, sea), height)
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
