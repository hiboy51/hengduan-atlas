"""Build offline Dangling and Larung valley scenes from Copernicus GLO-30 and Sentinel-2."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from urllib.parse import urlencode

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build_detail_tiles import (
    SENTINEL_SCENES, area_bounds, crop_elevation, crop_imagery, get, write_literal,
)
from build_genie_south_tiles import downsample

PLACES = {
    "dangling": ("党岭村", [101.40528, 31.07336], (11, 10)),
    "seda": ("色达 · 喇荣五明佛学院", [100.46927, 32.15310], (9, 8)),
}
COLLECTION = "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items"


def scout(key, bounds, cache):
    # Search scene metadata by AOI then test the actual cropped classification.
    # Low scene-wide cloud cover by itself is not evidence for this valley.
    params = {"bbox": ",".join(map(str, bounds)), "limit": 100,
              "datetime": "2025-09-01T00:00:00Z/2025-11-20T23:59:59Z"}
    content = json.loads(get(f"{COLLECTION}?{urlencode(params)}", cache / f"{key}-catalog.json").read_text())
    items = sorted(content["features"], key=lambda item: item["properties"].get("eo:cloud_cover", 100))
    width, height = 136, 144
    transform = from_bounds(*bounds, width, height)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_TIMEOUT="20", GDAL_HTTP_MAX_RETRY="1"):
        for item in items[:40]:
            if "scl" not in item["assets"]:
                continue
            try:
                with rasterio.open(item["assets"]["scl"]["href"]) as source:
                    with WarpedVRT(source, crs="EPSG:4326", transform=transform, width=width,
                                   height=height, nodata=0, resampling=Resampling.nearest) as crop:
                        data = crop.read(1)
            except rasterio.errors.RasterioIOError:
                continue
            cloudy = np.isin(data, [3, 8, 9, 10]).mean()
            snow = (data == 11).mean()
            if not np.any(data == 0) and cloudy < .003 and (key != "seda" or snow < .02):
                print(f"{key}: {item['id']} AOI SCL cloud/shadow={cloudy:.2%}, snow={snow:.2%}", flush=True)
                return item["id"]
    raise ValueError(f"No fully covered Sentinel-2 scene with <0.3% mapped cloud/shadow for {key}")


def make_tiles(item, cache):
    key, (label, point, size) = item
    area, core = f"close-{key}", f"core-{key}"
    overview = downsample(crop_elevation(area_bounds(point, size), point, cache))
    overview["label"] = label
    grid = crop_elevation(area_bounds(point, (6, 6)), point, cache)
    grid.update(label=label, parent=area)
    scene = scout(key, overview["bounds"], cache)
    SENTINEL_SCENES.update({area: scene, core: scene})
    # Prime metadata once before starting sequential crops.
    get(f"{COLLECTION}/{scene}", cache / f"{scene}.json")
    return [
        (layer, dem, crop_imagery(dem["bounds"], point[1], layer, cache,
                                  verified_footprint=True, resolution_m=resolution))
        for layer, dem, resolution in [(area, overview, 20), (core, grid, 10)]
    ]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--cache", type=Path, required=True)
    args = cli.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = [tile for place in pool.map(lambda item: make_tiles(item, args.cache), PLACES.items()) for tile in place]
    write_literal("data/terrain/dangling-seda.js", "danglingSedaElevation", {name: dem for name, dem, _ in results})
    write_literal("data/imagery/dangling-seda.js", "danglingSedaSatellite", {name: image for name, _, image in results})
    for name, dem, image in results:
        print(f"{name}: {dem['bounds']} DEM {dem['w']}x{dem['h']}, RGB {image['w']}x{image['h']} {image['acquired']}")


if __name__ == "__main__":
    main()
