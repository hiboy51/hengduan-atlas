"""Rebuild geographic Mapzen/NOAA context grids and verify the reviewed inputs.

Run at the project root with Python 3.10+, NumPy, Pillow and curl.
The normal atlas build does not fetch tiles. All output stays in dist/nation-work.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from io import BytesIO
import json
import math
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw

WORK = Path("dist/nation-work")
REVIEW = Path("data/terrain/nation-dem.json")
ZOOM = 5
BASE = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}"
BOUNDS = [60, 0, 148, 60]
SOURCE = "etopo1/ETOPO1_Bed_g.tif"
SIZES = [("", 1761, 1201), ("preview-", 793, 541)]


def checksum(blob):
    return hashlib.sha256(blob).hexdigest()


def tile(task):
    x, y = task
    key = f"{x}/{y}.png"
    path = WORK / "cache" / str(ZOOM) / key
    path.parent.mkdir(exist_ok=True, parents=True)
    source = path.with_suffix(".source")
    if path.exists() and source.exists():
        blob = path.read_bytes()
        credit = source.read_text().strip()
    else:
        headers = path.with_suffix(".headers")
        blob = subprocess.run([
            "curl", "--silent", "--show-error", "--fail", "--max-time", "30",
            "--retry", "3", "--dump-header", str(headers),
            "--user-agent", "HengduanAtlas/1.0 (DEM for geographic atlas)", f"{BASE}/{key}",
        ], check=True, stdout=subprocess.PIPE).stdout
        credit = next(line.split(":", 1)[1].strip() for line in headers.read_text().splitlines()
                      if line.lower().startswith("x-amz-meta-x-imagery-sources:"))
        path.write_bytes(blob)
        source.write_text(credit + "\n")
    if credit != SOURCE:
        raise ValueError(f"Unexpected source for {key}: {credit!r}. Check attribution before use.")
    with Image.open(BytesIO(blob)) as image:
        if image.size != (256, 256) or image.mode != "RGB":
            raise ValueError(f"Invalid Terrarium tile {key}")
        rgb = np.asarray(image, dtype=np.float32)
    values = rgb[:, :, 0]*256 + rgb[:, :, 1] + rgb[:, :, 2]/256 - 32768
    if values.min() < -12000 or values.max() > 9000:
        raise ValueError(f"Invalid heights in {key}")
    return x, y, values, key, checksum(blob)


def mercator(lon, lat):
    # Index (0,0) is the centre of the NW pixel, not its outer corner.
    size = 256 * (1 << ZOOM)
    return ((lon+180)*size/360-.5,
            (1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)*size/2-.5)


def fetch_area():
    west, south, east, north = BOUNDS
    x, y = mercator(west, north)
    a, b = mercator(east, south)
    x0, y0 = math.floor((x-4)/256), math.floor((y-4)/256)
    x1, y1 = math.floor((a+4)/256), math.floor((b+4)/256)
    keys = [(i, j) for j in range(y0, y1+1) for i in range(x0, x1+1)]
    mosaic = np.empty(((y1-y0+1)*256, (x1-x0+1)*256), dtype=np.float32)
    digest = {}
    print(f"Checking {len(keys)} tiles at {BASE}", flush=True)
    with ThreadPoolExecutor(max_workers=6) as pool:
        for i, (x, y, values, name, sha) in enumerate(pool.map(tile, keys), 1):
            row, col = 256*(y-y0), 256*(x-x0)
            mosaic[row:row+256, col:col+256] = values
            digest[name] = sha
            if i % 9 == 0:
                print(f"Checked {i}/{len(keys)} tiles", flush=True)
    return mosaic, (256*x0, 256*y0), digest


def grid(mosaic, origin, w, h, preview):
    west, south, east, north = BOUNDS
    x, y = mercator(np.linspace(west, east, w), np.linspace(north, south, h))
    x -= origin[0]
    y -= origin[1]
    src = mosaic
    if preview:
        # Binomial low pass on the Mercator grid before the smaller resampling.
        for axis in (0, 1):
            adjacent = np.roll(src, 1, axis=axis) + np.roll(src, -1, axis=axis)
            src = src*.5 + adjacent*.25
    ix = x.astype(int)
    iy = y.astype(int)
    assert 1 < ix.min() and ix.max()+2 < src.shape[1]
    assert 1 < iy.min() and iy.max()+2 < src.shape[0]
    dx, dy = x-ix, (y-iy)[:, None]
    top = src[iy[:, None], ix]*(1-dx) + src[iy[:, None], ix+1]*dx
    bottom = src[iy[:, None]+1, ix]*(1-dx) + src[iy[:, None]+1, ix+1]*dx
    return np.rint(top*(1-dy) + bottom*dy).astype("<i2")


def connected_sea(dem):
    # Flood negative elevations from the equator and the east edge. Do not
    # flood from western inland depressions. Coast is approximate at this scale.
    h, w = dem.shape
    mask = Image.fromarray((dem < 0).astype(np.uint8)).copy()
    for x, y in [(i, h-1) for i in range(w)] + [(w-1, j) for j in range(h)]:
        if mask.getpixel((x, y)) == 1:
            ImageDraw.floodfill(mask, (x, y), 2)
    return (np.asarray(mask) == 2).astype(np.uint8)


def checks(dem, ocean):
    h, w = dem.shape
    west, south, east, north = BOUNDS
    def at(lon, lat):
        j = round((north-lat)/(north-south)*(h-1))
        i = round((lon-west)/(east-west)*(w-1))
        return int(dem[j, i]), int(ocean[j, i])
    assert at(90, 32)[0] > 4000 and at(104.1, 30.6)[0] < 1000
    assert at(89.25, 42.67)[0] < 0 and not at(89.25, 42.67)[1]
    assert not at(109.7, 19.1)[1] and not at(121.0, 23.7)[1]
    assert at(118, 15)[1] and at(124.5, 35)[1] and at(120, 39)[1]
    assert not np.any((ocean > 0) & (dem >= 0))
    print("Probes", {f"{x},{y}":at(x, y) for x, y in [
        (90, 32), (104.1, 30.6), (89.25, 42.67), (109.7, 19.1),
        (121.0, 23.7), (118, 15), (124.5, 35), (120, 39)]}, flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--review", type=Path, default=REVIEW, help="Reviewed manifest to verify against")
    cli.add_argument("--propose", action="store_true", help="Generate a new manifest only in dist for review")
    args = cli.parse_args()
    original = None if args.propose else json.loads(args.review.read_text())
    mosaic, origin, digest = fetch_area()
    if original and original["tiles"] != digest:
        raise ValueError("The Mapzen tiles have changed. Review their checksums before use.")
    record = {
        "bounds": BOUNDS, "order": "row-major west to east, north to south, endpoints inclusive",
        "source": SOURCE, "url": BASE + "/", "zoom": ZOOM,
        "registry": "https://registry.opendata.aws/terrain-tiles/",
        "credit": "Mapzen Terrain Tiles · ETOPO1, NOAA National Centers for Environmental Information",
        "attribution": "https://github.com/tilezen/joerd/blob/master/docs/attribution.md#etopo1",
        "tiles": digest, "grids": {}
    }
    for prefix, w, h in SIZES:
        heights = grid(mosaic, origin, w, h, bool(prefix))
        sea = connected_sea(heights)
        checks(heights, sea)
        for name, a, kind in [("heights", heights, "int16le metres"),
                              ("ocean", sea, "uint8 ocean=1 other=0")]:
            path = WORK / f"{prefix}{name}.bin"
            data = a.tobytes()
            result = dict(w=w, h=h, encoding=kind, minimum=int(a.min()),
                          maximum=int(a.max()), bytes=len(data), sha256=checksum(data))
            if original and result != original["grids"][path.name]:
                raise ValueError(f"Rebuilt {path.name} differs from reviewed grid")
            path.write_bytes(data)
            record["grids"][path.name] = result
            print(path, result, flush=True)
    if original and record != original:
        raise ValueError("The source description has changed. Check the reviewed manifest.")
    (WORK / "nation-dem.json").write_text(json.dumps(record, ensure_ascii=False, indent=2)+"\n")


if __name__ == "__main__":
    main()
