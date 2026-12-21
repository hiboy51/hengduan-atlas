"""Rebuild the 15 valley cores and eight overviews from Sentinel-2 and GLO-30.

Scene IDs come from data/imagery/scene-review.json. Inspect the WebPs and
compare <cache>/review.json with that ledger before accepting any changes.
Use --output dist/valley-check for a separate copy of the two JS files.
Rebuild the surrounding relief and imagery if overview extents change.
"""

import argparse
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path

from build import PROJECT
from build_detail_tiles import write_literal
from build_genie_south_tiles import downsample
from build_lancang_tiles import overview_bounds
from build_landmark_elevations import literal
from sentinel_scene import build


# Reviewed crop anchors (WGS84) and terrain labels. Clip cores to the
# named overview when present. Otherwise build a new 12 km overview.
WINDOWS = {
    "yubeng-ice-lake": ("雨崩冰湖", [98.745664, 28.409031], "close-meili"),
    "yubeng-waterfall": ("雨崩神瀑", [98.7548698, 28.3675839], "close-meili"),
    "manigango": ("马尼干戈镇", [99.2024531, 31.9276737], None),
    "chola-old-pass": ("雀儿山垭口", [98.924259, 31.9401142], None),
    "lige-peninsula": ("泸沽湖 · 里格半岛", [100.7503752, 27.7300373], "close-lugu"),
    "gemu-peak": ("格姆女神山", [100.7465037, 27.7547484], "close-lugu"),
    "lugu-walking-bridge": ("泸沽湖 · 走婚桥", [100.8757831, 27.7129179], None),
    "meilong-mouth": ("丹巴 · 梅龙沟口", [102.0234117, 30.9827505], None),
    "xingyicuo": ("稻城海子山 · 兴伊措", [100.086, 29.402], None),
    "mingyong-village": ("明永村", [98.788, 28.47163], "close-meili"),
    "zhangde-grassland": ("措普沟 · 章德草原", [99.5750296, 30.466244], "close-cuopu"),
    "yanyuan-basin": ("盐源盆地", [101.36, 27.435], None),
    "sangdui-wetland": ("稻城 · 桑堆红草地", [100.2356, 29.10499], None),
    "maoya-grassland": ("理塘 · 毛垭大草原", [99.92428, 30.17852], None),
    "sinong-glacier": ("斯农冰川", [98.715, 28.4833], "close-meili"),
}


def prepare(cache, output):
    scenes = json.loads((PROJECT / "data/imagery/scene-review.json").read_text(encoding="utf-8"))
    shared = {key: grid["bounds"] for filename in ("elevation.js", "expanded-elevation.js")
              for key, grid in literal("data/terrain/" + filename).items() if key.startswith("close-")}
    terrain, imagery, review = {}, {}, {}
    for key, (label, point, existing) in WINDOWS.items():
        parent = existing or "close-" + key
        # Only the Xingyicuo overview is offset east. Keep the 8 km core
        # and both cloud checks centred on the landmark.
        center = [100.096, 29.402] if key == "xingyicuo" else point
        bounds = shared[existing] if existing else overview_bounds(center)
        core = "core-" + key
        for layer in ([core] if existing else [core, parent]):
            overview = layer == parent
            grid, photo, stats = build(
                layer, point, scenes[layer]["scene"], cache=cache, label=label,
                size=8 if key == "xingyicuo" else 6,
                bounds=bounds if overview else None,
                parent=None if overview else parent,
                parent_bounds=None if overview else bounds,
                res=20 if overview else 10, max_cloud=.4,
            )
            terrain[layer] = downsample(grid) if overview else grid
            imagery[layer] = photo
            webp = b64decode(photo["image"].split(",", 1)[1], validate=True)
            review[layer] = dict(stats, sha256=sha256(webp).hexdigest())
            (cache / (layer + ".webp")).write_bytes(webp)
            print(f"{layer} {photo['acquired']} RGB {photo['w']}x{photo['h']} "
                  f"DEM {terrain[layer]['w']}x{terrain[layer]['h']}", flush=True)

    for directory in ("terrain", "imagery"):
        (output / directory).mkdir(parents=True, exist_ok=True)
    write_literal(output / "terrain/valleys.js", "valleysElevation", terrain)
    write_literal(output / "imagery/valleys.js", "valleysSatellite", imagery)
    (cache / "review.json").write_text(json.dumps(review, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=PROJECT / "dist/geo/spatial")
    parser.add_argument("--output", type=Path, default=PROJECT / "data")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    prepare(args.cache, args.output.resolve())
