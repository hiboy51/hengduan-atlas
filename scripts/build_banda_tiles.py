"""Regenerate the Banda road and Liuku Sentinel-2/GLO-30 layers.

Run after updating content/extra-landmarks.js. Inspect the WebPs, merge the
entries in <cache>/review.json into data/imagery/scene-review.json and rebuild
the two outer surrounds with build_satellite_rims.py and build_rim_imagery.py
if the overview bounds changed. No network access is used by the site build.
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


# The old road spans almost 10 km north to south. A single acquisition and
# overview preserve its continuity between all three 6 km detail windows.
AREAS = {
    "close-banda-town": ("S2C_47RLP_20260926_0_L2A", [97.297, 30.166], (12, 18),
                         "邦达镇至怒江七十二拐", ("banda-town", "yela-pass", "nujiang-bends")),
    "close-liuku": ("S2B_47RMJ_20230904_0_L2A", None, (12, 12), None, ("liuku",)),
}


def overview_bounds(point, size):
    # Snap to the GLO-30 node grid, retaining both edges at 2 arcseconds.
    west, south, east, north = (round(v * 3600) for v in area_bounds(point, size))
    east += (east - west) % 2
    north += (north - south) % 2
    return [v / 3600 for v in (west, south, east, north)]


def prepare(places, cache):
    terrain, imagery, review = {}, {}, {}
    for parent, (scene, center, size, label, members) in AREAS.items():
        first = places[members[0]]
        center = center or first["point"]
        windows = [(parent, center, label or first["name"])]
        windows.extend(("core-" + key, places[key]["point"], places[key]["name"]) for key in members)
        for layer, point, name in windows:
            overview = layer == parent
            grid, photo, stats = build(
                layer, point, scene, cache=cache, label=name,
                bounds=overview_bounds(point, size) if overview else None,
                parent=None if overview else parent,
                parent_bounds=None if overview else terrain[parent]["bounds"],
                res=20 if overview else 10,
            )
            terrain[layer] = downsample(grid) if overview else grid
            imagery[layer] = photo
            webp = b64decode(photo["image"].split(",", 1)[1], validate=True)
            review[layer] = dict(stats, sha256=sha256(webp).hexdigest())
            (cache / (layer + ".webp")).write_bytes(webp)
            print(f"{layer} {photo['acquired']} RGB {photo['w']}x{photo['h']} "
                  f"DEM {terrain[layer]['w']}x{terrain[layer]['h']}", flush=True)

    write_literal("data/terrain/banda.js", "bandaElevation", terrain)
    write_literal("data/imagery/banda.js", "bandaSatellite", imagery)
    (cache / "review.json").write_text(json.dumps(review, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=PROJECT / "dist" / "geo" / "north")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    prepare(literal("content/extra-landmarks.js"), args.cache)
