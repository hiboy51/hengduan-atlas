"""Recreate the surveyed road and sightline sheets. Optional: Rasterio, Pillow, NumPy.

Run from the repo root after checking the scene IDs in road-imagery.json.
The atlas build uses the committed grids, never the network. Each section is
a complete same-pass observation. Long east-west corridors use two adjacent
passes of the same day. Their split is geographic, never chosen by colour.
"""
from base64 import b64encode, b64decode
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build import PROJECT
from build_detail_tiles import SENTINEL_ITEMS, write_literal
from build_landmark_elevations import waypoint_positions
from build_sanjiangyuan_group import TILE90
from sentinel_mosaic import assemble
from sentinel_scene import build, _save

CACHE = PROJECT / "dist/road"
RECIPE = Path(__file__).with_name("road-imagery.json")
REVIEW = PROJECT / "data/imagery/scene-review.json"


def grid_size(bounds, step):
    w, s, e, n = bounds
    return (round((e-w)*111320*math.cos(math.radians((s+n)/2))/step),
            round((n-s)*111320/step))


def elevation(bounds, step):
    w, s, e, n = bounds
    nx, ny = grid_size(bounds, step)
    dx, dy = (e-w)/(2*nx), (n-s)/(2*ny)
    transform = from_bounds(w-dx, s-dy, e+dx, n+dy, nx+1, ny+1)
    values = np.zeros((ny+1, nx+1), dtype='float32')
    for lon in range(math.floor(w), math.ceil(e)):
        for lat in range(math.floor(s), math.ceil(n)):
            key = f"Copernicus_DSM_COG_30_N{lat:02d}_00_E{lon:03d}_00_DEM"
            path = CACHE / (key + ".tif")
            if not path.exists():
                with urlopen(f"{TILE90}/{key}/{key}.tif", timeout=60) as response:
                    _save(path, response.read())
            with rasterio.open(path) as src, WarpedVRT(
                    src, crs="EPSG:4326", transform=transform, width=nx+1, height=ny+1,
                    resampling=Resampling.bilinear, nodata=-9999) as vrt:
                tile = vrt.read(1, masked=True)
                np.copyto(values, tile.data, where=~np.ma.getmaskarray(tile))
    if not 0 < values.min() < values.max() < 9000:
        raise ValueError(f"Incomplete GLO-90 coverage at {bounds}")
    return dict(bounds=bounds, step=step, w=nx+1, h=ny+1, source="copernicus-glo90",
                height=b64encode(np.rint(values).astype('<i2').tobytes()).decode())


def road(spec):
    bounds, step = spec["bounds"], spec["step"]
    w, s, e, n = bounds
    width, height = grid_size(bounds, step)
    canvas = Image.new("RGB", (width, height))
    offset = 0
    parts = []
    for row in spec["sections"]:
        a, b, c, d = row["bounds"]
        point = [(a+c)/2, (b+d)/2]
        image, stats = assemble(row["bounds"], point, step, row["scenes"],
                                interior=len(row["scenes"]) > 1, return_pixels=True)
        if (b, d) == (s, n):
            box = (round((a-w)*width/(e-w)), 0, round((c-w)*width/(e-w)), height)
            start, end, total = box[0], box[2], width
        elif (a, c) == (w, e):
            box = (0, round((n-d)*height/(n-s)), width, round((n-b)*height/(n-s)))
            start, end, total = box[1], box[3], height
        else:
            raise ValueError("Expected full-width rows or full-height columns")
        if start != offset or not start < end <= total:
            raise ValueError("Gap or overlap between adjacent sections")
        offset = end
        size = box[2]-box[0], box[3]-box[1]
        canvas.paste(image.resize(size, Image.Resampling.LANCZOS), box)
        parts.append(dict(bounds=row["bounds"], **stats))
    scenes = list(dict.fromkeys(scene for part in parts for scene in part["scenes"]))
    if offset != total or len({scene.split("_")[2] for scene in scenes}) != 1:
        raise ValueError("Incomplete coverage or inconsistent acquisition dates")
    date = scenes[0].split("_")[2]
    sources = [f"{SENTINEL_ITEMS}/{scene}" for scene in scenes]
    stream = BytesIO()
    canvas.save(stream, "WEBP", quality=87, method=5)
    photo = dict(bounds=bounds, w=width, h=height, step=step, source=sources[0], sources=sources,
                 acquired=f"{date[:4]}-{date[4:6]}-{date[6:]}", footprint="scl",
                 rendering="reflectance", image="data:image/webp;base64,"+b64encode(stream.getvalue()).decode())
    return elevation(bounds, spec["grid"]), photo, dict(scene=scenes[0], scenes=scenes, sections=parts)


def main():
    terrain, photos = {}, {}
    review = json.loads(REVIEW.read_text())
    points = waypoint_positions()
    for name, spec in json.loads(RECIPE.read_text()).items():
        if name.startswith("close-view-"):
            key = name.removeprefix("close-view-")
            grid, photo, record = build(name, points[key], spec["scene"], bounds=spec["bounds"], res=10, max_cloud=.4)
            grid["label"] = {"qingrao": "青绕神山", "feilai": "飞来寺至卡瓦格博", "maobiliang": "猫鼻梁至幺妹峰"}[key]
        else:
            grid, photo, record = road(spec)
            grid["label"] = name.split("-")[-1].upper()
        photo["featherKm"] = spec["featherKm"]
        if "eastFeatherKm" in spec:
            photo["eastFeatherKm"] = spec["eastFeatherKm"]
        record["sha256"] = sha256(b64decode(photo["image"].split(",")[1])).hexdigest()
        print(name, photo["w"], photo["h"], record["sha256"][:12], flush=True)
        terrain[name], photos[name], review[name] = grid, photo, record
    write_literal("data/terrain/road-imagery.js", "roadElevation", terrain)
    write_literal("data/imagery/road-imagery.js", "roadSatellite", photos)
    REVIEW.write_text("{\n"+",\n".join("  "+json.dumps(k)+":"+json.dumps(v, separators=(",", ":"))
                                      for k, v in review.items())+"\n}\n")


if __name__ == "__main__":
    main()
