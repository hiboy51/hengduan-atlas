"""Build additional offline 10 m / 30 m landmark crops while keeping the three pilot scenes."""

import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import math
from pathlib import Path
import re

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build import PROJECT
from build_detail_tiles import (DEM_ROOT, CORE_SIZES_KM, SENTINEL_SCENES, area_bounds,
                                SENTINEL_ITEMS, crop_imagery, reviewed_layers, write_literal)
from build_landmark_elevations import GRIDS
from check import read_literal
from material_dates import image_period, today_in_china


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


def verified_scene(photo, key):
    """Legacy refreshes can only reuse a dated, single-pass Sentinel product."""
    image_period(photo, key, today_in_china())
    scene = photo["source"].rsplit("/", 1)[-1]
    if (not re.fullmatch(r"S2[A-Z]_\d{2}[A-Z]{3}_\d{8}_\d+_L2A", scene)
            or photo["source"] != f"{SENTINEL_ITEMS}/{scene}" or len(photo.get("sources", [])) > 1):
        raise ValueError(f"{key}: use sentinel_scene.py or sentinel_mosaic.py to review a new scene")
    return scene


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
        if place in tasks:
            SENTINEL_SCENES[place] = verified_scene(photo, identifier)
            if photo.get("footprint") == "scl":
                verified_footprints.add(place)

    def build(key):
        scene = SENTINEL_SCENES.get(key)
        if not scene:
            raise ValueError(f"{key}: select a dated Sentinel-2 scene with sentinel_scene.py")
        path = cache / f"{key}-{args.size:g}-{scene}.json"
        if path.exists():
            dem, photo = json.loads(path.read_text())
        else:
            dem = crop_grid(inside_parent(points[key], elevation[parents[key]]["bounds"], args.size))
            dem.update({"parent": parents[key], "label": names[key]})
            photo = crop_imagery(dem["bounds"], points[key][1], key, cache,
                                 verified_footprint=key in verified_footprints)
        if verified_scene(photo, key) != scene or dem["bounds"] != photo["bounds"]:
            raise ValueError(f"{key}: source or bounds differ from reviewed scene")
        if path.exists():
            return [dem, photo]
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
