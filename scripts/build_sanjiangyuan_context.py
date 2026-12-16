"""Build the seven same-pass Sanjiangyuan context windows. Requires rasterio, NumPy and Pillow."""

import argparse
from base64 import b64encode
from io import BytesIO
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.warp import reproject, transform_bounds
from rasterio.windows import Window

from build_detail_tiles import SENTINEL_ITEMS, area_bounds, get, write_literal
from build_sanjiangyuan_group import TILE90
from check import read_literal

GRID = 1200  # native 3 arcsecond GLO-90 samples, including west and north
STEP = 30
LAYER = "sanjiangyuan-context.js"


def bounds_for(member):
    key = member["id"]
    lon, lat = member["point"]
    # Pins are on the western side of each lake. Frame the visible shores
    # on the common 47SLU pass, stopping short of its southeastern swath edge.
    if key == "zhaling":
        return [97.01, 34.73, 97.48, 35.10]
    if key == "eling":
        return [97.48, 34.74, 97.92, 35.13]
    size = (27, 27)
    if key == "zhimenda":
        lon, lat = 97.2481, 33.0219  # Keep the verified window with the river south of its centre.
        size = (19.5, 19.5)  # swath edge to the southeast
    elif key == "sanjiang-zaduo":
        # Exclude an isolated SCL no-data pixel at 95.24031 E, 32.96279 N.
        lat -= .03
        size = (26, 20)
    return [round(v * GRID) / GRID for v in area_bounds((lon, lat), size)]


def elevation(bounds, cache):
    west, south, east, north = [round(v * GRID) for v in bounds]
    h, w = north - south + 1, east - west + 1
    values = np.full((h, w), np.nan, dtype="float32")
    for lat in range((south - 1) // GRID, (north - 1) // GRID + 1):
        for lon in range(west // GRID, east // GRID + 1):
            name = f"Copernicus_DSM_COG_30_N{lat:02d}_00_E{lon:03d}_00_DEM"
            path = get(f"{TILE90}/{name}/{name}.tif", cache / (name + ".tif"))
            with rasterio.open(path) as src:
                if (src.crs != rasterio.crs.CRS.from_epsg(4326) or src.shape != (GRID, GRID)
                        or not np.allclose(src.xy(0, 0), (lon, lat + 1), rtol=0, atol=1e-9)
                        or not np.allclose(src.res, (1 / GRID, 1 / GRID), rtol=0, atol=1e-12)):
                    raise ValueError(f"Unexpected GLO-90 grid in {name}")
                # Work in integer grid indices to copy shared tile boundaries exactly once.
                x = lon * GRID - west
                y = north - (lat + 1) * GRID
                left, top = max(0, x), max(0, y)
                right, bottom = min(w, x + GRID), min(h, y + GRID)
                window = Window(left - x, top - y, right - left, bottom - top)
                values[top:bottom, left:right] = src.read(1, window=window, masked=True).filled(np.nan)
    if not np.isfinite(values).all() or not 0 < values.min() < values.max() < 9000:
        raise ValueError(f"Incomplete GLO-90 coverage at {bounds}")
    return {"bounds": bounds, "w": w, "h": h, "step": 90, "source": "copernicus-glo90",
            "height": b64encode(np.rint(values).astype("<i2").tobytes()).decode()}


def enclosing_window(src, bounds):
    xmin, ymin, xmax, ymax = transform_bounds("EPSG:4326", src.crs, *bounds)
    top, left = src.index(xmin, ymax)
    bottom, right = src.index(xmax, ymin)
    if left < 0 or top < 0 or right >= src.width or bottom >= src.height:
        raise ValueError(f"Window outside {src.name}")
    return Window(left, top, right - left + 1, bottom - top + 1)


def scene_metadata(scene, cache):
    path = get(f"{SENTINEL_ITEMS}/{scene}", cache / (scene + ".json"))
    item = json.loads(path.read_bytes())
    if item["id"] != scene:
        raise ValueError(f"Unexpected Sentinel-2 item in {path}")
    return item


def read_rgb(item, cache, window, transform, crs):
    # Read the first real COG overview (20 m) on the source SCL lattice.
    indices = "-".join(map(str, window.flatten()))
    path = cache / f"{item['id']}-{indices}-20m.npy"
    if path.exists():
        rgb = np.load(path, allow_pickle=False)
        if rgb.shape != (3, window.height, window.width) or rgb.dtype != np.uint8:
            raise ValueError(f"Invalid RGB cache {path}")
        return rgb
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_TIMEOUT="60", GDAL_HTTP_MAX_RETRY="2", GDAL_HTTP_RETRY_DELAY="1"):
        with rasterio.open(item["assets"]["visual"]["href"], overview_level=0) as src:
            if src.crs != crs or src.res != (20, 20) or src.window_transform(window) != transform:
                raise ValueError(f"Misaligned Sentinel-2 overview in {item['id']}")
            rgb = src.read(window=window)
    np.save(path, rgb, allow_pickle=False)
    return rgb


def satellite(key, bounds, core, cache):
    scene = core["source"].rsplit("/", 1)[1]
    original = scene_metadata(scene, cache)
    if key == "tongtian-bridge":
        # The core is 6.9 km from the western edge of 47SKT. The overlapping
        # 46SGC tile covers the entire context, so no seam crosses the bridge.
        scene = "S2C_46SGC_20250924_0_L2A"
    item = scene_metadata(scene, cache)
    date = item["properties"]["datetime"][:10]
    if (date != core["acquired"] or item["properties"]["s2:datatake_id"]
            != original["properties"]["s2:datatake_id"]):
        raise ValueError(f"Context and core are from different passes at {key}")

    assets = item["assets"]
    scl = get(assets["scl"]["href"], cache / (scene + "-scl.tif"))
    with rasterio.open(scl) as src:
        window = enclosing_window(src, bounds)
        classes = src.read(1, window=window)
        transform = src.window_transform(window)
        crs = src.crs
    obscured = np.isin(classes, [3, 8, 9, 10]).mean()
    if np.isin(classes, [0, 1]).any() or obscured > .004:
        raise ValueError(f"Missing, defective or cloudy Sentinel-2 data at {key}")
    print(f"{key} {scene} SCL cloud/shadow {100 * obscured:.4f}%")

    rgb = read_rgb(item, cache, window, transform, crs)
    west, south, east, north = bounds
    w = round((east - west) * 111320 * math.cos(math.radians((north + south) / 2)) / STEP)
    h = round((north - south) * 111320 / STEP)
    pixels = np.zeros((3, h, w), dtype="uint8")
    reproject(rgb, pixels, src_transform=transform, src_crs=crs, dst_crs="EPSG:4326",
              dst_transform=from_bounds(*bounds, w, h), resampling=Resampling.average)
    if pixels.std(axis=(1, 2)).min() < 7 or (pixels.sum(axis=0) == 0).any():
        raise ValueError(f"Incomplete RGB at {key}")
    encoded = BytesIO()
    Image.fromarray(np.moveaxis(pixels, 0, -1)).save(encoded, "WEBP", quality=84, method=4)
    return {"bounds": bounds, "w": w, "h": h, "step": STEP, "source": f"{SENTINEL_ITEMS}/{scene}",
            "acquired": date, "footprint": "scl",
            "image": "data:image/webp;base64," + b64encode(encoded.getvalue()).decode()}


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    members = read_literal("content/travel-groups.js")["sanjiangyuan"]["members"]
    cores = read_literal("data/imagery/sanjiangyuan-group.js")
    dem, images = {}, {}
    for member in members:
        key = member["id"]
        core = cores["core-" + key]
        name = "close-context-" + key
        bounds = bounds_for(member)
        west, south, east, north = core["bounds"]
        if not (bounds[0] < west < east < bounds[2] and bounds[1] < south < north < bounds[3]):
            raise ValueError(f"Context does not contain core at {key}")
        dem[name] = {**elevation(bounds, cache), "label": member["label"]}
        images[name] = satellite(key, bounds, core, cache)
    write_literal("data/terrain/" + LAYER, "sanjiangyuanContextElevation", dem)
    write_literal("data/imagery/" + LAYER, "sanjiangyuanContextSatellite", images)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("dist/sanjiang-context"))
    build(parser.parse_args().cache)
