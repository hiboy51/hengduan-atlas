"""Rebuild the Lancang valley pairs with the project's Sentinel-2/GLO-30 pipeline.

Run after updating the directory. Inspect the output images and merge the entries
from <cache>/scene-review.json into data/imagery/scene-review.json. Rebuild the
outer relief and imagery with build_satellite_rims.py and build_rim_imagery.py
when the 12 km coverage changes. The normal site build uses the checked-in files.
"""

import argparse
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path

from build import PROJECT
from build_detail_tiles import area_bounds, write_literal
from build_genie_south_tiles import downsample
from build_landmark_elevations import literal
from sentinel_scene import build

SCENES = {
    "zhuka-village": "S2C_47RMN_20260218_0_L2A",
    "qamdo-town": "S2C_47RLQ_20261026_0_L2A",
}


def overview_bounds(point):
    # An even interval count lets downsample retain every second GLO-30
    # node at uniform two-arcsecond spacing, including both outer edges.
    west, south, east, north = (round(value * 3600) for value in area_bounds(point, (12, 12)))
    east += (east - west) % 2
    north += (north - south) % 2
    return [value / 3600 for value in (west, south, east, north)]


def prepare(places, cache):
    terrain, images, review = {}, {}, {}
    for key, scene in SCENES.items():
        point, label = places[key]["point"], places[key]["name"]
        area = "close-" + key
        for layer in (area, "core-" + key):
            overview = layer == area
            grid, photo, stats = build(
                layer, point, scene, cache=cache, label=label,
                bounds=overview_bounds(point) if overview else None,
                parent=None if overview else area,
                parent_bounds=None if overview else terrain[area]["bounds"],
                res=20 if overview else 10,
            )
            terrain[layer] = downsample(grid) if overview else grid
            images[layer] = photo
            webp = b64decode(photo["image"].split(",", 1)[1], validate=True)
            review[layer] = dict(stats, sha256=sha256(webp).hexdigest())
            (cache / (layer + ".webp")).write_bytes(webp)
            print(f"{layer} {photo['acquired']} RGB {photo['w']}x{photo['h']} "
                  f"DEM {terrain[layer]['w']}x{terrain[layer]['h']}", flush=True)
    write_literal("data/terrain/lancang-rc.js", "lancangRcElevation", terrain)
    write_literal("data/imagery/lancang-rc.js", "lancangRcSatellite", images)
    (cache / "scene-review.json").write_text(json.dumps(review, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=PROJECT / "dist" / "rc-geo")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    prepare(literal("content/extra-landmarks.js"), args.cache)
