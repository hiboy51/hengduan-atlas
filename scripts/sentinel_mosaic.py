"""Assemble real overlapping, same-pass Sentinel-2 COGs for a medium atlas extent.

Give scene IDs in priority order. The scene at each pixel is chosen from SCL
coverage before reading RGB, with no patching, cloud substitution or averaging
across dates. Requires the same optional dependencies as sentinel_scene.py.

Example
    python scripts/sentinel_mosaic.py close-bing S2A_47RMM_20261025_0_L2A S2A_47RML_20261025_0_L2A --output dist/bing.json
"""
import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from build_landmark_elevations import literal, waypoint_positions
from sentinel_scene import CACHE, COLORS, SENTINEL_ITEMS, _save, _window, meta


def assemble(bounds, point, step, scenes, *, cache=CACHE, interior=False):
    """Return a photo, scene review and target point. Keep the original degree bounds."""
    if not 1 <= len(scenes) <= 256 or len(set(scenes)) != len(scenes) or step < 20:
        raise ValueError("Expected at least one scene and no duplicates and grid spacing >= 20 m")
    items = [meta(scene, cache) for scene in scenes]
    props = [item["properties"] for item in items]
    dates = {p["datetime"][:10] for p in props}
    passes = {p["s2:datatake_id"] for p in props}
    applied = {p["earthsearch:boa_offset_applied"] for p in props}
    if (len(dates) != 1 or len(passes) != 1 or not all(passes) or len(applied) != 1
            or not all(isinstance(p["earthsearch:boa_offset_applied"], bool) for p in props)):
        raise ValueError("Scenes do not share a date, datatake and BOA correction")
    west, south, east, north = bounds
    if not (west < point[0] < east and south < point[1] < north):
        raise ValueError("Target outside the mosaic")
    # Use the first valid classification on the exact same WGS84 grid.
    owner = None
    if interior:
        # At a granule edge a valid nearest-neighbour SCL sample can lie
        # just outside the bilinear RGB footprint. In the overlap prefer
        # an interior sample of the same pass, for SCL and all bands alike.
        # Use coverage only. Cloud and shadow classes have no effect here.
        if len(scenes) != 2:
            raise ValueError("Interior seam selection needs a pair of granules")
        masks = []
        for scene in scenes:
            valid = _window(scene, bounds, "scl", 20, None, cache) > 1
            masks.append(np.asarray(Image.fromarray(valid.astype("uint8")).filter(ImageFilter.MinFilter(9))))
        prefer_second = (masks[0] == 0) & (masks[1] != 0)
    for i, scene in enumerate(scenes):
        layer = _window(scene, bounds, "scl", 20, None, cache)
        if owner is None:
            owner = np.zeros(layer.shape, dtype="uint8")
            scl = np.zeros_like(layer)
        use = (layer > 1) & (scl == 0)
        if interior and i == 0:
            use &= ~prefer_second
        if not use.any():
            raise ValueError(f"Unnecessary scene {scene}")
        owner[use] = i
        scl[use] = layer[use]
    if (scl < 2).any():
        raise ValueError("Incomplete or defective SCL coverage")

    h, w = scl.shape
    x, y = int((point[0]-west)/(east-west)*w), int((north-point[1])/(north-south)*h)

    def center(a, b):
        return scl[max(0, b-25):b+26, max(0, a-25):a+26]

    def pct(a, *codes):
        return round(float(np.isin(a, codes).mean()*100), 5)

    site = center(x, y)
    stats = dict(scene=scenes[0], scenes=scenes, datatake=props[0]["s2:datatake_id"],
                 target=int(scl[y, x]), nodata=0, defect=0, clouds=pct(scl, 8, 9, 10),
                 cloud_shadow=pct(scl, 3), terrain_shadow=pct(scl, 2), snow=pct(scl, 11),
                 unclassified=pct(scl, 7), center_clouds=pct(site, 3, 8, 9, 10),
                 center_shadow=pct(site, 2), center_snow=pct(site, 11),
                 boa_offset_applied=props[0]["earthsearch:boa_offset_applied"])
    if interior:
        stats["interiorSeam"] = True
    if (stats["center_clouds"] or pct(center(w//2, h//2), 3, 8, 9, 10) or
            stats["clouds"] + stats["cloud_shadow"] > .4):
        raise ValueError(f"Cloud or cloud shadow over target or too much in crop: {stats}")

    def channel(name):
        for i, scene in enumerate(scenes):
            raw = _window(scene, bounds, name, step, None, cache)
            if i == 0:
                selected = owner
                if raw.shape != owner.shape:
                    selected = np.asarray(Image.fromarray(owner).resize(raw.shape[::-1], Image.Resampling.NEAREST))
                values = np.zeros_like(raw, dtype="float64")
                missing = np.zeros_like(raw, dtype=bool)
            band = items[i]["assets"][name]["raster:bands"][0]
            take = selected == i
            values[take] = raw[take] * band["scale"] + (0 if stats["boa_offset_applied"] else band.get("offset", 0))
            missing[take] = raw[take] == 0
        scaled = np.interp(values, [0, .02, .05, .12, .3, .6, 1, 1.5],
                           [0, .10, .22, .40, .63, .83, .96, 1])
        return np.rint(255*scaled).astype("uint8"), missing

    with ThreadPoolExecutor(3) as pool:
        channels, missing = zip(*pool.map(channel, COLORS))
    if np.logical_and.reduce(missing).any():
        raise ValueError("All three RGB channels absent at one or more pixels")
    stats["affected_rgb_pixels"] = int(np.logical_or.reduce(missing).sum())
    rgb = Image.fromarray(np.stack(channels, axis=-1))
    blob = BytesIO()
    rgb.save(blob, "WEBP", quality=92, method=4)
    sources = [f"{SENTINEL_ITEMS}/{s}" for s in scenes]
    return dict(point=point, scl=stats, photo=dict(bounds=bounds, w=rgb.width, h=rgb.height, step=step,
                source=sources[0], sources=sources, acquired=props[0]["datetime"][:10], footprint="scl",
                rendering="reflectance", image="data:image/webp;base64," + b64encode(blob.getvalue()).decode()))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("layer", help="Medium tile ID, including close-")
    cli.add_argument("scenes", nargs="+")
    cli.add_argument("--point", nargs=2, type=float)
    cli.add_argument("--cache", type=Path, default=CACHE)
    cli.add_argument("--output", type=Path, required=True)
    args = cli.parse_args()
    layers = literal("data/imagery/satellite.js") | literal("data/imagery/expanded-satellite.js")
    if args.layer not in layers or not args.layer.startswith("close-"):
        cli.error("Unknown medium tile")
    layer = layers[args.layer]
    markers = {"close-lijiang": "old-lijiang", "close-xindu": "xinduqiao"}
    point = args.point or waypoint_positions().get(markers.get(args.layer, args.layer.removeprefix("close-")))
    if not point:
        cli.error("This tile has no default landmark. Specify --point LON LAT.")
    rec = assemble(layer["bounds"], point, layer["step"], args.scenes, cache=args.cache)
    if any(rec["photo"][key] != layer[key] for key in ("w", "h", "step", "bounds")):
        raise ValueError("Reprojected grid differs from the atlas")
    _save(args.output, json.dumps(rec, separators=(",", ":")).encode())
    print(json.dumps(rec["scl"]))


if __name__ == "__main__":
    main()
