"""Build the Genyen south group from Copernicus GLO-30 and one Sentinel-2 scene."""
import argparse
from base64 import b64decode, b64encode
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from build_detail_tiles import SENTINEL_SCENES, area_bounds, crop_elevation, crop_imagery, write_literal
from build_landmark_elevations import waypoint_positions
from check import read_literal

GROUP = "genie-south"
AREA = "close-" + GROUP


def downsample(grid):
    """Keep both edges at the same geographic extents, at about a 60 m spacing."""
    w, h = grid["w"], grid["h"]
    values = np.frombuffer(b64decode(grid["height"]), dtype="<i2").reshape(h, w)
    xs = np.rint(np.linspace(0, w - 1, w // 2 + 1)).astype(int)
    ys = np.rint(np.linspace(0, h - 1, h // 2 + 1)).astype(int)
    result = values[np.ix_(ys, xs)].astype("<i2")
    return grid | {"w": len(xs), "h": len(ys), "step": 60,
                   "height": b64encode(result.tobytes()).decode()}


def build(cache, scene):
    group = read_literal("content/travel-groups.js")[GROUP]
    anchors = waypoint_positions()
    points = [anchors[m["place"]] if m.get("place") else m["point"] for m in group["members"]]
    west, east = min(p[0] for p in points), max(p[0] for p in points)
    south, north = min(p[1] for p in points), max(p[1] for p in points)
    center = [(west + east) / 2, (south + north) / 2]
    bounds = [west - .031, south - .026, east + .031, north + .026]
    requests = [(AREA, group["title"], center, bounds, 20)]
    for member in group["members"]:
        if member.get("place") or not member.get("detailCore"):
            continue
        point = member["point"]
        requests.append(("core-" + member["id"], member["label"], point,
                         area_bounds(point, (3.2, 3.2)), 10))
    SENTINEL_SCENES.update({key: scene for key, *_ in requests})
    # Prime the shared downloads before parallel window reads.
    overview = downsample(crop_elevation(bounds, center, cache))
    overview["label"] = group["title"]
    overview_image = crop_imagery(overview["bounds"], center[1], AREA, cache,
                                  verified_footprint=True, resolution_m=20)

    def detail(item):
        key, label, point, extent, resolution = item
        elevation = crop_elevation(extent, point, cache)
        elevation.update(label=label, parent=AREA)
        satellite = crop_imagery(elevation["bounds"], point[1], key, cache,
                                 verified_footprint=True, resolution_m=resolution)
        return key, elevation, satellite

    with ThreadPoolExecutor(max_workers=3) as pool:
        results = [(AREA, overview, overview_image), *pool.map(detail, requests[1:])]
    write_literal("data/terrain/genie-south.js", "genieSouthElevation", {k: t for k, t, _ in results})
    write_literal("data/imagery/genie-south.js", "genieSouthSatellite", {k: s for k, _, s in results})
    for key, terrain, photo in results:
        print(f"{key}: {terrain['w']}×{terrain['h']} DEM, {photo['w']}×{photo['h']} RGB, {photo['acquired']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--scene", required=True, help="A Sentinel-2 scene already checked for AOI coverage and cloud")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    build(args.cache, args.scene)
