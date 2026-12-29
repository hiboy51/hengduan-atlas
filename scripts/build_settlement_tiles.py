"""Reproduce the river-valley and Lixiao road imagery from the reviewed products.

Run with NumPy, Pillow, Rasterio and --output dist/settlement-check to compare
against the repository. Products and acquisition IDs live in scene-review.json.
The regular atlas build uses only the checked-in layers. When changing bounds,
rebuild the DEM and optical surrounds too (build_satellite_rims, build_rim_imagery).
"""

import argparse
from base64 import b64decode, b64encode
from hashlib import sha256
import json
from pathlib import Path

import numpy as np

from build import PROJECT
from build_detail_tiles import area_bounds, write_literal
from build_landmark_elevations import GRIDS, literal
from extend_detail_tiles import inside_parent
from sentinel_mosaic import assemble
from sentinel_scene import dem, photo_for_grid


# WGS84 centre, width and height (km), RGB pixel spacing (m), GLO-30 stride.
# The centres of the town views follow the named atlas points.
OVERVIEWS = {
    "close-songping": ("白腊海至水磨沟", [103.631, 32.114], (11, 13), 20, 2),
    "close-eluozhen": ("加林村至俄洛镇", [97.061, 31.189], (14, 12), 20, 2),
    "close-riwoche": ("类乌齐镇至扎西贡村", [96.588, 31.248], (26, 37), 30, 3),
    "close-jiaduo": ("甲桑卡乡至吉多乡", [96.316, 31.758], (14, 23), 20, 2),
    "close-zongla": ("加素顶至宗拉山", [98.645, 29.726], (15, 15), 20, 2),
    "close-zhubalong": ("竹巴龙与朱巴龙", [99.011, 29.773], (12, 12), 20, 2),
    "close-yezhi-valley": ("叶枝至寿国寺", [99.034, 27.671], (12, 16), 20, 2),
    "close-zagunao": ("杂谷脑河谷", [103.375, 31.498], (51, 24), 40, 4),
    "close-dulong-tunnel": ("独龙江隧道两侧", [98.485, 27.823], (14, 16), 20, 2),
    "close-xiaojin": ("小金县城和沃日河谷", [102.428, 31.016], (23, 16), 20, 2),
    "close-baizha": ("白扎盐场和尕尔寺峡谷", [96.535, 31.89], (22, 22), 20, 2),
    "close-gangtuo": ("岗托镇、岗托村和龚垭镇", [98.576, 31.64], (16, 26), 20, 2),
    "close-palung": ("玉普乡与松宗镇", [96.175, 29.665], (24, 25), 30, 3),
    "close-midui": ("米堆沟口到光谢错", [96.494, 29.47], (16, 21), 20, 2),
    "close-dulong": ("独龙江河谷", [98.323, 27.883], (17, 55), 45, 4),
    "close-xizhou": ("喜洲与周城", [100.13, 25.875], (16, 18), 20, 2),
    "close-heqing": ("鹤庆坝", [100.19, 26.612], (14, 14), 20, 2),
    "close-jianchuan": ("剑川古城到沙溪", [99.897, 26.432], (18, 36), 30, 3),
    "close-lixiao": ("理小路", [102.8012752, 31.2208142], (64, 56), 60, 4),
    "close-chenduo": ("称多至拉布", [97.114, 33.32], (18, 23), 20, 2),
    "close-yushu-valley": ("歇武至玉树巴塘", [97.18, 32.995], (46, 45), 40, 4),
    "close-karuo": ("昌都至吉塘", [97.26, 30.94], (29, 56), 45, 4),
    "close-mangkang": ("芒康至如美", [98.475, 29.65], (34, 20), 30, 3),
    "close-yuqu": ("左贡玉曲河谷", [97.715, 29.80], (27, 34), 30, 3),
    "close-gama": ("邦达至怒江大桥", [97.254, 30.145], (21, 23), 20, 2),
    "close-rawok": ("然乌湖与来古村", [96.8008, 29.395], (22, 36), 30, 3),
    "close-jian-tang": ("小中甸至纳帕海", [99.733, 27.725], (30, 52), 40, 4),
    "close-nixi": ("尼西乡与汤堆村", [99.523, 28.023], (16, 18), 20, 2),
    "close-shiyueliang": ("石月亮乡", [98.886, 27.24], (13, 16), 20, 2),
    "close-nu-villages": ("丙中洛至秋那桶", [98.602, 28.05], (17, 22), 20, 2),
}
TOWNS = ("zheduotang", "huangshengguan", "banyou", "jiangda", "rawok-outlet", "bomi", "helong-bridge", "basu", "nangqen", "cizhong", "shuangkuidi", "sangdui-town")
# Reuse the existing valley extents, but take the new point's own crop.
IN_EXISTING = {
    "close-diexi": ("diexi-upper", "lianghekou-songping"),
    "close-baima-pass": ("baima1-se",),
    "close-chola-old-pass": ("chola-east", "chola-west"),
    "close-lugu": ("daluoshui", "luyuan", "dazu", "luowa", "wuzhiluo", "langfang", "lugu-south-view", "shekua", "puluo", "lugu-goddess-bay"),
    "close-meilong-mouth": ("banshanmen",),
    "close-danba": ("moluo", "jikayi"),
    "close-zoige-group": ("ese", "huahu-centre"),
    "close-songpan": ("yousuotun", "songpan-datun", "huanglong-jiuzhai-station"),
    "close-benzilan": ("jinsha-bend", "dongzhulin"),
    "close-salt": ("quzika", "upper-yanjing"),
    "close-lijiang": ("baisha-town", "lashizhen"),
    "close-yulong-group": ("longpan",),
    "close-tiger": ("qiaotou", "bendiwan", "hetaoyuan", "haba-village"),
    "close-meili": ("xidang", "deqin", "ninong", "wunongding-village"),
    "close-baishuitai": ("baidi",),
    "close-fugong": ("pihe", "lazhudi"),
}


def overview_bounds(point, size, stride):
    edges = [round(v * 3600) for v in area_bounds(point, size)]
    for i in (0, 1):
        edges[i+2] += (edges[i] - edges[i+2]) % stride
    return [v / 3600 for v in edges]


def grid_for(bounds, stride, parent, label, cache):
    grid = dem(bounds, cache=cache)
    height, width = grid["h"], grid["w"]
    if (width - 1) % stride or (height - 1) % stride:
        raise ValueError(f"Terrain step misses an edge at {label}")
    if stride > 1:
        pixels = np.frombuffer(b64decode(grid["height"]), dtype="<i2").reshape(height, width)
        sampled = pixels[::stride, ::stride]
        grid.update(w=sampled.shape[1], h=sampled.shape[0], step=30*stride,
                    height=b64encode(sampled.tobytes()).decode())
    grid["label"] = label
    if parent:
        grid["parent"] = parent
    return grid


def windows(places, index):
    areas = OVERVIEWS.copy()
    for key in TOWNS:
        areas["close-" + key] = (places[key]["name"], places[key]["point"], (12, 12), 20, 2)
    bounds = {k: g["bounds"] for file in GRIDS if file != "settlements.js"
              for k, g in literal("data/terrain/" + file).items() if k in IN_EXISTING}
    for key, (label, point, size, step, stride) in areas.items():
        bounds[key] = overview_bounds(point, size, stride)
        yield key, label, point, bounds[key], step, stride, None
    for key, parent in index.items():
        if parent not in areas and key not in IN_EXISTING.get(parent, ()):
            continue
        place = places[key]
        if place.get("sharedCore"):
            continue
        point = place["point"]
        edges = [round(v * 3600) / 3600 for v in inside_parent(point, bounds[parent], 6)]
        yield "core-" + key, place["name"], point, edges, 10, 1, parent


def prepare(cache, output):
    ledger = json.loads((PROJECT / "data/imagery/scene-review.json").read_text())
    index = literal("data/terrain/closeup-index.js")
    terrain, imagery, review = {}, {}, {}
    for key, label, point, bounds, step, stride, parent in windows(literal("content/extra-landmarks.js"), index):
        record = ledger[key]
        if "scenes" in record:
            result = assemble(bounds, point, step, record["scenes"], cache=cache,
                              interior=record.get("interiorSeam", False))
            photo, stats = result["photo"], result["scl"]
        else:
            photo, stats = photo_for_grid(point, record["scene"], bounds, cache=cache, res=step, max_cloud=.4)
        terrain[key] = grid_for(bounds, stride, parent, label, cache)
        if key == "close-lixiao":
            # Chenmazi is only six km inside the optical footprint.
            photo["featherKm"] = 3.9
        imagery[key] = photo
        webp = b64decode(photo["image"].split(",")[1], validate=True)
        review[key] = dict(stats, sha256=sha256(webp).hexdigest())
        (cache / (key + ".webp")).write_bytes(webp)
        print(key, photo["acquired"], photo["step"], terrain[key]["step"], flush=True)
    for folder in ("terrain", "imagery"):
        (output / folder).mkdir(exist_ok=True, parents=True)
    write_literal(output / "terrain/settlements.js", "settlementElevation", terrain)
    write_literal(output / "imagery/settlements.js", "settlementSatellite", imagery)
    (cache / "settlement-review.json").write_text(json.dumps(review, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=PROJECT / "dist/geo/spatial")
    parser.add_argument("--output", type=Path, default=PROJECT / "data")
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    prepare(args.cache, args.output.resolve())
