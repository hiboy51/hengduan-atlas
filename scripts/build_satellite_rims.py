"""Build satellite-view terrain surrounds from cached Mapzen and Copernicus DEM tiles.

Run from any directory with Python 3.10+, NumPy, Pillow and Rasterio. Pass --check to
verify that the checked-in grid matches the local inputs without rewriting it.
"""

import argparse
from base64 import b64encode
import hashlib
from io import BytesIO
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
import rasterio

from build_atlas_shade import N, Z, mercator
from build_landmark_elevations import GRIDS, literal
from build_sanjiangyuan_context import GRID, TILE90


PROJECT = Path(__file__).resolve().parents[1]
TERRAIN = PROJECT / "data/terrain"
CACHE = PROJECT / "dist"
OUTPUT = TERRAIN / "satellite-rims.js"
SPACING_KM = 0.31
# Limit the 5 May cloud coverage and stay within the edge of
# the 4 May swath at Yushu. The DEM and the optical rim use one extent.
RIM_LIMIT_KM = {"close-lixiao": 25, "close-yushu-valley": 14, "close-palung": 14,
                "close-kasa-lake": 6, "close-wolong-town": 6,  # Scene edge and cloud, respectively.
                "close-zagunao": 7,  # Avoid cloud on the 30 October eastern edge.
                "close-riwoche": 12}  # Stay inside the valid footprint of 47RKQ.
GLO_RIMS = {"close-context-eling", "close-context-zhaling", "close-context-sanjiang-maduo"}
# GLO-90 GeoTIFFs originally retrieved by build_sanjiangyuan_context.py from
# TILE90/<name>/<name>.tif. The six cached tiles completely cover these rims.
GLO_DIGESTS = {
    (96, 34): "bbb4852c056fa0d7ac5c5e89da7fb97334b982fc074764e8433ee7ef6c95629d",
    (97, 34): "0220498b7674613a61689db01d2bc8ca498c2b7b55037eb7352dc9abae2bc75d",
    (98, 34): "cf1723788edd23c30f9a278328ede80fe47ff828b1f455aed0fe5b8aaf606b81",
    (96, 35): "8655c9c6238fbc4490e260be31088e8fa9dd3ff92d17ce2a1499455e94def671",
    (97, 35): "b03449221fe165a1f087e72d7672b2a4b67f5a0204b7f668e25eb0d5e42f62dd",
    (98, 35): "bd73f833f989dc0e57ee24a7cc371f4aa25e3aa22d09a6135ae3b77f95e18a8c",
}


def glo_mosaic(cache=CACHE):
    lon_keys, lat_keys = zip(*GLO_DIGESTS)
    west, north = min(lon_keys), max(lat_keys) + 1
    east, south = max(lon_keys) + 1, min(lat_keys)
    heights = np.full(((north - south) * GRID, (east - west) * GRID), np.nan, dtype=np.float32)
    for (lon, lat), digest in GLO_DIGESTS.items():
        name = f"Copernicus_DSM_COG_30_N{lat:02d}_00_E{lon:03d}_00_DEM"
        blob = (cache / "sanjiang-context" / (name + ".tif")).read_bytes()
        if hashlib.sha256(blob).hexdigest() != digest:
            raise ValueError(f"Cache differs from reviewed {TILE90}/{name}/{name}.tif")
        # Same point grid as build_sanjiangyuan_context.elevation. Its get()
        # can fetch missing data; this reader opens only the verified bytes.
        with rasterio.MemoryFile(blob) as mem, mem.open() as src:
            if (src.crs != rasterio.crs.CRS.from_epsg(4326) or src.shape != (GRID, GRID)
                    or not np.allclose(src.xy(0, 0), (lon, lat + 1), rtol=0, atol=1e-9)
                    or not np.allclose(src.res, (1 / GRID, 1 / GRID), rtol=0, atol=1e-12)):
                raise ValueError(f"Unexpected GLO-90 grid in {name}")
            row, col = (north - lat - 1) * GRID, (lon - west) * GRID
            heights[row:row + GRID, col:col + GRID] = src.read(1, masked=True).filled(np.nan)
    # Reserve one complete neighbour inside the outermost native nodes.
    coverage = west + 1 / GRID, south + 2 / GRID, east - 2 / GRID, north - 1 / GRID
    return heights, (west, north), coverage


def verified_mosaic(cache=CACHE):
    review = json.loads((TERRAIN / "atlas-shade.json").read_text())
    coordinates = [tuple(map(int, name[:-4].split("/"))) for name in review["tiles"]]
    columns, rows = zip(*coordinates)
    x0, y0 = min(columns), min(rows)
    tiles_w, tiles_h = max(columns) - x0 + 1, max(rows) - y0 + 1
    if len(coordinates) != tiles_w * tiles_h:
        raise ValueError("Reviewed source tiles no longer form a full rectangle")
    mosaic = np.empty((tiles_h * 256, tiles_w * 256), dtype=np.float32)
    for (x, y), (name, digest) in zip(coordinates, review["tiles"].items()):
        blob = (cache / "relief-sources/cache" / str(Z) / name).read_bytes()
        if hashlib.sha256(blob).hexdigest() != digest:
            raise ValueError(f"Source digest mismatch for {name}")
        with Image.open(BytesIO(blob)) as image:
            if image.mode != "RGB" or image.size != (256, 256):
                raise ValueError(f"Invalid Terrarium image {name}")
            rgb = np.asarray(image, dtype=np.float32)
        heights = rgb[:, :, 0] * 256 + rgb[:, :, 1] + rgb[:, :, 2] / 256 - 32768
        row, col = (y - y0) * 256, (x - x0) * 256
        mosaic[row:row + 256, col:col + 256] = heights

    # Reapply the reviewed replacements from build_atlas_shade.py. The hashes
    # and original cell values tie each median to the same unmodified mosaic.
    negatives = np.argwhere(mosaic < 0)
    if negatives.tolist() != [cell[:2] for cell in review["negativeCells"]]:
        raise ValueError("Negative cell locations differ from the reviewed mosaic")
    for row, col, before, after in review["negativeCells"]:
        if mosaic[row, col] != before:
            raise ValueError(f"Unexpected source elevation at {row}, {col}")
        mosaic[row, col] = after
    return mosaic, (x0 * 256, y0 * 256), len(coordinates)


def source_bounds(mosaic, origin):
    # Stop one source pixel in from the first/last pixel centres. The four
    # interpolation neighbours will always be actual verified samples.
    def lon(x):
        return (x + 0.5) * 360 / N - 180

    def lat(y):
        return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 0.5) / N))))

    x, y = origin
    h, w = mosaic.shape
    return lon(x + 1), lat(y + h - 2), lon(x + w - 2), lat(y + 1)


def rim_extent(bounds, coverage, max_pad=28):
    west, south, east, north = bounds
    lat_km = 111.32
    lon_km = lat_km * math.cos(math.radians((south + north) / 2))
    short_side = min((east - west) * lon_km, (north - south) * lat_km)
    pad = min(max_pad, max(12, short_side * 0.7))
    left = max(west - pad / lon_km, coverage[0])
    bottom = max(south - pad / lat_km, coverage[1])
    right = min(east + pad / lon_km, coverage[2])
    top = min(north + pad / lat_km, coverage[3])
    margin = min((west - left) * lon_km, (south - bottom) * lat_km,
                 (right - east) * lon_km, (top - north) * lat_km)
    if margin < 5:
        return None
    w = round((right - left) * lon_km / SPACING_KM) + 1
    h = round((top - bottom) * lat_km / SPACING_KM) + 1
    return [left, bottom, right, top], w, h, margin < pad - 1e-6


def sample(mosaic, x, y):
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    if ix.min() < 0 or iy.min() < 0 or ix.max() + 1 >= mosaic.shape[1] or iy.max() + 1 >= mosaic.shape[0]:
        raise ValueError("Interpolation would leave the verified source")
    wx, wy = x - ix, (y - iy)[:, None]
    iy = iy[:, None]
    upper = mosaic[iy, ix] * (1 - wx) + mosaic[iy, ix + 1] * wx
    lower = mosaic[iy + 1, ix] * (1 - wx) + mosaic[iy + 1, ix + 1] * wx
    values = upper * (1 - wy) + lower * wy
    if not np.isfinite(values).all():
        raise ValueError("Missing elevations inside the interpolation footprint")
    return values


def quantize(values):
    base = math.floor(float(values.min()))
    unit = max(1, math.ceil((float(values.max()) - base) / 255))
    levels = np.rint((values - base) / unit)
    error = float(np.max(np.abs(base + unit * levels - values)))
    if levels.min() < 0 or levels.max() > 255 or error >= 16:
        raise ValueError(f"Cannot quantize terrain in one byte ({error:.3f} m error)")
    return base, unit, b64encode(levels.astype("uint8").tobytes()).decode("ascii"), error


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--cache-root", type=Path, default=CACHE,
                        help="Root containing relief-sources and sanjiang-context (default: dist)")
    args = parser.parse_args()
    mosaic, origin, tile_count = verified_mosaic(args.cache_root)
    coverage = source_bounds(mosaic, origin)
    glo, (glo_west, glo_north), glo_coverage = glo_mosaic(args.cache_root)
    locals_by_id = {}
    for filename in GRIDS:
        # Surveyed corridors and station-to-subject sheets blend directly
        # into their host. A generic rectangle would introduce a second seam.
        if filename == "road-imagery.js":
            continue
        for name, grid in literal("data/terrain/" + filename).items():
            if name.startswith("close-"):
                locals_by_id[name] = (grid["bounds"], grid["step"])

    entries, coarse, outside, clipped = [], [], [], []
    worst_error = 0
    for name in sorted(locals_by_id, key=lambda key: (key in GLO_RIMS, key)):
        bounds, step = locals_by_id[name]
        if step >= 350:
            coarse.append(name)
            continue
        extent = rim_extent(bounds, glo_coverage if name in GLO_RIMS else coverage, RIM_LIMIT_KM.get(name, 28))
        if extent is None:
            outside.append(name)
            continue
        footprint, w, h, was_clipped = extent
        if was_clipped:
            clipped.append(name)
        west, south, east, north = footprint
        lon = np.linspace(west, east, w)
        lat = np.linspace(north, south, h)
        if name in GLO_RIMS:
            values = sample(glo, (lon - glo_west) * GRID, (glo_north - lat) * GRID)
        else:
            x, y = mercator(lon, lat)
            values = sample(mosaic, x - origin[0], y - origin[1])
        base, unit, payload, error = quantize(values)
        worst_error = max(worst_error, error)
        grid = dict(bounds=footprint, w=w, h=h, base=base, unit=unit, grid=payload)
        if name in GLO_RIMS:
            grid["source"] = "copernicus-glo90"
        entries.append("  " + json.dumps(name) + ":" + json.dumps(grid, separators=(",", ":")))
    result = "const satelliteRims={\n" + ",\n".join(entries) + "\n};\n"
    if args.check:
        if OUTPUT.read_bytes() != result.encode("ascii"):
            raise SystemExit("The checked-in satellite surrounds differ from the verified source")
    else:
        OUTPUT.write_bytes(result.encode("ascii"))
    print(f"{tile_count} verified Mapzen and {len(GLO_DIGESTS)} GLO-90 tiles, "
          f"{len(entries)}/{len(locals_by_id)} surrounds, "
          f"{len(result):,} bytes, maximum quantization error {worst_error:.3f} m")
    for label, names in [("Coarse parent", coarse), ("Outside coverage", outside), ("Clipped", clipped)]:
        print(f"{label}: {', '.join(names) or 'none'}")


if __name__ == "__main__":
    main()
