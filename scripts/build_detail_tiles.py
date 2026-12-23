"""Refresh the three offline detail tiles from Copernicus DEM and Sentinel-2.

Requires Pillow, NumPy and Rasterio. The regular HTML build uses the committed tiles and
does not need these dependencies or network access.
"""

import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
import math
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build import PROJECT
from check import read_literal
from material_dates import image_period, today_in_china

DEM_ROOT = "https://copernicus-dem-30m.s3.amazonaws.com"
SENTINEL_ITEMS = "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items"
SENTINEL_SCENES = {
    "tiger": "S2C_47RPL_20251028_0_L2A",
    "hailuo": "S2C_47RQN_20250925_0_L2A",
    "five-flower-lake": "S2C_48SUB_20250617_0_L2A",
}
CORE_SIZES_KM = {"tiger": (8, 8), "hailuo": (8, 8), "five-flower-lake": (7, 7)}


def get(url, path):
    if not path.exists():
        request = Request(url, headers={"User-Agent": "Hengduan educational atlas"})
        with urlopen(request, timeout=45) as response:
            data = response.read()
        with NamedTemporaryFile(dir=path.parent, delete=False) as downloaded:
            downloaded.write(data)
        Path(downloaded.name).replace(path)
    return path


def area_bounds(point, size):
    lon, lat = point
    width, height = size
    dx = width / (2 * 111.32 * math.cos(math.radians(lat)))
    dy = height / (2 * 111.32)
    return [round(value, 9) for value in (lon - dx, lat - dy, lon + dx, lat + dy)]


def crop_elevation(bounds, point, cache):
    lon, lat = map(math.floor, point)
    suffix = f"N{lat:02d}_00_E{lon:03d}"
    tile = f"Copernicus_DSM_COG_10_{suffix}_00_DEM"
    path = get(f"{DEM_ROOT}/{tile}/{tile}.tif", cache / f"{suffix}.tif")
    with Image.open(path) as raster:
        dx, dy, _ = raster.tag_v2[33550]
        _, _, _, x0, y0, _ = raster.tag_v2[33922]
        keys = raster.tag_v2[34735]
        raster_type = next((keys[i + 3] for i in range(4, len(keys), 4) if keys[i] == 1025), None)
        assert raster_type == 2, "Expected pixel-is-point georeferencing."
        west, south, east, north = bounds
        left, right = math.floor((west - x0) / dx), math.ceil((east - x0) / dx)
        top, bottom = math.floor((y0 - north) / dy), math.ceil((y0 - south) / dy)
        assert 0 <= left < right < raster.width and 0 <= top < bottom < raster.height
        heights = np.asarray(raster.crop((left, top, right + 1, bottom + 1)))
    assert np.isfinite(heights).all() and 0 < heights.min() < heights.max() < 9000
    return {
        "bounds": [x0 + left * dx, y0 - bottom * dy, x0 + right * dx, y0 - top * dy],
        "w": right - left + 1, "h": bottom - top + 1, "step": 30, "source": "copernicus-glo30",
        "height": b64encode(np.rint(heights).astype("<i2").tobytes()).decode(),
    }


def crop_imagery(bounds, latitude, place, cache, *, verified_footprint=False, resolution_m=10):
    west, south, east, north = bounds
    width = round((east - west) * 111320 * math.cos(math.radians(latitude)) / resolution_m)
    height = round((north - south) * 111320 / resolution_m)
    scene = SENTINEL_SCENES[place]
    url = f"{SENTINEL_ITEMS}/{scene}"
    metadata = json.loads(get(url, cache / f"{scene}.json").read_text())
    captured = metadata["properties"]["datetime"][:10]
    image_period({"source": url, "acquired": captured}, place, today_in_china())
    transform = from_bounds(*bounds, width, height)

    def window(asset):
        with rasterio.open(asset["href"]) as tile:
            with WarpedVRT(tile, crs="EPSG:4326", transform=transform, width=width, height=height,
                           resampling=Resampling.bilinear) as crop:
                return crop.read(masked=True)

    assets = metadata["assets"]
    with rasterio.Env(CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="30"):
        if place == "hailuo":
            # Reconstruct RGB from surface reflectance to retain texture on bright snow.
            channels, masks = [], []
            for color in ("red", "green", "blue"):
                asset = assets[color]
                band = asset["raster:bands"][0]
                raster = window(asset)[0]
                masks.append(np.ma.getmaskarray(raster))
                reflectance = raster.data * band["scale"] + band.get("offset", 0)
                channels.append(np.interp(reflectance, [0, .02, .05, .12, .3, .6, 1], [0, .10, .22, .40, .63, .83, .97]))
            pixels = np.rint(255 * np.stack(channels, axis=-1)).astype("uint8")
            empty = np.all(masks, axis=0)
            if empty.any():
                rgb = window(assets["visual"])
                assert not np.all(np.ma.getmaskarray(rgb), axis=0)[empty].any(), f"Coverage gap in {scene}"
                pixels[empty] = np.moveaxis(rgb.data, 0, -1)[empty]
        else:
            rgb = window(assets["visual"])
            # A valid scene can contain all-zero RGB pixels in deep terrain shadow.
            # An independently screened scene classification crop can certify coverage.
            if not verified_footprint:
                assert not np.all(np.ma.getmaskarray(rgb), axis=0).any(), f"Coverage gap in {scene}"
            pixels = np.moveaxis(rgb.data, 0, -1)
    assert pixels.shape == (height, width, 3) and pixels.std(axis=(0, 1)).min() > 7
    encoded = BytesIO()
    Image.fromarray(pixels).save(encoded, "WEBP", quality=92, method=4)
    return {
        "bounds": bounds, "w": width, "h": height, "step": resolution_m,
        "image": "data:image/webp;base64," + b64encode(encoded.getvalue()).decode(),
        "source": url, "acquired": captured,
        **({"footprint": "scl"} if verified_footprint else {}),
    }


def write_literal(path, name, data):
    if Path(path).parent.name == "imagery":
        today = today_in_china()
        for key, tile in data.items():
            image_period(tile, key, today)
    content = ",\n  ".join(
        json.dumps(key) + ":" + json.dumps(value, ensure_ascii=False, separators=(",", ":"))
        for key, value in data.items()
    )
    (PROJECT / path).write_text("const " + name + "={\n  " + content + "\n};\n", encoding="utf-8")


def reviewed_layers(filename="detail-satellite.js"):
    """Legacy RGB/mosaic tools must leave a reviewed crop and its aligned DEM together."""
    path = "data/imagery/" + filename
    if not (PROJECT / path).exists():
        return set()
    return {key for key, photo in read_literal(path).items() if photo.get("rendering") == "reflectance"}


def write_group(filename, prefix, terrain, imagery):
    """Update selected group layers without deleting unrelated or reviewed entries."""
    if terrain.keys() != imagery.keys():
        raise ValueError(f"Unpaired group layers in {filename}")
    protected = reviewed_layers(filename)
    for directory, suffix, changes in (("terrain", "Elevation", terrain), ("imagery", "Satellite", imagery)):
        path = f"data/{directory}/{filename}"
        current = read_literal(path) if (PROJECT / path).exists() else {}
        current.update({key: value for key, value in changes.items() if key not in protected})
        write_literal(path, prefix + suffix, current)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    cache = parser.parse_args().cache
    cache.mkdir(parents=True, exist_ok=True)
    outline = read_literal("data/vectors/glaciers.js")["hailuo"]["outline"]
    points = {
        "tiger": [100.1141, 27.1922],
        "hailuo": np.asarray(outline).mean(axis=0).tolist(),
        "five-flower-lake": read_literal("content/extra-landmarks.js")["five-flower-lake"]["point"],
    }
    parents = read_literal("data/terrain/closeup-index.js")
    labels = {"tiger": "虎跳峡", "hailuo": "海螺沟冰川", "five-flower-lake": "九寨沟 · 五花海"}

    def build(place):
        name = "core-" + place
        point = points[place]
        elevation = crop_elevation(area_bounds(point, CORE_SIZES_KM[place]), point, cache)
        elevation.update({"label": labels[place], "parent": parents[place]})
        imagery = crop_imagery(elevation["bounds"], point[1], place, cache)
        return place, name, elevation, imagery

    protected = reviewed_layers()
    tasks = [key for key in CORE_SIZES_KM if "core-" + key not in protected]
    if not tasks:
        print("All pilot tiles use reviewed imagery. Use sentinel_scene.py to prepare replacements.")
        return
    with ThreadPoolExecutor() as pool:
        tiles = list(pool.map(build, tasks))
    for path, name, index in (("data/terrain/detail-elevation.js", "detailElevation", 2),
                              ("data/imagery/detail-satellite.js", "detailSatellite", 3)):
        current = read_literal(path) if (PROJECT / path).exists() else {}
        current.update({tile[1]: tile[index] for tile in tiles})
        write_literal(path, name, current)
    for place, name, dem, photo in tiles:
        print(f"{place}: DEM {dem['w']}×{dem['h']}, image {photo['w']}×{photo['h']}")


if __name__ == "__main__":
    main()
