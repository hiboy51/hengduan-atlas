"""Validate the web build and the landmark data contracts."""

import argparse
from material_replacements import check_replacements
from material_dates import check_materials, landmark_photo_role, require_recent
from base64 import b64decode
import gzip
import hashlib
import math
from itertools import accumulate
import json
from urllib.parse import unquote, urlsplit
import re
import shutil
import struct
import subprocess
import tempfile
import zlib
from pathlib import Path

from build import (OUTPUT, ENTRY, PROJECT, PHOTO_MANIFEST, EXTRA_SPATIAL_LAYERS,
                   DETAIL_ELEVATION, DETAIL_IMAGERY, expand)
from overview_pack import PACKED_SOURCES
from build_landmark_elevations import OUTPUT as ELEVATION_SAMPLES, render as render_samples, sample_grids
from build_lixiao_road import check_route
from build_angqu_figure import check_angqu
from build_pass_roads import check_pass_roads
from seasonal import crop_bytes
from photo_sources import validate_attribution
from source_readers import check_images, check_pairs, reviewed_pages
from build_sight_profiles import OUTPUT as SIGHT_DATA, generate as sight_profiles, render as render_sight
from build_saddles import OUTPUT as SADDLE_DATA, generate as generate_saddles, render as render_saddles


def read_literal(relative_path):
    source = (PROJECT / relative_path).read_text(encoding="utf-8").strip()
    return json.loads(source.split("=", maxsplit=1)[1].removesuffix(";"))


def full_detail(layer, point):
    """Match the map's constant longitude scale and maximum shader fade."""
    west, south, east, north = layer["bounds"]
    lon, lat = point
    dx = 111.32 * math.cos(math.radians(29.1))
    margin = min((lon-west)*dx, min(lat-south, north-lat)*111.32)
    return (margin >= 1.38*layer["featherKm"] > 0 and
            (east-lon)*dx >= 1.38*layer.get("eastFeatherKm", layer["featherKm"]) > 0)


def road_position(pin, paths):
    """Nearest position along a map trace. Never join separate parts across a gap."""
    def positions():
        for index, path in enumerate(paths):
            line = path["line"]
            for i, (a, b) in enumerate(zip(line, line[1:])):
                dx = 111195 * math.cos(math.radians((a[1] + b[1]) / 2))
                x, y = (pin[0] - a[0]) * dx, (pin[1] - a[1]) * 111195
                u, v = (b[0] - a[0]) * dx, (b[1] - a[1]) * 111195
                length2 = u*u + v*v
                t = max(0, min(1, (x*u + y*v) / length2)) if length2 else 0
                yield math.hypot(x-u*t, y-v*t), (index, i+t)
    return min(positions())


def check_data():
    shade_directory = PROJECT / 'data/terrain'
    national = (shade_directory / 'national-view.bin').read_bytes()
    assert hashlib.sha256(national).hexdigest() == 'ed8931b2d7ac3ecc5f2273c5151bb92e2aac8d3196dcd392ba418307b0822538'
    linework = (shade_directory / 'national-lines.json').read_bytes()
    assert hashlib.sha256(linework).hexdigest() == '9d20bbf62b8db7cea301f92743b929555109fbc5b4b302717cbdbf467855f59a'
    lines = json.loads(linework)
    assert len(lines['maritime']) == 10 and all(p[0] != p[-1] for p in lines['maritime'])
    assert len(lines['coast']) == 3 and len(lines['islets']) == 100
    assert national[221*151:221*151+4] == b'RIFF'
    shade = json.loads((shade_directory / 'atlas-shade.json').read_text())
    assert shade['bounds'] == read_literal('data/terrain/ridge-colors.js')['bounds']
    assert hashlib.sha256((shade_directory / 'atlas-shade.webp').read_bytes()).hexdigest() == shade['sha256']
    catalog = (PROJECT / "content/catalog.js").read_text(encoding="utf-8")
    base_types = dict(re.findall(r"^\s*(\w+):\['[^']+','(site|peak|lake|ice|pass|viewpoint|town)'", catalog, re.M))
    base_places = set(base_types)
    extra = read_literal("content/extra-landmarks.js")
    assert not base_places.intersection(extra), "A landmark ID occurs in both catalogs."
    places = base_places | set(extra)
    assert places, "The atlas catalog is empty."
    geography = read_literal("content/landmark-geography.js")
    assert places == set(geography), "Every landmark must have geographic context."
    sampled = sample_grids()
    assert ELEVATION_SAMPLES.read_text(encoding="utf-8") == render_samples(sampled), (
        "Elevation samples do not match the current coordinates and grids; run scripts/build_landmark_elevations.py."
    )
    assert places <= sampled.keys(), "A directory landmark has no elevation sample."
    published = read_literal("content/published-landmark-elevations.js")
    peaks = read_literal("content/peak-elevations.js")
    assert published.keys() <= places and not published.keys() & peaks.keys()
    for key, item in published.items():
        assert isinstance(item["metres"], (int, float)) and 300 <= item["metres"] <= 9000, key
        assert item["label"] and item["source"] and urlsplit(item["url"]).scheme == "https", key
        assert isinstance(item["approximate"], bool), key
    print(f"Validated {len(sampled)} elevation samples and {len(published) + len(peaks)} separately sourced directory elevations.")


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
    group_dem.update(read_literal("data/terrain/travel-group-elevation.js"))
    group_photo.update(read_literal("data/imagery/travel-group-satellite.js"))
    group_dem.update(read_literal("data/terrain/genie-south.js"))
    group_photo.update(read_literal("data/imagery/genie-south.js"))
    for scene in EXTRA_SPATIAL_LAYERS:
        group_dem.update(read_literal("data/terrain/" + scene))
        group_photo.update(read_literal("data/imagery/" + scene))
    assert set(group_dem) == set(group_photo)
    elevations.update({key: value for key, value in group_dem.items() if key.startswith("close-")})
    imagery.update({key: value for key, value in group_photo.items() if key.startswith("close-")})
    rims = read_literal("data/terrain/satellite-rims.js")
    assert "close-genie-south" in rims
    outer_images = read_literal("data/imagery/satellite-rims.js")
    review = json.loads((PROJECT / "data/imagery/satellite-rims.json").read_text())
    assert review["layer"] == "sentinel-2-l2a"
    assert outer_images.keys() == review["tiles"].keys() <= rims.keys()
    regional = json.loads((PROJECT / "data/imagery/regional-review.json").read_text())
    assert regional["layer"] == "MODIS_Terra_CorrectedReflectance_TrueColor"
    mosaics = {key: item for key, item in imagery.items() if item.get("mosaic")}
    assert regional["tiles"].keys() == mosaics.keys() == {"regional", "overview-context", "close-sanjiangyuan-group"}
    for key, tile in mosaics.items():
        details = regional["tiles"][key]
        assert all(details[field] == tile[field] for field in ("bounds", "w", "h", "step", "source", "acquired", "mosaic")), key
        assert hashlib.sha256(b64decode(tile["image"].split(",")[1], validate=True)).hexdigest() == details["sha256"], key
        if key == "close-sanjiangyuan-group":
            assert details["parent"] == "regional" and tile["acquired"] == mosaics["regional"]["acquired"]
        else:
            inputs = details["inputs"]
            assert [min(inputs), max(inputs)] == tile["acquired"].split("/"), key
            for day in inputs:
                assert len(day) == 10
                require_recent(day, key)
            assert all(re.fullmatch("[a-f0-9]{64}", v) for v in inputs.values())
            assert 0 < details["minimumObservations"] <= len(inputs), key
    for key, encoded in outer_images.items():
        entry = review["tiles"][key]
        assert entry["bounds"] == rims[key]["bounds"], key
        assert entry["acquired"] == imagery[key]["acquired"] and entry["source"] == imagery[key]["source"], key
        assert not entry["nodata"] and 0 <= entry["cloudAndShadowPct"] <= 5, key
        prefix, payload = encoded.split(",", 1)
        assert prefix == "data:image/webp;base64", key
        assert hashlib.sha256(b64decode(payload, validate=True)).hexdigest() == entry["sha256"], key
    for key, rim in rims.items():
        assert key.startswith("close-") and key in elevations, key
        west, south, east, north = elevations[key]["bounds"]
        left, bottom, right, top = rim["bounds"]
        assert left < west < east < right and bottom < south < north < top, key
        assert 1 <= rim["unit"] <= 32 and min(rim["w"], rim["h"]) >= 2, key
        heights = b64decode(rim["grid"], validate=True)
        assert len(heights) == rim["w"] * rim["h"] and 0 <= rim["base"] <= rim["base"] + rim["unit"] * max(heights) < 9000, key
    assert base_places <= set(index), "An original landmark lost its closeup."
    allowed_types = {"site", "peak", "lake", "ice", "pass", "viewpoint", "town"}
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
        if "backgroundLabel" in entry:
            assert entry["backgroundLabel"].strip() and urlsplit(entry["backgroundSource"]).scheme == "https", name
        if "travelLabel" in entry:
            assert entry["travelLabel"].strip() and entry.get("travelRole"), name
        if "travelRole" in entry:
            assert entry["type"] == "town" and entry["travelRole"] and urlsplit(entry["travelSource"]).scheme == "https", name
        if name in index:
            west, south, east, north = elevations[index[name]]["bounds"]
            assert west <= lon <= east and south <= lat <= north, f"Landmark outside its closeup: {name}"
    for area in set(index.values()):
        terrain, photo = elevations[area], imagery[area]
        assert terrain["bounds"] == photo["bounds"], f"Mismatched terrain and imagery extent: {area}"
        assert terrain["w"] > 1 and terrain["h"] > 1 and terrain["height"], f"Empty terrain: {area}"
        assert photo["image"].startswith("data:image/"), f"Missing inline imagery: {area}"
    relations = read_literal("content/viewpoint-relations.js")
    station_ids = {name for name in places if primary_types[name] == "viewpoint" or
                   "viewpoint" in extra_categories.get(name, [])}
    assert station_ids <= relations.keys(), f"Missing observation view: {station_ids - relations.keys()}"
    atlas = (PROJECT / "src/atlas.js").read_text(encoding="utf-8")
    base_block = atlas.split("const geographicPlaces={", 1)[1].split("};", 1)[0]
    points = {key: [float(lon), float(lat)] for key, lon, lat in
              re.findall(r"(\w+):\[(-?[\d.]+),(-?[\d.]+)\]", base_block)}
    points.update({key: entry["point"] for key, entry in extra.items()})

    def contains(bounds, point):
        west, south, east, north = bounds
        lon, lat = point
        return west <= lon <= east and south <= lat <= north

    for name, relation in relations.items():
        assert name in places, f"Unknown observation point: {name}"
        assert ("target" in relation) != ("point" in relation), f"Expected one subject for {name}"
        point = relation["point"] if "point" in relation else points[relation["target"]]
        assert contains([94, 22, 107, 36], point) and point != points[name], f"Invalid observation subject: {name}"
        area = relation["area"]
        assert area in imagery and elevations[area]["bounds"] == imagery[area]["bounds"], f"Invalid observation imagery: {name}"
        assert contains(elevations[area]["bounds"], point), f"Subject outside its detailed terrain: {name}"
        if outer := relation.get("surroundArea"):
            assert outer != area and outer in outer_images and "stationArea" not in relation, name
            w, s, e, n = imagery[area]["bounds"]
            assert all(contains(rims[outer]["bounds"], p) for p in ((w, s), (e, n))), name
            assert contains(imagery[outer]["bounds"], point), name
        if station_area := relation.get("stationArea"):
            assert station_area != area and station_area in imagery, f"Invalid station imagery: {name}"
            assert elevations[station_area]["bounds"] == imagery[station_area]["bounds"]
            assert contains(imagery[station_area]["bounds"], points[name]), f"Station outside its imagery: {name}"
        if not relation.get("regional"):
            assert contains(elevations[area]["bounds"], points[name]), f"Station outside detailed terrain: {name}"
        assert 25 <= relation.get("angle", 27) <= 55, f"Invalid observation pitch: {name}"
        assert relation["label"] and relation["explanation"] and urlsplit(relation["source"]).scheme == "https"
    print(f"Validated {len(relations)} observation views ({len(station_ids)} catalog viewpoints).")
    assert SIGHT_DATA.read_text() == render_sight(sight_profiles()), "Run scripts/build_sight_profiles.py to refresh the sightlines."
    saddles = generate_saddles()
    assert SADDLE_DATA.read_text() == render_saddles(saddles), "Run scripts/build_saddles.py to update the pass cross-sections."
    group_entries = {"gongga": read_literal("content/gongga-group.js"),
                     **read_literal("content/other-peak-groups.js"),
                     **read_literal("content/travel-groups.js")}
    # Audit independently of the generator, including secondary classifications
    # and passes reachable only through a group. A null record is not coverage.
    passes = {key for key in places if primary_types[key] == "pass" or "pass" in extra_categories.get(key, [])}
    for group in group_entries.values():
        for member in group["members"]:
            if member.get("kind") == "pass" or "pass" in member.get("categories", []):
                passes.add(member.get("place") or member["id"])
    assert passes == set(saddles), f"Saddle inventory mismatch: {passes ^ set(saddles)}"
    for key in passes:
        section = saddles[key]
        assert section and len(section["ridge"]) == len(section["cross"]) == 2, f"Missing saddle sections: {key}"
    print(f"Validated both saddle profiles for all {len(passes)} passes, including group members.")
    group_points = {m["id"]: (m["point"], m.get("area", group["area"])) for group in group_entries.values()
                    for m in group["members"] if not m.get("place")}
    jiuzhai_cores = read_literal("data/terrain/jiuzhai-detail.js")
    jiuzhai_photos = read_literal("data/imagery/jiuzhai-detail.js")
    expected_jiuzhai = {"core-" + m["id"] for m in group_entries["jiuzhai"]["members"] if not m.get("place")}
    assert set(jiuzhai_cores) == set(jiuzhai_photos) == expected_jiuzhai
    core_elevations = read_literal("data/terrain/detail-elevation.js")
    core_imagery = read_literal("data/imagery/detail-satellite.js")
    core_elevations.update({key: value for key, value in group_dem.items() if key.startswith("core-")})
    core_imagery.update({key: value for key, value in group_photo.items() if key.startswith("core-")})
    expected_group_cores = {"core-" + m["id"] for group in group_entries.values() for m in group["members"]
                            if m.get("detailCore") and not m.get("place")}
    assert expected_group_cores <= group_dem.keys(), "Missing declared group-only close-ups."
    core_elevations.update(jiuzhai_cores)
    core_imagery.update(jiuzhai_photos)
    shared = {name: entry["sharedCore"] for name, entry in extra.items() if "sharedCore" in entry}
    for name, owner in shared.items():
        assert owner in places - shared.keys() and index[name] == index[owner], f"Invalid shared core: {name}"
        tile = core_elevations["core-" + owner]
        assert contains(tile["bounds"], points[name]), f"Landmark outside its shared core: {name}"
    assert set(core_elevations) == set(core_imagery) == ({"core-" + name for name in places - shared.keys()} | expected_jiuzhai | expected_group_cores), (
        "Every landmark needs matching high-resolution terrain and imagery."
    )
    reviewed = json.loads((PROJECT / "data/imagery/scene-review.json").read_text(encoding="utf-8"))
    rendered = {key: photo for key, photo in {**imagery, **core_imagery}.items()
                if photo.get("rendering") == "reflectance"}
    assert reviewed.keys() == rendered.keys(), "Review missing or obsolete for a reflectance image."
    for key, photo in rendered.items():
        review = reviewed[key]
        scene = review["scene"]
        assert photo["source"].endswith("/" + scene) and photo["acquired"].replace("-", "") == scene.split("_")[2], key
        sections = review.get("sections", [review])
        if "scenes" in review:
            sources = photo["sources"]
            assert sources[0] == photo["source"] and sections, key
            assert [src.rsplit("/", 1)[-1] for src in sources] == review["scenes"], key
            assert all(item.split("_")[2] == scene.split("_")[2] for item in review["scenes"]), key
            assert list(dict.fromkeys(item for part in sections for item in part["scenes"])) == review["scenes"], key
            assert all(part["datatake"] for part in sections), key
        if "sections" in review:
            # Each adjacent section is one fully covered pass of the same day.
            w, s, e, n = photo["bounds"]
            axis = 0 if sections[0]["bounds"][0::2] != [w, e] else 1
            cursor = w if axis == 0 else n
            for part in sections:
                a, b, c, d = part["bounds"]
                assert a < c and b < d and part["scene"] == part["scenes"][0], key
                if axis == 0:
                    assert (a, b, d) == (cursor, s, n), key
                    cursor = c
                else:
                    assert (a, c, d) == (w, e, cursor), key
                    cursor = b
                assert all(part["datatake"].startswith("G" + item[:3] + "_" + item.split("_")[2] + "T")
                           for item in part["scenes"]), key
            assert cursor == (e if axis == 0 else s), key
        for part in sections:
            assert not (part["nodata"] or part["defect"]) and part["target"] not in (3, 8, 9, 10), key
            if part["center_clouds"]:
                assert part["center_clouds"] <= .4 and part.get("reviewNote"), key
            assert part["clouds"] + part["cloud_shadow"] <= .4, key
        assert hashlib.sha256(b64decode(photo["image"].split(",")[1], validate=True)).hexdigest() == review["sha256"], key
    print(f"Validated {len(rendered)} reviewed satellite scenes and their image checksums.")
    for name, relation in relations.items():
        if "core" in relation:
            terrain = core_elevations[relation["core"]]
            point = relation["point"] if "point" in relation else points[relation["target"]]
            assert terrain["parent"] == relation["area"]
            assert contains(terrain["bounds"], point) and contains(terrain["bounds"], points[name])
    for core, terrain in core_elevations.items():
        place = core.removeprefix("core-")
        parent = terrain["parent"]
        photo = core_imagery[core]
        entry = extra.get(place, {})
        if entry.get("formerName"):
            assert entry["formerName"] in entry.get("aliases", []), f"Missing former name in search: {place}"
            assert terrain["label"] == entry["name"], f"Stale core caption: {place}"
            if parent == "close-" + place:
                assert elevations[parent]["label"] == entry["name"], f"Stale close-up caption: {place}"
        expected_parent = index[place] if place in index else group_points[place][1]
        assert expected_parent == parent, f"Detail tile linked to the wrong parent: {place}"
        assert terrain["bounds"] == photo["bounds"], f"Misaligned detail layers: {place}"
        west, south, east, north = terrain["bounds"]
        pw, ps, pe, pn = elevations[parent]["bounds"]
        assert pw < west < east < pe and ps < south < north < pn, f"Detail tile outside its parent: {place}"
        assert terrain["step"] == 30 and photo["step"] == 10, f"Incorrect core resolution: {place}"
        position = extra[place]["point"] if place in extra else group_points.get(place, (None,))[0]
        if position:
            lon, lat = position
            assert west <= lon <= east and south <= lat <= north, f"Landmark outside its HD core: {place}"
        assert len(b64decode(terrain["height"], validate=True)) == 2 * terrain["w"] * terrain["h"]
        assert photo["image"].startswith("data:image/webp;base64,")
        assert re.fullmatch(r"20\d{2}-\d{2}-\d{2}", photo.get("acquired", "")), f"Missing imagery provenance: {place}"
        assert urlsplit(photo["source"]).scheme == "https", f"Missing source URL: {place}"
    atlas = (PROJECT / "src/atlas.js").read_text(encoding="utf-8")
    base_coords = re.search(r"const geographicPlaces=\{(.*?)\n\};", atlas, re.S).group(1)
    coordinates = {key: [float(lon), float(lat)] for key, lon, lat
                   in re.findall(r"(\w+):\[([\d.]+),([\d.]+)\]", base_coords)}
    coordinates.update({key: entry["point"] for key, entry in extra.items()})
    scenic_roads = read_literal("data/vectors/scenic-roads.js")
    evidence = json.loads((PROJECT / "docs/material-review/scenic-vectors-20261228.json").read_text())
    assert set(scenic_roads) == {key for key, group in group_entries.items() if group.get("road")}
    lixiao_lines = read_literal("data/vectors/lixiao.js")
    road_groups = {r["id"].removeprefix("group:") for r in
                   json.loads((PROJECT / "docs/audit-west/routes.json").read_text())
                   if "scenic-roads" in r["categories"]}
    assert road_groups == set(scenic_roads) | {"lixiao"}
    for key, group in group_entries.items():
        terrain = elevations[group["area"]]
        photo = imagery[group["area"]]
        if key in road_groups:
            assert group["area"].startswith("close-"), key
            assert terrain["bounds"] == photo["bounds"] and terrain["step"] <= 300, key
            assert photo["step"] <= 75 and group["area"] in reviewed, key
            assert len(b64decode(terrain["height"], validate=True)) == 2*terrain["w"]*terrain["h"], key
            assert max(photo["w"], photo["h"]) <= 4096, key
            for member in group["members"]:
                place = member["place"]
                assert full_detail(photo, coordinates[place]), key
                core = "core-" + shared.get(place, place)
                assert core_elevations[core]["parent"] == index[place], (key, place)
                assert contains(core_imagery[core]["bounds"], coordinates[place]), (key, place)
                if view := relations.get(place):
                    if "core" not in view:
                        layer = imagery[view["area"]]
                        target = view.get("point") or coordinates[view["target"]]
                        assert layer["step"] == 10 and all(full_detail(layer, p)
                            for p in (coordinates[place], target)), (key, place)
            if key == "lixiao":
                assert all(full_detail(photo, point) for line in lixiao_lines for point in line), key
        if key in scenic_roads:
            assert group["regionalScale"], key
            record = evidence["routes"][group["road"]]
            lines = scenic_roads[key]
            assert lines and len(lines) == len(record["parts"])
            assert hashlib.sha256(json.dumps(lines, separators=(",", ":")).encode()).hexdigest() == record["geometrySHA256"], key
            for path, part in zip(lines, record["parts"]):
                line, tunnels = path["line"], path["tunnels"]
                assert len(line) == part["simplified"]["vertexCount"] >= 2
                assert len(tunnels) == 2 * len(part["tunnels"]) and tunnels == sorted(tunnels)
                assert all(0 <= a < b < len(line) for a, b in zip(tunnels[::2], tunnels[1::2]))
                assert all(full_detail(photo, point) for point in line), key
            previous = (-1, 0)
            for member in group["members"]:
                assert member.keys() <= {"place", "section", "overviewPriority", "mapLabel", "label", "labelSide"}, key
                place = member["place"]
                offset, position = road_position(coordinates[place], lines)
                assert position > previous, f"Out of order along {key}: {place}"
                previous = position
                # Original OSM trace vs. simplified display trace, with rounding.
                assert abs(offset - record["atlasPinToRoadM"][place]) <= 26, (key, place)
        else:
            assert terrain["bounds"] == photo["bounds"], f"Mismatched group extent: {key}"
        west, south, east, north = terrain["bounds"]
        members = group["members"]
        for member in members:
            if place := member.get("place"):
                assert place in places, (key, place)
                member.setdefault("id", place)
                kind = base_types.get(place) or extra[place]["type"]
                member.setdefault("kind", "viewpoint" if place in relations else kind)
        ids = {member["id"] for member in members}
        assert len(ids) == len(members) >= 2, f"Duplicate or missing group members: {key}"
        if "overviewCore" in group:
            core = group["overviewCore"]
            assert core in core_elevations and core_elevations[core]["parent"] == group["area"], key
            for item in members:
                place = item.get("place")
                assert place in places and "core-" + shared.get(place, place) == core, (key, item["id"])
                assert contains(core_elevations[core]["bounds"], coordinates[place]), (key, place)
        if "entryPlace" in group:
            assert any(member.get("place") == group["entryPlace"] for member in members)
        if any("section" in member for member in members):
            assert all(member.get("section") for member in members)
        for member in members:
            point = coordinates.get(member.get("place"), member.get("point"))
            assert point, f"Missing coordinate for {member}"
            if not member.get("place") and not member.get("target"):
                assert "core-" + member["id"] in core_elevations, f"Missing regular member core: {member['id']}"
            if "area" in member:
                name = member["area"]
                middle, optical = elevations[name], imagery[name]
                assert middle["bounds"] == optical["bounds"] and contains(middle["bounds"], point), name
                assert middle["step"] <= 150 and optical["step"] <= 75, name
                assert len(b64decode(middle["height"], validate=True)) == 2 * middle["w"] * middle["h"], name
                assert optical["acquired"] == core_imagery["core-" + member["id"]]["acquired"], name
                assert optical["source"].startswith("https://") and optical["footprint"] == "scl", name
                assert optical["image"].startswith("data:image/webp;base64,"), name
            lo, la = point
            assert west < lo < east and south < la < north, f"Group member outside scene: {member}"
            assert member["kind"] in allowed_types
            categories = [member["kind"], *member.get("categories", [])]
            assert set(categories) <= allowed_types and len(categories) == len(set(categories)), member["id"]
            if "source" in member or "place" not in member:
                assert urlsplit(member["source"]).scheme == "https"
            if "positionSource" in member:
                assert member.get("positionLabel") and urlsplit(member["positionSource"]).scheme == "https"
            if "elevation" in member:
                assert isinstance(member["elevation"], (int, float)) and 300 <= member["elevation"] <= 9000
                assert urlsplit(member["elevationSource"]).scheme == "https", f"Missing elevation citation: {member}"
            if "place" in member:
                assert member["place"] in places, f"Group has invalid detail entry: {member}"
            if "target" in member:
                assert member["kind"] == "viewpoint", f"Group camera requires a viewpoint: {key}/{member['id']}"
                assert member["target"] in ids and member["id"] != member["target"]
        assert all(label and urlsplit(url).scheme == "https" for label, url in group["sources"])
        assert all(label and name in places for label, name in group.get("itinerary", []))
    check_route(lixiao_lines, coordinates)
    check_angqu(read_literal("data/vectors/angqu.js"), coordinates)
    check_pass_roads(read_literal("data/vectors/pass-roads.js"), coordinates, elevations)
    photos = json.loads(PHOTO_MANIFEST.read_text(encoding="utf-8"))
    photo_dir = PHOTO_MANIFEST.parent / "landmark-photos"
    # Check article-specific photographs in their actual cover or section.
    columns = (PROJECT / "content/column-library.js").read_text(encoding="utf-8")
    article_photos = set()
    plates_index = read_literal("content/satellite-plates.js")
    crops = {}
    for name, plate in plates_index.items():
        if "file" in plate:
            assert plate["caption"] and "src" not in plate and name not in imagery, name
            assert plate["file"] not in crops.values(), name
            crop_bytes(PROJECT / "data/imagery", plate)
            crops[name] = plate["file"]
            continue
        tile = plate["tile"]
        assert plate["caption"] and ((tile == "core-" + name and tile in core_imagery)
                                     or (tile == "close-" + name and tile == index.get(name) and tile in imagery)), name
        assert "src" not in plate, "Satellite plates must use the original atlas tile"
    seasonal = PROJECT / "data/imagery/seasonal"
    assert set(crops.values()) == {file.name for file in seasonal.glob("*.webp")}
    used_crops = set()
    illustrations = read_literal("content/column-photo-links.js")
    article_ids = set()
    for article in re.split(r"\bid\s*:\s*", columns)[1:]:
        article_id = re.match(r"""['"]([a-z0-9-]+)['"]""", article).group(1)
        assert article_id not in article_ids, article_id
        article_ids.add(article_id)
        cover = article_id + "-cover"
        if re.search(r"""\bimage\s*:\s*['"]""" + re.escape(cover) + r"""['"]""", article):
            assert cover in photos, f"Missing article cover {cover}"
            article_photos.add(cover)
        for number, reference in illustrations.get(article_id, {}).items():
            assert number.isdigit() and int(number) > 0 and reference["role"] == "illustration", article_id
            assert reference["title"] and reference["source"] and urlsplit(reference["url"]).scheme == "https", article_id
            assert reference["dateEvidence"] and reference["takenOn"], article_id
        for plates in re.findall(r"\bfieldPhotos\s*:\s*\{((?:[^{}]|\{[^{}]*\})*)\}", article):
            keys = set(re.findall(r"""\b(?:key|earlier)\s*:\s*['"]([a-z0-9-]+)['"]""", plates))
            satellite_keys = set(re.findall(r"""\b(?:satellite|compare)\s*:\s*['"]([a-z0-9-]+)['"]""", plates))
            used_crops.update(satellite_keys & crops.keys())
            assert satellite_keys <= plates_index.keys(), f"Missing satellite plate in {article_id}"
            assert keys <= photos.keys(), f"Missing field photograph in {article_id}: {keys - photos.keys()}"
            if article_id in keys:
                article_photos.add(article_id)
    assert used_crops == crops.keys(), f"Unused seasonal plate: {crops.keys() - used_crops}"
    assert illustrations.keys() <= article_ids, "Illustrations without an article"
    unknown = {landmark_photo_role(key)[0] for key in photos.keys() - article_photos} - places - group_points.keys()
    assert not unknown, f"Unknown photograph IDs: {unknown}"
    assert photos.keys() == {file.stem for file in photo_dir.glob("*.webp")}
    for id, photo in photos.items():
        assert all(photo[key] for key in ("author", "title", "caption", "alt", "license", "licenseUrl", "url")), id
        origin = urlsplit(photo["url"])
        assert origin.scheme == "https", id
        try:
            validate_attribution(photo)
        except ValueError as error:
            raise ValueError(f"{id}: {error}") from error
        point, role = landmark_photo_role(id)
        if photo.get("context"):
            assert photo["context"] is True and not photo.get("alsoObservation") and role == "place", id
        if "original" in photo:
            original = photo["original"]
            # Follow only the reviewed Commons file, never a citation URL or a redirect.
            assert origin.hostname == "commons.wikimedia.org" and not photo.get("crop"), id
            assert re.fullmatch(r"https://upload\.wikimedia\.org/wikipedia/commons/[a-f0-9]/[a-f0-9]{2}/[^/?#]+",
                                original["url"]), id
            name = unquote(original["url"].rsplit("/", 1)[1]).replace("_", " ")
            assert name == unquote(origin.path.split("/wiki/File:")[1]).replace("_", " ") == photo["title"], id
            assert re.fullmatch(r"sha256-[A-Za-z0-9+/]{43}=", original["integrity"]), id
        if photo.get("alsoObservation"):
            assert role == "place" and id + "-view" not in photos, id
        if role == "observation" or photo.get("alsoObservation"):
            assert point in relations or any(m["id"] == point and m.get("target")
                                          for group in group_entries.values() for m in group["members"]), id
        if "crop" in photo:
            crop = photo["crop"]
            assert isinstance(crop, list) and len(crop) == 4 and all(type(n) is int and n >= 0 for n in crop), id
            assert min(crop[2:]) >= 100, id
        assert 100 <= photo["width"] <= 900 and 100 <= photo["height"] <= 760, id
        payload = (photo_dir / (id + ".webp")).read_bytes()
        assert payload[:4] == b"RIFF" and payload[8:12] == b"WEBP" and len(payload) <= 320 * 1024, id
    external_photos = read_literal("content/external-landmark-photos.js")
    pages = reviewed_pages(PROJECT / "content/source-reader.json")
    check_pairs(photos, external_photos, pages)
    cited = {x['url'] for entries in external_photos.values() for x in entries}
    cited.update(x['url'] for entries in illustrations.values() for x in entries.values())
    check_images(PROJECT / 'docs/material-review', pages, cited)
    assert not pages.keys() - cited, f'Unused original pages: {pages.keys() - cited}'
    assert external_photos.keys() <= places | group_points.keys()
    sightings = set(relations) | {m.get("place", m["id"]) for group in group_entries.values()
                                 for m in group["members"] if m.get("target") or m.get("kind") == "viewpoint"}
    for id, entries in external_photos.items():
        assert entries and len({(x["role"], x["url"]) for x in entries}) == len(entries), id
        for entry in entries:
            link = urlsplit(entry["url"])
            assert link.scheme == "https" and link.hostname and not link.username and not link.password, id
            assert not re.search(r"(?:^|[&;])(?:xsec_token|access_token|password)=", link.query, re.I), id
            assert entry["role"] in {"place", "observation", "both"} and entry["title"] and entry["source"], id
            assert entry["role"] == "place" or id in sightings, id
    print(f"Validated {sum(map(len, external_photos.values()))} external photo references for {len(external_photos)} landmarks.")
    print(f"Validated {len(photos)} attributed landmark photographs.")
    dual = {place for place, kind in primary_types.items()
            if {"site", "viewpoint"} <= {kind, *extra_categories.get(place, [])}}
    complete, only_place, only_view, none = 0, [], [], []
    for id in sorted(dual):
        place = photos.get(id)
        view = photos.get(id + "-view") or (place and place.get("alsoObservation"))
        if place and view:
            complete += 1
        elif place:
            only_place.append(id)
        elif view:
            only_view.append(id)
        else:
            none.append(id)
    print(f"Photo coverage across {len(dual)} dual-role landmarks: {complete} complete, "
          f"{len(only_place)} place only, {len(only_view)} view only, {len(none)} without photos.")

    # A source link must not be counted as an embedded photograph.
    missing_roles = []
    for id in sorted(dual):
        roles = {entry["role"] for entry in external_photos.get(id, [])}
        if "both" in roles:
            roles = {"place", "observation"}
        if id in photos:
            roles.add("place")
        if id + "-view" in photos or photos.get(id, {}).get("alsoObservation"):
            roles.add("observation")
        if roles != {"place", "observation"}:
            missing_roles.append(id + " (" + ", ".join(sorted({"place", "observation"} - roles)) + ")")
    print(f"Both roles including external references: {len(dual)-len(missing_roles)}/{len(dual)}. "
          f"Missing: {', '.join(missing_roles) or 'none'}")

    boundaries = read_literal("data/vectors/provincial-boundaries.js")
    assert urlsplit(boundaries["source"]).scheme == "https" and boundaries["license"]
    assert boundaries["bounds"] == elevations["regional"]["bounds"]
    west, south, east, north = boundaries["bounds"]
    assert boundaries["paths"] and sum(map(len, boundaries["paths"])) < 6000
    for path in boundaries["paths"]:
        assert len(path) >= 2 and all(a != b for a, b in zip(path, path[1:]))
        assert all(west <= lon <= east and south <= lat <= north for lon, lat in path)
    print(f"Validated {len(boundaries['paths'])} provincial boundary lines.")
    print(f"Validated {len(core_elevations)} high-resolution core areas.")
    print(f"Validated {len(places)} landmarks: {len(index)} with standalone closeups in "
          f"{len(set(index.values()))} scenes, {len(places - set(index))} with regional coverage.")


def check_page(page, runtime):
    head = page[:page.index("</head>")]
    for ext, mime, size in (("png", "image/png", "32x32"), ("svg", "image/svg+xml", "any")):
        icon = (PROJECT / f"src/illustrations/favicon.{ext}").read_bytes()
        link = f'<link rel="icon" type="{mime}" sizes="{size}" href="'
        url, = re.findall(re.escape(link) + r'([^"]+)"', head)
        assert url == f"tiles/favicon-{hashlib.sha256(icon).hexdigest()[:12]}.{ext}", url

    scripts = re.findall(r'<script\b[^>]*\bsrc\s*=\s*"([^"]+)"', page, re.I)
    assert len(scripts) == 1, "Unexpected external scripts."
    assert 'globalThis.Hengduan3D' in runtime
    assert 'id="ha-scene"' in page
    assert '引自天地图' in page and 'https://www.tianditu.gov.cn/' in page, 'Missing national map source credit.'
    assert (PROJECT / 'docs/LICENSE-tianditu-pack.txt').read_text().strip() in page, 'Missing linework license.'
    assert '__ATLAS_SHADE__' not in page and '__ATLAS_NATIONAL__' not in page
    assert not re.search(r"/\* @include(?:-line)? ", page + runtime), "An include marker was not expanded."
    node = shutil.which("node")
    if node:
        sources = re.findall(r"<script>(.*?)</script>", page, re.S)
        sources.append(runtime)
        with tempfile.TemporaryDirectory() as directory:
            for i, script in enumerate(sources):
                target = Path(directory) / f"atlas-{i}.js"
                target.write_text(script, encoding="utf-8")
                subprocess.run([node, "--check", target], check=True)
        print("JavaScript syntax validated with Node.js.")
    else:
        print("Skipped JavaScript syntax validation because Node.js is unavailable.")


def check_overview(index, page, runtime, *, mobile=None):
    # Verify the smaller first transfer against the uncompressed fallback and
    # the original atlas, independently of the JS unpacker.
    manifest = json.loads(re.search(r"const pack=(\{[^;]+\});", page)[1])
    def load(key):
        path, expected = manifest[key]
        match = re.fullmatch(r"tiles/overview(?:-raw)?-([a-f0-9]{12})\.bin", path)
        assert match
        data = (index.parent / path).read_bytes()
        assert len(data) == expected and hashlib.sha256(data).hexdigest().startswith(match[1])
        return data
    raw, packed = load('raw'), load('gzip')
    assert gzip.decompress(packed) == raw
    assert zlib.crc32(raw) == manifest["rawCrc32"], "Incorrect raw overview checksum"
    offset = 4 + int.from_bytes(raw[:4], 'little')
    payload = memoryview(raw)[offset:]
    used = []

    def read_path(entry):
        if "$path" not in entry:
            return entry
        start, end, width, scale, x, y = entry["$path"]
        assert width in (2, 4) and scale > 0 and 0 <= start <= end <= len(payload)
        used.append((start, end))
        line = [[x / scale, y / scale]]
        for dx, dy in struct.iter_unpack("<hh" if width == 2 else "<ii", payload[start:end]):
            x, y = x + dx, y + dy
            line.append([x / scale, y / scale])
        return line

    *words, encoded = raw[4:offset].decode().split('\n')
    assert all(isinstance(json.loads(word), str) for word in words)
    header = re.sub(r'\x00(\d+)\x00', lambda m: words[int(m[1])], encoded)
    info = json.loads(header, object_hook=read_path)
    shell = expand(ENTRY, overrides=mobile.overrides() if mobile else None, mobile=mobile)
    assert info['css'] == shell.split('<style>', 1)[1].split('</style>', 1)[0]
    if mobile:
        for selector in ('.photo-pair', '.shot-label', '.print-source'):
            assert selector in info['css'], f"Missing offline photo style: {selector}"
    layers = {}
    for key, length, n in info['planes']:
        restored = bytearray(length)
        for i in range(n):
            if key == 'context' and i == 1:
                count = length//n
                cursor = offset + (count+3)//4
                previous = 0
                for k in range(count):
                    code = (raw[offset+k//4] >> (2*(k%4))) & 3
                    if code == 3:
                        code = raw[cursor]
                        cursor += 1
                    previous = (previous + (code//2 if code%2 == 0 else -(code+1)//2)) % 256
                    restored[2*k+1] = previous
                assert cursor == offset + info['heightHighBytes']
                offset = cursor
                continue
            channel = raw[offset:offset + length//n]
            if key == 'light' and i == 1:
                channel = bytes((a+b) % 256 for a, b in zip(channel, restored[::n]))
            if key == "ridge":
                values = accumulate(channel)
                if i == 3:
                    values = accumulate(values)
                if i in (1, 2):
                    values = map(int.__add__, values, restored[i-1::n])
                channel = bytes(value % 256 for value in values)
            restored[i::n] = channel
            offset += length//n
        layers[key] = restored
    pos = info["pathStart"]
    assert offset + len(payload) - pos == len(raw)
    for start, end in used:
        assert start == pos
        pos = end
    assert pos == len(payload)
    if 'crop' in info:
        start, stride, width, rows = info['crop']
        layers['region'] = b''.join(layers['context'][i:i+width] for i in range(start, start+rows*stride, stride))
    for key, source, route in [('context', 'context', ['height']), ('ridge', 'ridge-colors', ['height']),
                                ('region', 'elevation', ['regional', 'height']), ('light', 'relief-light', ['regional'])]:
        value = read_literal(f'data/terrain/{source}.js')
        for name in route:
            value = value[name]
        assert layers[key] == b64decode(value), f'Changed {key} pixels'
    sources = [PROJECT / (name + '.js') for name in PACKED_SOURCES]
    sources.append(PROJECT / 'data/imagery/satellite-rims.json')
    for path in sources + [PROJECT / 'data/imagery' / name for name in DETAIL_IMAGERY]:
        if mobile and path.name in ('external-landmark-photos.js', 'column-photo-links.js'):
            # A credited photograph and a link to a publisher have different rights.
            key = 'columnPhotoLinks' if path.name == 'column-photo-links.js' else 'landmarkExternalPhotos'
            assert info[key] == {}, f'Online photo listed in offline overview: {key}'
            continue
        declaration, body = expand(path).split('=', 1)
        key = declaration.split()[-1]
        expected = json.loads(body.strip().removesuffix(';'))
        if path not in sources:
            for layer in expected.values():
                del layer['image']
        assert info[key] == expected, f'Changed {key}'
    for name in ('context', 'ridge-colors'):
        declaration, body = (PROJECT / 'data/terrain' / (name + '.js')).read_text().split('=', 1)
        metadata = json.loads(body.strip().removesuffix(';'))
        del metadata['height']
        assert info[declaration.split()[-1]] == metadata
    # Match each detached URL to its original record by ID, never by order.
    # The evidence behind takenOn belongs to the source audit. Every other
    # field, including the full photo credit, must survive both transports.
    credits = json.loads(PHOTO_MANIFEST.read_text())
    for record in credits.values():
        assert record['dateEvidence'] and record['takenOn']
        del record['dateEvidence']
        if mobile:
            record.pop('original', None)
    linked = {'landmarkPhotographs': credits}
    for name in DETAIL_ELEVATION:
        declaration, body = (PROJECT / 'data/terrain' / name).read_text().split('=', 1)
        records = json.loads(body.strip().removesuffix(';'))
        for layer in records.values():
            del layer['height']
        linked[declaration.split()[-1]] = records
    for key, records in linked.items():
        links, = re.findall(rf'const {key}=opening\.attachFiles\("{key}",(.+?)\);', runtime)
        assets = json.loads(links)
        assert info[key] == records and records.keys() == assets.keys(), key
        photo = key == 'landmarkPhotographs'
        prefix, suffix = ('photo-', 'webp') if photo else ('', 'json')
        for ident, item in assets.items():
            assert item.keys() == ({'src'} if photo else {'bundle', 'bytes'})
            assert re.fullmatch(rf'tiles/{prefix}{re.escape(ident)}-[0-9a-f]{{12}}\.{suffix}',
                                item['src' if photo else 'bundle']), ident
    return len(packed), len(raw)


def check_streaming_build(index, *, mobile=None):
    page = index.read_text(encoding="utf-8")
    assert index.stat().st_size <= 80 * 1024, "The initial HTML shell exceeds 80 KiB."
    assert 'class="atlas-startup-image"' in page, "Missing inline startup map preview."
    entry = re.search(r'<script defer src="(tiles/atlas-([0-9a-f]{12})\.js)"></script>', page)
    assert entry, "Missing hashed, relative runtime URL."
    runtime = (index.parent / entry[1]).read_bytes()
    assert hashlib.sha256(runtime).hexdigest().startswith(entry[2]), "Runtime digest mismatch."
    script = runtime.decode("utf-8")
    packed, legacy = check_overview(index, page, script, mobile=mobile)
    common = len(runtime) + index.stat().st_size
    if mobile is None:
        # These limits cover network transfers on the public website.
        assert runtime and common + packed <= 2700 * 1024, "Compressed overview exceeds 2700 KiB."
        assert common + legacy <= 4 * 1024 * 1024, "Fallback overview exceeds 4 MiB."
    print(f'Overview verified against source. First transfer {common+packed:,} bytes, fallback {common+legacy:,} bytes.')
    check_page(page, script)
    page += script
    bundles = set(re.findall(r'"bundle"\s*:\s*"([^"]+)"', page))
    assert bundles, "The web build must reference on-demand tiles."
    sizes = dict(re.findall(r'"bundle":"([^"]+)","bytes":(\d+)', page))
    assert set(sizes) == bundles, 'Missing byte counts for map progress.'
    rims = read_literal("data/terrain/satellite-rims.js")
    outer_images = read_literal("data/imagery/satellite-rims.js")
    plate_specs = read_literal("content/satellite-plates.js")
    previews = {item["tile"]: key for key, item in plate_specs.items() if "tile" in item}
    scenes = set(re.findall(r'"src":"(tiles/scene-[a-z0-9-]+-[0-9a-f]{12}\.webp)"', page))
    crops = {key: item for key, item in plate_specs.items() if "file" in item}
    assert len(scenes) == len(previews) + len(crops) == len(plate_specs)
    for key, plate in crops.items():
        image = crop_bytes(PROJECT / "data/imagery", plate)
        path = f"tiles/scene-{key}-{hashlib.sha256(image).hexdigest()[:12]}.webp"
        assert path in scenes and (index.parent / path).read_bytes() == image, key
    for bundle in sorted(bundles):
        name = re.fullmatch(r"tiles/([a-z0-9-]+)-([0-9a-f]{12})\.json", bundle)
        assert name, f"Invalid or non-relative tile path: {bundle}"
        payload = (index.parent / bundle).read_bytes()
        assert len(payload) == int(sizes[bundle]), bundle
        assert hashlib.sha256(payload).hexdigest().startswith(name[2]), f"Tile digest mismatch: {bundle}"
        layers = json.loads(payload)
        if name[1] in previews:
            key = previews.pop(name[1])
            image = b64decode(layers["image"].split(",")[1])
            path = f"tiles/scene-{key}-{hashlib.sha256(image).hexdigest()[:12]}.webp"
            assert path in scenes and (index.parent / path).read_bytes() == image, key
        if name[1] in rims:
            assert layers.pop("rim") == rims.pop(name[1]), f"Wrong intermediate DEM: {bundle}"
        if name[1] in outer_images:
            assert layers.pop("rimImage") == outer_images.pop(name[1]), f"Wrong intermediate image: {bundle}"
        if name[1].startswith(("core-", "close-")):
            expected = {"image", "height"}
        elif name[1] in {"overview-context", "regional"}:
            expected = {"image"}
        else:
            expected = {"height", "light"}
        assert set(layers) == expected, f"Wrong layer fields: {bundle}"
        assert all(isinstance(layer, str) and layer for layer in layers.values()), f"Empty layer: {bundle}"
    assert not previews and not rims and not outer_images, "Unbundled satellite surround"
    photo_paths = set(re.findall(r'"src":"(tiles/photo-[a-z0-9-]+-[0-9a-f]{12}\.webp)"', page))
    photo_index = json.loads(PHOTO_MANIFEST.read_text(encoding="utf-8"))
    assert len(photo_paths) == len(photo_index)
    for key in photo_index:
        payload = (PHOTO_MANIFEST.parent / "landmark-photos" / (key + ".webp")).read_bytes()
        assert f"tiles/photo-{key}-{hashlib.sha256(payload).hexdigest()[:12]}.webp" in photo_paths, key
    plates = set(re.findall(r'"src":"(tiles/plate-[a-z0-9-]+-[0-9a-f]{12}\.webp)"', page))
    originals = read_literal("data/imagery/photographs.js")
    assert len(plates) == len(originals)
    for key, original in originals.items():
        image = b64decode(original["src"].split(",")[1])
        plate = f"tiles/plate-{key}-{hashlib.sha256(image).hexdigest()[:12]}.webp"
        assert plate in plates and (index.parent / plate).read_bytes() == image, key
    national, = re.findall(r'data-national="(tiles/national-view-[0-9a-f]{12}\.bin)"', page)
    assert (index.parent / national).read_bytes() == (PROJECT / 'data/terrain/national-view.bin').read_bytes()
    shade, = re.findall(r'data-shade="(tiles/atlas-shade-[0-9a-f]{12}\.webp)"', page)
    assert (index.parent / shade).read_bytes() == (PROJECT / 'data/terrain/atlas-shade.webp').read_bytes()
    icons = set(re.findall(r'href="(tiles/favicon-[0-9a-f]{12}\.(?:png|svg))"', page))
    for name in photo_paths | plates | scenes | {shade, national} | icons:
        payload = (index.parent / name).read_bytes()
        assert hashlib.sha256(payload).hexdigest()[:12] == Path(name).stem.rsplit("-", 1)[1], name
    kind = "Offline" if mobile else "Web"
    print(f"{kind} HTML, {len(bundles)} tiles and {len(photo_paths)} photo assets validated.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web", type=Path, default=OUTPUT, help="Web entry point (default: dist/web/index.html)")
    args = parser.parse_args()
    check_materials()
    check_replacements()
    check_data()
    check_streaming_build(args.web)
