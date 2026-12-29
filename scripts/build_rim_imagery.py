"""Rebuild the checked-in satellite surrounds from same-pass Sentinel-2 overviews.

Use --fetch to obtain just the required COG windows, then --check offline.
The checked-in review is also the list of approved source IDs. For a refresh,
--plan accepts a JSON object mapping close-up IDs to ordered lists of reviewed
scene IDs. Start with the scene of the foreground, then its same-pass neighbours.
Areas omitted from the plan retain their measured outer terrain.
"""
import argparse
from base64 import b64encode
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import Affine, from_bounds
from rasterio.warp import reproject, transform_bounds
from rasterio.windows import Window, from_bounds as window_from_bounds

from build import EXTRA_SPATIAL_LAYERS, PROJECT
from build_landmark_elevations import literal
from material_dates import image_period, today_in_china
from sentinel_scene import COLORS, SENTINEL_ITEMS, _path, _save, meta

OUTPUT = PROJECT / "data/imagery/satellite-rims.js"
REVIEW = OUTPUT.with_suffix(".json")
CACHE = PROJECT / "dist/satellite-audit"
LAYERS = ("satellite.js", "expanded-satellite.js", "gongga-group-satellite.js",
          "travel-group-satellite.js", "genie-south.js", *EXTRA_SPATIAL_LAYERS)

# Two STAC records report an unapplied BOA offset even though the COGs are
# already harmonised. Recheck all visible bands against their overlapping
# same-pass neighbours on every rebuild. See docs/material-review/settlements.md.
OFFSET_REFERENCES = {
    "S2A_48RUV_20260505_1_L2A": "S2A_48RUV_20260505_2_L2A",
    "S2A_48SUA_20260505_1_L2A": "S2A_48STA_20260505_1_L2A",
}


def get_metadata(scene, cache, fetch):
    if not fetch and not _path(cache, "scene", scene).is_file():
        raise ValueError(f"Missing metadata for {scene}. Run with --fetch first.")
    item = meta(scene, cache)
    if item["id"] != scene or item["collection"] != "sentinel-2-l2a":
        raise ValueError(f"Unexpected STAC metadata for {scene}")
    return item


def get_window(item, band, bounds, cache, fetch):
    """Read a union of the required windows once per source scene and band."""
    path = cache / f"{item['id']}-{band}.npz"
    if path.exists():
        return path
    if not fetch:
        raise FileNotFoundError(path)
    url = item["assets"][band]["href"]
    if not url.startswith("https://sentinel-cogs.s3.us-west-2.amazonaws.com/"):
        raise ValueError(f"Unexpected host for {item['id']}")
    # Both the 20 m classification and 10 m visible bands have ~80 m overviews.
    level = 1 if band == "scl" else 2
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_TIMEOUT="40", GDAL_HTTP_MAX_RETRY="2", GDAL_HTTP_RETRY_DELAY="1",
                      GDAL_HTTP_MULTIRANGE="SERIAL"):
        with rasterio.open(url, overview_level=level) as src:
            if not (all(79 <= r <= 81 for r in src.res) and src.nodata == 0 and src.crs.is_projected):
                raise ValueError(f"Unexpected overview spacing or no-data for {url}")
            xs, ys, xe, ye = zip(*(transform_bounds("EPSG:4326", src.crs, *b) for b in bounds))
            win = window_from_bounds(min(xs), min(ys), max(xe), max(ye), transform=src.transform)
            left, top = max(0, math.floor(win.col_off)-4), max(0, math.floor(win.row_off)-4)
            right = min(src.width, math.ceil(win.col_off + win.width)+4)
            bottom = min(src.height, math.ceil(win.row_off + win.height)+4)
            window = Window(left, top, right-left, bottom-top)
            buf = BytesIO()
            np.savez_compressed(buf, data=src.read(window=window),
                                transform=np.asarray(src.window_transform(window))[:6], crs=str(src.crs))
    _save(path, buf.getvalue())
    return path


def project(path, target, shape, classification=False):
    with np.load(path, allow_pickle=False) as src:
        bands = src["data"]
        output = np.zeros((bands.shape[0], *shape), dtype=bands.dtype)
        reproject(bands, output, src_transform=Affine(*src["transform"]), src_crs=str(src["crs"]),
                  src_nodata=0, dst_transform=target, dst_crs="EPSG:4326", dst_nodata=0,
                  resampling=Resampling.nearest if classification else Resampling.bilinear)
    return output


def verify_offset(scene, reference, items, windows, transform, classification):
    props = items[reference]["properties"]
    if (props["earthsearch:boa_offset_applied"] is not True or
            props["s2:datatake_id"] != items[scene]["properties"]["s2:datatake_id"]):
        raise ValueError(f"{scene}: unverified radiometric reference {reference}")
    shape = classification.shape
    other = project(windows[reference, "scl"], transform, shape, True)[0]
    use = np.isin(classification, [4, 5, 6, 7]) & np.isin(other, [4, 5, 6, 7])
    deltas = []
    for band in COLORS:
        desc = items[scene]["assets"][band]["raster:bands"][0]
        if (desc["scale"] != .0001 or desc.get("offset") != -.1 or
                items[reference]["assets"][band]["raster:bands"][0]["scale"] != desc["scale"]):
            raise ValueError(f"{scene}: changed {band} calibration")
        current, known = [project(windows[s, band], transform, shape)[0] for s in (scene, reference)]
        use &= (current > 0) & (known > 0)
        deltas.append(current.astype("int32") - known)
    if use.sum() < 4000:
        raise ValueError(f"{scene}: too little clear overlap for an offset comparison")
    # A second subtraction would introduce a 1000 DN discontinuity.
    differences = np.array([d[use] for d in deltas])
    medians = np.median(differences, axis=1)
    if np.any(np.abs(medians) > 50) or np.any(np.percentile(np.abs(differences), 75, axis=1) > 100):
        raise ValueError(f"{scene}: inconsistent BOA offset, compare {reference} again")
    return dict(reference=reference, clearPixels=int(use.sum()), medianDeltaRGB=medians.tolist())


def compose(name, scenes, bounds, parent, items, windows):
    west, south, east, north = bounds
    dx = (east-west) * 111320 * math.cos(math.radians((south+north)/2))
    dy = (north-south) * 111320
    step = max(88, math.ceil(dx/850), math.ceil(dy/850))
    w, h = round(dx/step), round(dy/step)
    transform = from_bounds(*bounds, w, h)
    rgb = np.zeros((h, w, 3), dtype="uint8")
    scl = np.zeros((h, w), dtype="uint8")
    sources, offset_checks = [], {}
    method = parent.get("rendering", "tci")
    datatake = items[scenes[0]]["properties"]["s2:datatake_id"]
    for scene in scenes:
        item = items[scene]
        props = item["properties"]
        if not datatake or props["s2:datatake_id"] != datatake or props["datetime"][:10] != parent["acquired"]:
            raise ValueError(f"{name}: dates or passes differ")
        mask = project(windows[scene, "scl"], transform, scl.shape, True)[0]
        use = (mask > 1) & (scl == 0)
        if not use.any():
            raise ValueError(f"{name}: unnecessary part {scene}")
        if method == "tci":
            pixels = np.moveaxis(project(windows[scene, "visual"], transform, scl.shape), 0, -1)
            use &= pixels.any(axis=-1)
        else:
            applied = props["earthsearch:boa_offset_applied"]
            if not isinstance(applied, bool):
                raise ValueError(f"Unknown radiometric offset: {scene}")
            if not applied and scene in OFFSET_REFERENCES:
                reference = OFFSET_REFERENCES[scene]
                if reference not in scenes:
                    raise ValueError(f"{scene}: missing offset reference {reference}")
                offset_checks[scene] = verify_offset(scene, reference, items, windows, transform, mask)
                applied = True
            channels = []
            available = np.zeros_like(use)
            for band in COLORS:
                desc = item["assets"][band]["raster:bands"][0]
                raw = project(windows[scene, band], transform, scl.shape)[0]
                # Valid shadow can become black after radiometric correction.
                available |= raw > 0
                reflectance = raw * desc["scale"] + (0 if applied else desc.get("offset", 0))
                scaled = np.interp(reflectance, [0, .02, .05, .12, .3, .6, 1, 1.5],
                                   [0, .10, .22, .40, .63, .83, .96, 1])
                channels.append(np.rint(255 * scaled).astype("uint8"))
            pixels = np.stack(channels, axis=-1)
            use &= available
        rgb[use] = pixels[use]
        scl[use] = mask[use]
        sources.append(f"{SENTINEL_ITEMS}/{scene}")
    if not scl.all() or sources[0] != parent["source"]:
        raise ValueError(f"{name}: missing pixels or different foreground scene")
    cloud = round(float(np.isin(scl, [3, 8, 9, 10]).mean()*100), 5)
    # The reviewed Genyen image has small clouds on the outside of the valley.
    limit = 4.25 if name == "close-genie-south" and scenes[0] == "S2A_47RNP_20250612_0_L2A" else 1
    if cloud > limit:
        raise ValueError(f"{name}: review cloud and shadow coverage ({cloud}%)")
    buf = BytesIO()
    Image.fromarray(rgb).save(buf, format="WEBP", quality=78, method=6)
    raw = buf.getvalue()
    record = dict(bounds=bounds, w=w, h=h, step=step, source=sources[0], sources=sources,
                  acquired=parent["acquired"], datatake=datatake, rendering=method, nodata=0,
                  sha256=sha256(raw).hexdigest(), cloudAndShadowPct=cloud)
    if offset_checks:
        record["offsetChecks"] = offset_checks
    image_period(record, name, today_in_china())
    return record, "data:image/webp;base64," + b64encode(raw).decode()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--fetch", action="store_true")
    cli.add_argument("--check", action="store_true")
    cli.add_argument("--check-tile", action="append", help="Check only named rims without rewriting the catalogue")
    cli.add_argument("--sample", action="store_true", help="Only cache and inspect Genyen")
    cli.add_argument("--plan", type=Path)
    cli.add_argument("--cache", type=Path, default=CACHE)
    args = cli.parse_args()
    if args.plan:
        plan = json.loads(args.plan.read_text())
    else:
        plan = {k: [s.rsplit("/", 1)[1] for s in r["sources"]]
                for k, r in json.loads(REVIEW.read_text())["tiles"].items()}
    if args.check_tile:
        if (not args.check or args.sample or args.plan or len(set(args.check_tile)) != len(args.check_tile)
                or set(args.check_tile) - plan.keys()):
            cli.error("--check-tile requires --check and unique IDs in the checked-in plan")
        plan = {key: plan[key] for key in args.check_tile}
    if args.sample:
        plan = {"close-genie-south": plan["close-genie-south"]}
    rims = literal("data/terrain/satellite-rims.js")
    parents = {}
    for file in LAYERS:
        parents.update(literal("data/imagery/" + file))
    needed = defaultdict(list)
    for key, scenes in sorted(plan.items()):
        image_period(parents[key], key, today_in_china())
        if not scenes or len(set(scenes)) != len(scenes) or parents[key]["source"] != f"{SENTINEL_ITEMS}/{scenes[0]}":
            raise ValueError(f"{key}: expected a unique, foreground-first list of scene IDs")
        bands = COLORS if parents[key].get("rendering") == "reflectance" else ("visual",)
        for scene in scenes:
            for band in ("scl", *bands):
                needed[scene, band].append(rims[key]["bounds"])

    with ThreadPoolExecutor(5) as pool:
        ids = sorted({s for s, _ in needed})
        items = dict(zip(ids, pool.map(lambda s: get_metadata(s, args.cache / "cache", args.fetch), ids)))

        def load(pair):
            scene, band = pair
            return get_window(items[scene], band, needed[pair], args.cache / "cogs", args.fetch)

        windows = dict(zip(needed, pool.map(load, needed)))
    tiles, images = {}, {}
    for key, scenes in sorted(plan.items()):
        tiles[key], images[key] = compose(key, scenes, rims[key]["bounds"], parents[key], items, windows)
    print(len(tiles), "satellite surrounds from", len(items), "same-pass source scenes")
    if args.check_tile:
        published = json.loads(REVIEW.read_text())["tiles"]
        pixels = literal(OUTPUT)
        for key in sorted(tiles):
            if tiles[key] != published[key] or images[key] != pixels[key]:
                raise ValueError(f"Cached source or conversion differs at {key}")
        return
    if args.sample:
        print(json.dumps(tiles["close-genie-south"], indent=2))
        return
    summary = dict(layer="sentinel-2-l2a", overviewStep=80, tiles=tiles)
    source = "const rimImagery={\n" + ",\n".join(json.dumps(k)+":"+json.dumps(v) for k, v in images.items()) + "\n};\n"
    for path, text in [(OUTPUT, source), (REVIEW, json.dumps(summary, indent=2)+"\n")]:
        if args.check:
            if path.read_text() != text:
                raise ValueError(f"Cached source or conversion differs at {path}")
        else:
            path.write_text(text)


if __name__ == "__main__":
    main()
