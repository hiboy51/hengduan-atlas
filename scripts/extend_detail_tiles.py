"""Build additional offline 10 m / 30 m landmark crops while keeping the three pilot scenes."""

import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor, as_completed
from io import BytesIO
import json
import math
from pathlib import Path
import re
from urllib.parse import urlencode

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build import PROJECT
from build_detail_tiles import (DEM_ROOT, CORE_SIZES_KM, SENTINEL_SCENES, area_bounds,
                                crop_imagery, get, reviewed_layers, write_literal)
from build_landmark_elevations import GRIDS
from check import read_literal

MOSAIC_SOURCE = "https://cloudless.eox.at/documentation/product-list"
WMS = "https://tiles.maps.eox.at/wms"


def crop_grid(bounds):
    west, south, east, north = bounds
    x0, y0, x1, y1 = [round(value * 3600) for value in bounds]
    width, height = x1 - x0 + 1, y1 - y0 + 1
    transform = from_bounds((x0-.5)/3600, (y0-.5)/3600, (x1+.5)/3600, (y1+.5)/3600, width, height)
    output = np.full((height, width), np.nan, dtype="float32")
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_TIMEOUT="20", GDAL_HTTP_MAX_RETRY="2"):
        for lat in range(math.floor(south), math.floor(north)+1):
            for lon in range(math.floor(west), math.floor(east)+1):
                tile = f"Copernicus_DSM_COG_10_N{lat:02d}_00_E{lon:03d}_00_DEM"
                with rasterio.open(f"{DEM_ROOT}/{tile}/{tile}.tif") as source:
                    with WarpedVRT(source, crs="EPSG:4326", transform=transform, width=width, height=height,
                                   nodata=-9999, resampling=Resampling.bilinear) as crop:
                        data = crop.read(1, masked=True)
                        mask = ~np.ma.getmaskarray(data)
                        output[mask] = data.data[mask]
    if not np.isfinite(output).all() or not 0 < output.min() < output.max() < 9000:
        raise ValueError("Incomplete Copernicus high-resolution coverage")
    return {
        "bounds": [x0/3600, y0/3600, x1/3600, y1/3600], "w": width, "h": height,
        "step": 30, "source": "copernicus-glo30",
        "height": b64encode(np.rint(output).astype("<i2").tobytes()).decode(),
    }


def crop_photo(bounds, point, place, cache, *, resolution_m=10):
    west, south, east, north = bounds
    width = round((east-west)*111320*math.cos(math.radians(point[1]))/resolution_m)
    height = round((north-south)*111320/resolution_m)
    params = {"service": "WMS", "request": "GetMap", "version": "1.1.1", "layers": "s2cloudless",
              "styles": "", "format": "image/jpeg", "srs": "EPSG:4326",
              "bbox": ",".join(map(str, bounds)), "width": width, "height": height}
    path = get(f"{WMS}?{urlencode(params)}", cache / f"{place}-{width}x{height}.jpg")
    with Image.open(path) as image:
        rgb = image.convert("RGB")
    if rgb.size != (width, height) or np.asarray(rgb).std(axis=(0, 1)).min() < 4:
        raise ValueError("Incomplete satellite image")
    encoded = BytesIO()
    rgb.save(encoded, "WEBP", quality=90, method=4)
    return {"bounds": bounds, "w": width, "h": height, "step": resolution_m, "source": MOSAIC_SOURCE,
            "mosaic": "eox-2016", "image": "data:image/webp;base64," + b64encode(encoded.getvalue()).decode()}


def landmarks():
    atlas = (PROJECT / "src/atlas.js").read_text()
    point_text = atlas.split("const geographicPlaces={", 1)[1].split("};", 1)[0]
    catalog = (PROJECT / "content/catalog.js").read_text()
    names = dict(re.findall(r"^\s*(\w+):\['([^']+)'", catalog.split("const places=", 1)[1], re.M))
    points = {key: [float(x), float(y)] for key, x, y in re.findall(r"(\w+):\[([\d.]+),([\d.]+)\]", point_text)}
    outlines = read_literal("data/vectors/glaciers.js")
    for key in ("hailuo", "mingyong"):
        points[key] = np.asarray(outlines[key]["outline"]).mean(axis=0).tolist()
    for key, landmark in read_literal("content/extra-landmarks.js").items():
        names[key], points[key] = landmark["name"], landmark["point"]
    return names, points


def inside_parent(point, parent_bounds, size):
    ideal = area_bounds(point, (size, size))
    return [max(ideal[0], parent_bounds[0]+.0006), max(ideal[1], parent_bounds[1]+.0006),
            min(ideal[2], parent_bounds[2]-.0006), min(ideal[3], parent_bounds[3]-.0006)]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--cache", required=True, type=Path)
    cli.add_argument("--workers", type=int, default=8)
    cli.add_argument("--size", type=float, default=6)
    cli.add_argument("--limit", type=int)
    args = cli.parse_args()
    cache = args.cache
    cache.mkdir(parents=True, exist_ok=True)
    names, points = landmarks()
    parents = read_literal("data/terrain/closeup-index.js")
    # Do not duplicate dedicated group/addition cores in detail-elevation.js,
    # or replace reviewed scenes with an old cached TCI and a new grid.
    elevation = {}
    for name in GRIDS:
        if name != "detail-elevation.js":
            elevation.update(read_literal("data/terrain/" + name))
    protected = reviewed_layers()
    tasks = [key for key in parents if key not in CORE_SIZES_KM
             and f"core-{key}" not in elevation and f"core-{key}" not in protected][:args.limit]
    if not tasks:
        print("No legacy detail crops to refresh.")
        return
    # Reuse the verified acquisition IDs distributed with the current atlas.
    verified_footprints = set()
    for identifier, photo in read_literal("data/imagery/detail-satellite.js").items():
        place = identifier.removeprefix("core-")
        if photo.get("acquired") and place in tasks:
            SENTINEL_SCENES[place] = photo["source"].rsplit("/", 1)[1]
            if photo.get("footprint") == "scl":
                verified_footprints.add(place)

    def build(key):
        scene = SENTINEL_SCENES.get(key)
        variant = scene or "eox-2016"
        path = cache / f"{key}-{args.size:g}-{variant}.json"
        if path.exists():
            return json.loads(path.read_text())
        dem = crop_grid(inside_parent(points[key], elevation[parents[key]]["bounds"], args.size))
        dem.update({"parent": parents[key], "label": names[key]})
        photo = (crop_imagery(dem["bounds"], points[key][1], key, cache,
                              verified_footprint=key in verified_footprints) if scene
                 else crop_photo(dem["bounds"], points[key], key, cache))
        result = [dem, photo]
        path.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
        return result

    done = {}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        jobs = {pool.submit(build, key): key for key in tasks}
        for job in as_completed(jobs):
            key = jobs[job]
            try:
                done[key] = job.result()
                print(f"[{len(done)}/{len(tasks)}] {key}", flush=True)
            except (OSError, ValueError, rasterio.errors.RasterioError) as error:
                print(f"ERROR {key}: {error}", flush=True)
    # Keep verified successful crops if a single remote request fails.
    for i, (file, identifier) in enumerate((("data/terrain/detail-elevation.js", "detailElevation"),
                                           ("data/imagery/detail-satellite.js", "detailSatellite"))):
        data = read_literal(file)
        data.update({"core-"+key: done[key][i] for key in tasks if key in done})
        write_literal(file, identifier, data)
    if len(done) != len(tasks):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
