"""Rebuild the two MODIS composites and their Sanjiangyuan crop.

Only this maintenance tool uses the network, and only with --fetch. Use --check
to compare cached GIBS inputs, WebP images and acquisition records offline.
Requires NumPy, Pillow and the atlas's optional Rasterio tools.
"""
import argparse
from base64 import b64decode, b64encode
from calendar import monthrange
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryFile
from time import sleep
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image

from build import PROJECT
from build_landmark_elevations import literal
from build_sanjiangyuan_group import NAME, satellite
from material_dates import require_recent

ROOT = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi"
LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor"
IMAGERY = PROJECT / "data/imagery"
REVIEW = IMAGERY / "regional-review.json"


def bbox(grid):
    return ",".join(map(str, grid["bounds"]))


def request_url(grid, day):
    return (f"{ROOT}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS={LAYER}&STYLES=&FORMAT=image/jpeg"
            f"&SRS=EPSG:4326&BBOX={bbox(grid)}&WIDTH={grid['w']}&HEIGHT={grid['h']}&TIME={day}")


def get_image(path, url, grid, fetch):
    for attempt in range(3):
        try:
            if path.exists():
                data = path.read_bytes()
            elif fetch:
                with urlopen(Request(url, headers={"User-Agent": "Hengduan educational atlas"}), timeout=75) as r:
                    data = r.read()
            else:
                raise FileNotFoundError(path)
            with Image.open(BytesIO(data)) as img:
                if img.size != (grid["w"], grid["h"]) or img.format != "JPEG" or img.mode != "RGB":
                    raise ValueError(f"Invalid GIBS image for {url}")
                img.load()
            if not path.exists():
                path.write_bytes(data)
            return sha256(data).hexdigest()
        except OSError:
            if attempt == 2 or not fetch or path.exists():
                raise
            sleep(2 ** attempt)


def neighbourhood(mask, op, radius):
    """Apply a separable square binary filter without a large rank-filter array."""
    for axis in (0, 1):
        padding = [(0, 0), (0, 0)]
        padding[axis] = (radius, radius)
        expanded = np.pad(mask, padding, mode="edge").swapaxes(0, axis)
        target = mask.swapaxes(0, axis)
        for i in range(2 * radius + 1):
            op(target, expanded[i:i + len(target)], out=target)
    return mask


def composite(name, grid, days, cache, fetch):
    """Average three low-brightness observations per location, preserving RGB triplets.

    Black swath gaps in the daily JPEGs have a black interior. Mask these and
    their compression fringe before ranking. Low brightness suppresses bright
    clouds but does not rule out haze, cloud shadows or persistent cloud.
    """
    w, h = grid["w"], grid["h"]
    paths = [cache / f"{name}-{d}.jpg" for d in days]
    with ThreadPoolExecutor(3) as pool:
        inputs = list(pool.map(lambda p, d: get_image(p, request_url(grid, d), grid, fetch), paths, days))
    output = np.empty((h, w, 3), dtype="uint8")
    minimum = len(days)
    with TemporaryFile(dir=cache) as fp:
        stack = np.memmap(fp, mode="w+", shape=(len(days), h, w, 4), dtype="uint8")
        for i, path in enumerate(paths):
            with Image.open(path) as image:
                gray = np.asarray(image.convert("L"))
                valid = neighbourhood(gray > 4, np.logical_or, 2)
                valid = neighbourhood(valid, np.logical_and, 8)
                stack[i, :, :, :3] = np.asarray(image)
                stack[i, :, :, 3] = np.where(valid, np.minimum(gray, 254), 255)
        # Chunk by rows so peak memory does not depend on the full mosaic height.
        for row in range(0, h, 64):
            block = stack[:, row:row+64]
            gray = np.moveaxis(block[:, :, :, 3], 0, -1).copy()
            count = (gray < 255).sum(axis=-1)
            minimum = min(minimum, int(count.min()))
            if minimum < 5:
                raise ValueError(f"Insufficient valid MODIS observations in {name} near row {row}")
            order = np.argsort(gray, axis=-1, kind="stable")
            y = np.arange(count.shape[0])[:, None]
            x = np.arange(w)[None, :]
            rank = np.maximum(1, np.rint((count-1)*.145).astype("int8"))
            colors = sum(block[order[y, x, rank+i], y, x, :3].astype("uint16") for i in (-1, 0, 1))
            output[row:row+64] = (colors + 1) // 3
    encoded = BytesIO()
    Image.fromarray(output).save(encoded, "WEBP", quality=86, method=4)
    image = "data:image/webp;base64," + b64encode(encoded.getvalue()).decode()
    source = f"https://worldview.earthdata.nasa.gov/?v={bbox(grid)}&l={LAYER}&t={days[0]}"
    info = {k: grid[k] for k in ("bounds", "w", "h", "step")}
    info.update(source=source, acquired=f"{days[0]}/{days[-1]}", mosaic="modis-terra-truecolor", image=image)
    review = dict(minimumObservations=minimum, request=request_url(grid, "{date}"), inputs=dict(zip(days, inputs)))
    print(name, len(days), "days, at least", minimum, "valid daily observations per pixel")
    return info, review


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--month", default="2025-11")
    cli.add_argument("--cache", type=Path, default=PROJECT / "dist/satellite-audit/modis")
    cli.add_argument("--check", action="store_true")
    cli.add_argument("--fetch", action="store_true")
    args = cli.parse_args()
    first = date.fromisoformat(args.month + "-01")
    days = [first.replace(day=i).isoformat() for i in range(1, monthrange(first.year, first.month)[1] + 1)]
    require_recent(args.month, "regional MODIS mosaic")
    if args.fetch:
        args.cache.mkdir(parents=True, exist_ok=True)

    layers = literal("data/imagery/satellite.js")
    records, prepared = {}, {}
    for name in ("regional", "overview-context"):
        prepared[name], records[name] = composite(name, layers[name], days, args.cache, args.fetch)
    prepared[NAME] = satellite(prepared["regional"])
    records[NAME] = {"parent": "regional"}
    group = literal("data/imagery/sanjiangyuan-group.js")
    files = {}
    for key, photo in prepared.items():
        prior = (group if key == NAME else layers)[key]
        if any(prior[k] != photo[k] for k in ("bounds", "w", "h", "step")):
            raise ValueError(f"Unexpected change of grid {key}")
        records[key].update({k: v for k, v in photo.items() if k != "image"})
        records[key]["sha256"] = sha256(b64decode(photo["image"].split(",")[1])).hexdigest()
        path = IMAGERY / ("sanjiangyuan-group.js" if key == NAME else "satellite.js")
        # Preserve every unrelated byte in the shared imagery files.
        text = files.get(path) or path.read_text()
        start = text.index(f'"{key}":') + len(key) + 3
        old, end = json.JSONDecoder().raw_decode(text, start)
        if old != prior:
            raise ValueError(f"Unexpected source layer {key}")
        files[path] = text[:start] + json.dumps(photo, separators=(",", ":")) + text[end:]
    files[REVIEW] = json.dumps(dict(layer=LAYER, tiles=records), indent=2) + "\n"
    for path, text in files.items():
        if args.check:
            if path.read_text() != text:
                raise ValueError(f"Regional mosaic or source digest differs at {path}")
        else:
            path.write_text(text)


if __name__ == "__main__":
    main()
