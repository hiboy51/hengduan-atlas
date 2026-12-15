"""Build the Zoige group from Copernicus GLO-30 and same-day Sentinel-2 scenes.

Run with Pillow, numpy and rasterio installed; evaluation reads official scene
classification before imagery. Normal web/offline builds use the committed assets.
"""
import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
import math
from pathlib import Path
from urllib.parse import urlencode

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build_detail_tiles import DEM_ROOT, SENTINEL_ITEMS, area_bounds, get, reviewed_layers, write_group

AREA = "close-zoige-group"
BOUNDS = [102.323, 33.354, 103.099, 34.045]
SATELLITE = "https://earth-search.aws.element84.com/v1/search?"
CLOUDS = [8, 9, 10]


def read_pixels(path, bounds, w, h, mode, band=None, pad=0.0):
    west, south, east, north = bounds
    transform = from_bounds(west-pad, south-pad, east+pad, north+pad, w, h)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_TIMEOUT="25", GDAL_HTTP_MAX_RETRY="2"):
        with rasterio.open(path) as src:
            with WarpedVRT(src, crs="EPSG:4326", transform=transform, width=w, height=h,
                           resampling=mode) as vrt:
                return vrt.read(band) if band else np.moveaxis(vrt.read(), 0, -1)


def elevation(key, label, extent, medium=False):
    points_per_degree = 720 if medium else 3600
    west, south, east, north = [round(v*points_per_degree) for v in extent]
    w, h = east-west+1, north-south+1
    bounds = [v/points_per_degree for v in (west, south, east, north)]
    dem = np.zeros((h,w),dtype="float32")
    for lat in range(math.floor(bounds[1]),math.floor(bounds[3])+1):
        for lon in range(math.floor(bounds[0]),math.floor(bounds[2])+1):
            tile = f"Copernicus_DSM_COG_10_N{lat:02d}_00_E{lon:03d}_00_DEM"
            pixels = read_pixels(f"{DEM_ROOT}/{tile}/{tile}.tif", bounds, w, h,
                                 Resampling.average if medium else Resampling.bilinear, 1, .5/points_per_degree)
            valid = (pixels>0) & (pixels<9000)
            dem[valid] = pixels[valid]
    if not (0 < dem.min() < dem.max() < 9000):
        raise ValueError(f"Incomplete elevation coverage: {key}")
    return {"bounds": bounds, "w": w, "h": h, "step": 150 if medium else 30, "source": "copernicus-glo30",
            "label": label, **({} if medium else {"parent": AREA}),
            "height": b64encode(np.rint(dem).astype("<i2").tobytes()).decode()}


def classify(items, bounds, w, h):
    coverage = np.zeros((h, w), dtype="uint8")
    masks = []
    for scene in items:
        classes = read_pixels(scene["assets"]["scl"]["href"], bounds, w, h, Resampling.nearest, 1)
        valid = ~np.isin(classes, [0, 1])
        update = valid & ((coverage==0) | (np.isin(coverage, CLOUDS) & ~np.isin(classes, CLOUDS)))
        if update.any():
            coverage[update] = classes[update]
            masks.append((scene, update))
    return coverage, masks


def imagery(key, bounds, step, items, cache):
    west, south, east, north = bounds
    w = round((east-west)*111320*math.cos(math.radians((north+south)/2))/step)
    h = round((north-south)*111320/step)

    # Smaller QA pass avoids shipping missing footprints or cloud over a landmark.
    qa, _ = classify(items, bounds, min(w,280), min(h,280))
    cloud = float(np.isin(qa, CLOUDS).mean())
    if not qa.all() or cloud > (.055 if key == AREA else .035):
        raise ValueError(f"Invalid SCL crop for {key}: {cloud:.2%} cloud, {(qa==0).mean():.2%} missing")
    coverage, masks = classify(items, bounds, w, h)
    if not coverage.all():
        raise ValueError(f"Missing pixels for {key}: {(coverage==0).mean():.2%}")
    rgb = np.zeros((h, w, 3), dtype="uint8")
    for scene, update in masks:
        photo = read_pixels(scene["assets"]["visual"]["href"], bounds, w, h,
                            Resampling.average if step>10 else Resampling.bilinear)
        rgb[update] = photo[update,:3]
    if not np.isfinite(rgb).all() or rgb.std(axis=(0, 1)).min() < 5:
        raise ValueError(f"Empty Sentinel-2 photo: {key}")
    picture = Image.fromarray(rgb)
    preview = picture.copy()
    preview.thumbnail((650,650))
    preview.save(cache/f"{key}-{items[0]['id'].split('_')[2]}.jpg", quality=90)
    data = BytesIO()
    picture.save(data, "WEBP", quality=84 if step>10 else 90, method=4)
    sources = [f"{SENTINEL_ITEMS}/{scene['id']}" for scene, _ in masks]
    date = masks[0][0]["properties"]["datetime"][:10]
    print(f"{key}: {w}×{h}, {step}m, {date}, {cloud:.2%} cloud", flush=True)
    return {"bounds": bounds, "w": w, "h": h, "step": step, "source": sources[0], "sources": sources,
            "acquired": date, "footprint": "scl", "image": "data:image/webp;base64," + b64encode(data.getvalue()).decode()}


def build(cache, content, days):
    query = urlencode({"collections":"sentinel-2-l2a", "bbox":",".join(map(str,BOUNDS)),
                       "datetime":"2025-06-01T00:00:00Z/2026-10-31T23:59:59Z",
                       "sortby":"+properties.eo:cloud_cover", "limit":100})
    features = json.loads(get(SATELLITE+query,cache/"stac.json").read_bytes())["features"]
    group = json.loads(content.read_bytes())
    protected = reviewed_layers("zoige-group.js")
    tasks = [(AREA, group["title"], BOUNDS, True)]
    for member in group["members"]:
        if member.get("detailCore") and "core-"+member["id"] not in protected:
            tasks.append(("core-"+member["id"], member["label"], area_bounds(member["point"], (4.0,4.0)), False))
    with ThreadPoolExecutor(max_workers=5) as pool:
        grids = dict(zip((spec[0] for spec in tasks),pool.map(lambda spec:elevation(*spec),tasks)))
    for day in days:
        items = [item for item in features if day in item["id"]]
        if not items:
            continue
        items.sort(key=lambda x:x["properties"].get("eo:cloud_cover",0))
        print(f"Checking {day}: {len(items)} scenes",flush=True)
        try:
            photo = imagery(AREA,grids[AREA]["bounds"],75,items,cache)
            with ThreadPoolExecutor(max_workers=4) as pool:
                tasks = list(grids)[1:]
                photos = dict(zip(tasks,pool.map(lambda key:imagery(key,grids[key]["bounds"],10,items,cache),tasks)))
        except (ValueError,OSError,rasterio.errors.RasterioError) as issue:
            print(str(issue),flush=True)
            continue
        write_group("zoige-group.js", "zoigeGroup", grids, {AREA:photo, **photos})
        return

    raise ValueError("No same-day clear footprint covered the Zoige group and member crops.")


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache",type=Path,required=True)
    parser.add_argument("--content",type=Path,required=True,help="JSON object for the zoige travel group")
    parser.add_argument("--days",nargs="+",default=["20260813","20251015","20261030","20260505"])
    args=parser.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    build(args.cache,args.content,args.days)
