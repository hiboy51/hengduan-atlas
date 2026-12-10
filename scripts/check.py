"""Validate the offline build and the landmark data contracts."""

import argparse
from base64 import b64decode
import hashlib
import json
from urllib.parse import urlsplit
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from build import ENTRY, PROJECT, expand


def read_literal(relative_path):
    source = (PROJECT / relative_path).read_text(encoding="utf-8").strip()
    return json.loads(source.split("=", maxsplit=1)[1].removesuffix(";"))


def check_data():
    catalog = (PROJECT / "content/catalog.js").read_text(encoding="utf-8")
    base_types = dict(re.findall(r"^\s*(\w+):\['[^']+','(site|peak|lake|ice|pass|viewpoint)'", catalog, re.M))
    base_places = set(base_types)
    extra = read_literal("content/extra-landmarks.js")
    assert not base_places.intersection(extra), "A landmark ID occurs in both catalogs."
    places = base_places | set(extra)
    assert places, "The atlas catalog is empty."
    geography = read_literal("content/landmark-geography.js")
    assert places == set(geography), "Every landmark must have geographic context."

    index = read_literal("data/terrain/closeup-index.js")
    assert set(index) <= places, "A closeup points to an unknown landmark."
    terrain_asset = PROJECT / "data/terrain/expanded-elevation.js"
    elevations = read_literal("data/terrain/elevation.js")
    imagery = read_literal("data/imagery/satellite.js")
    if terrain_asset.exists():
        elevations.update(read_literal("data/terrain/expanded-elevation.js"))
        imagery.update(read_literal("data/imagery/expanded-satellite.js"))
    group_dem = read_literal("data/terrain/gongga-group-elevation.js")
    group_photo = read_literal("data/imagery/gongga-group-satellite.js")
    assert set(group_dem) == set(group_photo)
    elevations.update({key: value for key, value in group_dem.items() if key.startswith("close-")})
    imagery.update({key: value for key, value in group_photo.items() if key.startswith("close-")})
    assert base_places <= set(index), "An original landmark lost its closeup."
    allowed_types = {"site", "peak", "lake", "ice", "pass", "viewpoint"}
    primary_types = {**base_types, **{key: entry["type"] for key, entry in extra.items()}}
    extra_categories = read_literal("content/landmark-categories.js")
    assert set(extra_categories) <= places, "Extra categories refer to an unknown landmark."
    for place, categories in extra_categories.items():
        assert isinstance(categories, list) and categories, f"Invalid extra categories: {place}"
        assert set(categories) <= allowed_types, f"Unknown extra category: {place}"
        assert len(categories) == len(set(categories)) and primary_types[place] not in categories, f"Repeated category: {place}"
    for name, entry in extra.items():
        lon, lat = entry["point"]
        assert 94 <= lon <= 107 and 22 <= lat <= 36, f"Point outside the regional imagery: {name}"
        assert entry["type"] in allowed_types, f"Unknown landmark type: {name}"
        assert urlsplit(entry["source"]).scheme == "https", f"Missing source URL: {name}"
        if name in index:
            west, south, east, north = elevations[index[name]]["bounds"]
            assert west <= lon <= east and south <= lat <= north, f"Landmark outside its closeup: {name}"
    for area in set(index.values()):
        terrain, photo = elevations[area], imagery[area]
        assert terrain["bounds"] == photo["bounds"], f"Mismatched terrain and imagery extent: {area}"
        assert terrain["w"] > 1 and terrain["h"] > 1 and terrain["height"], f"Empty terrain: {area}"
        assert photo["image"].startswith("data:image/"), f"Missing inline imagery: {area}"
    # A paired viewpoint must fit both endpoints in the same satellite/terrain scene.
    relations = read_literal("content/viewpoint-relations.js")
    for name, relation in relations.items():
        target = relation["target"]
        assert name in extra and primary_types[name] == "viewpoint", f"Unknown viewpoint: {name}"
        assert target in extra and primary_types[target] == "peak", f"Unknown viewpoint subject: {target}"
        west, south, east, north = elevations[index[name]]["bounds"]
        lon, lat = extra[target]["point"]
        assert west < lon < east and south < lat < north, f"Viewpoint subject outside the shared scene: {name}"
        assert relation["label"] and relation["explanation"] and urlsplit(relation["source"]).scheme == "https"
    core_elevations = read_literal("data/terrain/detail-elevation.js")
    core_imagery = read_literal("data/imagery/detail-satellite.js")
    core_elevations.update({key: value for key, value in group_dem.items() if key.startswith("core-")})
    core_imagery.update({key: value for key, value in group_photo.items() if key.startswith("core-")})
    assert set(core_elevations) == set(core_imagery) == {"core-" + name for name in places}, (
        "Every landmark needs matching high-resolution terrain and imagery."
    )
    for core, terrain in core_elevations.items():
        place = core.removeprefix("core-")
        parent = terrain["parent"]
        photo = core_imagery[core]
        assert index[place] == parent, f"Detail tile linked to the wrong parent: {place}"
        assert terrain["bounds"] == photo["bounds"], f"Misaligned detail layers: {place}"
        west, south, east, north = terrain["bounds"]
        pw, ps, pe, pn = elevations[parent]["bounds"]
        assert pw < west < east < pe and ps < south < north < pn, f"Detail tile outside its parent: {place}"
        assert terrain["step"] == 30 and photo["step"] == 10, f"Incorrect core resolution: {place}"
        if place in extra:
            lon, lat = extra[place]["point"]
            assert west <= lon <= east and south <= lat <= north, f"Landmark outside its HD core: {place}"
        assert len(b64decode(terrain["height"], validate=True)) == 2 * terrain["w"] * terrain["h"]
        assert photo["image"].startswith("data:image/webp;base64,")
        assert re.fullmatch(r"20\d{2}-\d{2}-\d{2}", photo.get("acquired", "")) or photo.get("mosaic") == "eox-2016", f"Missing imagery provenance: {place}"
        assert urlsplit(photo["source"]).scheme == "https", f"Missing source URL: {place}"
    group_entries = {"gongga": read_literal("content/gongga-group.js"),
                     **read_literal("content/other-peak-groups.js")}
    for key, group in group_entries.items():
        terrain = elevations[group["area"]]
        photo = imagery[group["area"]]
        assert terrain["bounds"] == photo["bounds"], f"Mismatched group extent: {key}"
        west, south, east, north = terrain["bounds"]
        members = group["members"]
        ids = {member["id"] for member in members}
        assert len(ids) == len(members) >= 2, f"Duplicate or missing group members: {key}"
        for member in members:
            lo, la = member["point"]
            assert west < lo < east and south < la < north, f"Group member outside scene: {member}"
            assert member["kind"] in {"peak", "viewpoint"} and urlsplit(member["source"]).scheme == "https"
            if "place" in member:
                assert member["place"] in places, f"Group has invalid detail entry: {member}"
            if "target" in member:
                assert member["target"] in ids and member["id"] != member["target"]
        assert all(label and urlsplit(url).scheme == "https" for label, url in group["sources"])
    print(f"Validated {len(core_elevations)} high-resolution core areas.")
    print(f"Validated {len(places)} landmarks: {len(index)} with standalone closeups in "
          f"{len(set(index.values()))} scenes, {len(places - set(index))} with regional coverage.")


def check_page(page, runtime=None):
    scripts = re.findall(r'<script\b[^>]*\bsrc\s*=\s*"([^"]+)"', page, re.I)
    assert len(scripts) == (1 if runtime is not None else 0), "Unexpected external scripts."
    assert 'globalThis.Hengduan3D' in (runtime if runtime is not None else page)
    assert 'id="ha-scene"' in page
    assert not re.search(r"/\* @include(?:-line)? ", page + (runtime or "")), "An include marker was not expanded."
    node = shutil.which("node")
    if node:
        sources = re.findall(r"<script>(.*?)</script>", page, re.S)
        if runtime is not None:
            sources.append(runtime)
        with tempfile.TemporaryDirectory() as directory:
            for i, script in enumerate(sources):
                target = Path(directory) / f"atlas-{i}.js"
                target.write_text(script, encoding="utf-8")
                subprocess.run([node, "--check", target], check=True)
        print("JavaScript syntax validated with Node.js.")
    else:
        print("Skipped JavaScript syntax validation because Node.js is unavailable.")


def check_streaming_build(index):
    page = index.read_text(encoding="utf-8")
    assert index.stat().st_size <= 200 * 1024, "The initial HTML shell exceeds 200 KiB."
    assert 'class="atlas-startup-image"' in page, "Missing inline startup map preview."
    entry = re.search(r'<script defer src="(tiles/atlas-([0-9a-f]{12})\.js)"></script>', page)
    assert entry, "Missing hashed, relative runtime URL."
    runtime = (index.parent / entry[1]).read_bytes()
    assert hashlib.sha256(runtime).hexdigest().startswith(entry[2]), "Runtime digest mismatch."
    assert runtime and len(runtime) + index.stat().st_size <= 5 * 1024 * 1024, "Overview startup exceeds 5 MiB."
    check_page(page, runtime.decode("utf-8"))
    page += runtime.decode("utf-8")
    bundles = set(re.findall(r'"bundle"\s*:\s*"([^"]+)"', page))
    assert bundles, "The web build must reference on-demand tiles."
    for bundle in sorted(bundles):
        name = re.fullmatch(r"tiles/([a-z0-9-]+)-([0-9a-f]{12})\.json", bundle)
        assert name, f"Invalid or non-relative tile path: {bundle}"
        payload = (index.parent / bundle).read_bytes()
        assert hashlib.sha256(payload).hexdigest().startswith(name[2]), f"Tile digest mismatch: {bundle}"
        layers = json.loads(payload)
        if name[1].startswith(("core-", "close-")):
            expected = {"image", "height"}
        elif name[1] in {"overview-context", "regional"}:
            expected = {"image"}
        else:
            expected = {"height", "light"}
        assert set(layers) == expected, f"Wrong layer fields: {bundle}"
        assert all(isinstance(layer, str) and layer for layer in layers.values()), f"Empty layer: {bundle}"
    print(f"Web HTML and {len(bundles)} referenced tiles validated.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web", type=Path, help="Also validate the generated web entry page and its referenced tiles.")
    args = parser.parse_args()
    check_data()
    check_page(expand(ENTRY))
    print("Offline HTML build validated.")
    if args.web:
        check_streaming_build(args.web)
