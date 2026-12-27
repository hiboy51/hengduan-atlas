"""Build the offline atlas from the HTML, data, CSS, and JavaScript sources."""

import argparse
from material_replacements import check_replacements
from material_dates import check_materials, read_literal
from base64 import b64decode, b64encode
import hashlib
import json
import re
from pathlib import Path

from overview_pack import asset, overview_pack, story_photographs
from seasonal import crop_bytes

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = PROJECT / "src/index.html"
OUTPUT = PROJECT / "dist/index.html"
INCLUDE = re.compile(r"/\* @include(-line)? ([^*\s]+) \*/")


def expand(path, stack=(), overrides=None):
    if path in stack:
        chain = " → ".join(item.relative_to(PROJECT).as_posix() for item in (*stack, path))
        raise ValueError(f"Recursive include: {chain}")

    def insert(match):
        included = (PROJECT / match[2]).resolve()
        if not included.is_relative_to(PROJECT):
            raise ValueError(f"Include outside the project: {match[2]}")
        result = expand(included, (*stack, path), overrides)
        return result.removesuffix("\n") if match[1] else result

    if overrides and path in overrides:
        return overrides[path]
    if path == PROJECT / "data/imagery/satellite-rims.json":
        review = json.loads(path.read_text())["tiles"]
        credits = {key: {k: item[k] for k in ("source", "sources", "step", "acquired") if k in item}
                   for key, item in review.items()}
        return "const rimCredits=" + json.dumps(credits, separators=(",", ":")) + ";"
    if path in (PROJECT / "content/external-landmark-photos.js", PROJECT / "content/column-photo-links.js"):
        # Keep the original audit evidence in the checked source file. Readers
        # need the caption, author, capture date, role and direct link.
        links = read_literal(path)
        illustrations = path.name == "column-photo-links.js"
        for entries in links.values():
            for entry in (entries.values() if illustrations else entries):
                del entry["dateEvidence"]
        name = "columnPhotoLinks" if illustrations else "landmarkExternalPhotos"
        return "const " + name + "=" + json.dumps(links, ensure_ascii=False, separators=(",", ":")) + ";"
    if path == SATELLITE_PLATES:
        return satellite_plate_runtime()
    if path == PHOTO_SCRIPT:
        return landmark_photo_runtime()
    text = INCLUDE.sub(insert, path.read_text(encoding="utf-8"))
    if path.suffix == ".css":
        # Keep the web shell small without an extra stylesheet request. Remove
        # only standalone comments and indentation. Preserve /*! ... */ notices,
        # selector whitespace, quoted content and continued strings.
        if "\\\n" not in text:
            text = re.sub(r"^[ \t]*/\*(?![!])(?:(?!\*/).)*\*/[ \t]*$", "", text, flags=re.M | re.S)
            text = "\n".join(line.strip() for line in text.splitlines() if line.strip()) + "\n"
    return text


SATELLITE_PLATES = PROJECT / "content/satellite-plates.js"


def satellite_plate_runtime(destination=None, bundles=None):
    entries = read_literal(SATELLITE_PLATES)
    for key, plate in entries.items():
        if "file" in plate:
            payload = crop_bytes(PROJECT / "data/imagery", plate)
            # Retain the footprint and checksums in the audit file. Only the
            # dimensions and credit go into the client alongside the picture.
            entries[key] = plate = dict(caption=plate["caption"], scene={
                name: plate["scene"][name] for name in ("w", "h", "acquired", "source", "step")
            })
        elif destination:
            payload = b64decode(bundles[plate["tile"]]["image"].split(",")[1])
        else:
            continue  # The offline map already holds this tile's full WebP.
        plate["src"] = (asset(destination, "scene-" + key, "webp", payload) if destination else
                        "data:image/webp;base64," + b64encode(payload).decode("ascii"))
    return "const satellitePlates=" + json.dumps(entries, ensure_ascii=False, separators=(",", ":")) + ";"


PHOTO_MANIFEST = PROJECT / "data/imagery/landmark-photos.json"
PHOTO_SCRIPT = PROJECT / "data/imagery/landmark-photo-runtime.js"


def landmark_photo_runtime(destination=None):
    photos = json.loads(PHOTO_MANIFEST.read_text(encoding="utf-8"))
    if destination is not None:
        (destination / "tiles").mkdir(parents=True, exist_ok=True)
    for key, info in photos.items():
        payload = (PHOTO_MANIFEST.parent / "landmark-photos" / (key + ".webp")).read_bytes()
        if destination is None:
            info["src"] = "data:image/webp;base64," + b64encode(payload).decode("ascii")
        else:
            digest = hashlib.sha256(payload).hexdigest()[:12]
            filename = f"tiles/photo-{key}-{digest}.webp"
            (destination / filename).write_bytes(payload)
            info["src"] = filename
    return "const landmarkPhotographs=" + json.dumps(photos, ensure_ascii=False, separators=(",", ":")) + ";"


EXTRA_SPATIAL_LAYERS = ("xindu-group.js", "zoige-group.js", "sanjiangyuan-group.js", "sanjiangyuan-context.js", "dangling-seda.js", "western-sichuan.js", "lancang-rc.js", "banda.js", "valleys.js", "settlements.js")


DETAIL_ELEVATION = ("expanded-elevation.js", "detail-elevation.js", "gongga-group-elevation.js",
                    "travel-group-elevation.js", "jiuzhai-detail.js", "genie-south.js") + EXTRA_SPATIAL_LAYERS
DETAIL_IMAGERY = ("expanded-satellite.js", "detail-satellite.js", "gongga-group-satellite.js",
                  "travel-group-satellite.js", "jiuzhai-detail.js", "genie-south.js") + EXTRA_SPATIAL_LAYERS


def streaming_assets(destination):
    """Separate the regional overview from layers needed only after navigation."""
    specifications = (
        ("data/terrain", ("elevation.js",) + DETAIL_ELEVATION, "height"),
        ("data/imagery", ("satellite.js",) + DETAIL_IMAGERY, "image"),
    )
    files, bundles = {}, {}
    light_file = PROJECT / "data/terrain/relief-light.js"
    light_declaration, light_source = light_file.read_text(encoding="utf-8").split("=", maxsplit=1)
    light = json.loads(light_source.strip().removesuffix(";"))
    for directory, filenames, field in specifications:
        for filename in filenames:
            path = PROJECT / directory / filename
            declaration, expression = path.read_text(encoding="utf-8").split("=", maxsplit=1)
            entries = json.loads(expression.strip().removesuffix(";"))
            files[path] = (declaration, entries)
            for name, entry in entries.items():
                if name.startswith(("close-", "core-")) or (field == "image" and name in {"overview-context", "regional"}):
                    bundles.setdefault(name, {})[field] = entry.pop(field)
                elif field == "height" and name in light and name != "regional":
                    bundles[name] = {"height": entry.pop("height"), "light": light.pop(name)}

    # Keep the intermediate DEM in the existing close-up request. The overview
    # and the HD cores do not need a second copy of these grids.
    rim_file = PROJECT / "data/terrain/satellite-rims.js"
    rims = json.loads(rim_file.read_text().split("=", 1)[1].strip().removesuffix(";"))
    image_file = PROJECT / "data/imagery/satellite-rims.js"
    outer_images = json.loads(image_file.read_text().split("=", 1)[1].strip().removesuffix(";"))
    if not outer_images.keys() <= rims.keys() <= bundles.keys():
        raise ValueError("Unmapped satellite terrain")
    assets = destination / "tiles"
    assets.mkdir(parents=True, exist_ok=True)
    locations, sizes = {}, {}
    for name, fields in bundles.items():
        if name in {"overview-context", "regional"}:
            required = {"image"}
        elif name.startswith(("close-", "core-")):
            required = {"height", "image"}
        else:
            required = {"height", "light"}
        if set(fields) != required:
            raise ValueError(f"Incomplete streaming bundle: {name}")
        if name in rims:
            fields["rim"] = rims[name]
        if name in outer_images:
            fields["rimImage"] = outer_images[name]
        payload = json.dumps(fields, separators=(",", ":")).encode()
        version = hashlib.sha256(payload).hexdigest()[:12]
        filename = f"{name}-{version}.json"
        (assets / filename).write_bytes(payload)
        locations[name] = "tiles/" + filename
        sizes[name] = len(payload)

    overrides = {
        rim_file: "const satelliteRims={};",
        image_file: "const rimImagery={};",
        light_file: light_declaration + "=" + json.dumps(light, separators=(",", ":")) + ";\n"
    }
    # Reuse the original WebP for the reading panel without fetching a terrain bundle.
    overrides[SATELLITE_PLATES] = satellite_plate_runtime(destination, bundles)
    for path, (declaration, entries) in files.items():
        for name, entry in entries.items():
            photo_basemap = name in {"overview-context", "regional"}
            if name in locations and (path.parent.name == "imagery") == photo_basemap:
                entry["bundle"] = locations[name]
                entry["bytes"] = sizes[name]
        overrides[path] = declaration + "=" + json.dumps(entries, ensure_ascii=False, separators=(",", ":")) + ";\n"
    return overrides, locations


def include_preview(page, destination=None):
    # The checked-in PNG fallback keeps builds independent of an SVG rasterizer.
    for ext, mime in (("png", "image/png"), ("svg", "image/svg+xml")):
        icon = (PROJECT / f"src/illustrations/favicon.{ext}").read_bytes()
        href = (asset(destination, "favicon", ext, icon) if destination else
                f"data:{mime};base64," + b64encode(icon).decode("ascii"))
        page = page.replace(f"__ATLAS_ICON_{ext.upper()}__", href)

    shade = (PROJECT / "data/terrain/atlas-shade.webp").read_bytes()
    url = (asset(destination, "atlas-shade", "webp", shade) if destination else
           "data:image/webp;base64," + b64encode(shade).decode("ascii"))
    page = page.replace("__ATLAS_SHADE__", url)

    national = (PROJECT / "data/terrain/national-view.bin").read_bytes()
    source = (asset(destination, "national-view", "bin", national) if destination else
              "data:application/octet-stream;base64," + b64encode(national).decode("ascii"))
    page = page.replace("__ATLAS_NATIONAL__", source)
    page = page.replace("__ATLAS_NATIONAL_BYTES__", str(len(national)))
    page = page.replace("__ATLAS_SHADE_BYTES__", str(len(shade)))

    marker = "<!-- @web-atlas-preview -->"
    if marker not in page:
        raise ValueError("Cannot locate the atlas startup preview")
    encoded = b64encode((PROJECT / "src/preview-overview.webp").read_bytes()).decode("ascii")
    return page.replace(marker, '<img class="atlas-startup-image" alt="横断山脉地形总览预览" '
                        f'width="440" height="440" src="data:image/webp;base64,{encoded}">')


def streaming_page(destination):
    overrides, locations = streaming_assets(destination)
    overrides[PHOTO_SCRIPT] = landmark_photo_runtime(destination)
    vendor = PROJECT / "vendor/three-runtime.js"
    app = PROJECT / "src/atlas.js"
    page = expand(ENTRY, overrides={vendor: "__ATLAS_WEB_VENDOR__", app: "__ATLAS_WEB_APP__"})
    # The first style is the interactive atlas. The cover styles stay inline.
    before, css = page.split("<style>", 1)
    css, after = css.split("</style>", 1)
    page = before + '<style id="ha-atlas-style"></style>' + after
    # Use the same reader-facing credits as in the offline page.
    for source in ("data/imagery/satellite-rims.json", "content/external-landmark-photos.js", "content/column-photo-links.js"):
        overrides[PROJECT / source] = expand(PROJECT / source)
    files = {PROJECT / "data/terrain" / name: ("bundle", "bytes") for name in DETAIL_ELEVATION}
    files[PHOTO_SCRIPT] = ("src",)
    pack = overview_pack(destination, overrides, css,
                         [PROJECT / "data/imagery" / file for file in DETAIL_IMAGERY], files)
    overrides[PROJECT / "data/imagery/photographs.js"] = story_photographs(destination)
    executable = (expand(vendor) + ";\n" + expand(app, overrides=overrides)).encode("utf-8")
    digest = hashlib.sha256(executable).hexdigest()[:12]
    filename = f"atlas-{digest}.js"
    (destination / "tiles" / filename).write_bytes(executable)

    place_index = json.loads((PROJECT / "data/terrain/closeup-index.js").read_text().split("=", 1)[1].strip().removesuffix(";"))
    targets = {place: locations[tile] for place, tile in place_index.items()}
    observations = json.loads((PROJECT / "content/viewpoint-relations.js").read_text().split("=", 1)[1].strip().removesuffix(";"))
    targets.update({place: locations[view["area"]] for place, view in observations.items()})
    def groups_file(name):
        source = (PROJECT / "content" / name).read_text()
        return json.loads(source.split("=", 1)[1].strip().removesuffix(";"))

    groups = {**groups_file("travel-groups.js"), **groups_file("other-peak-groups.js"),
              "gongga": groups_file("gongga-group.js")}
    group_areas = {"yala": "close-yala", **{key: group["area"] for key, group in groups.items()}}
    # Match groupDetailArea on direct #group=…&member=…&detail=1 loads.
    for key, group in groups.items():
        for member in group["members"]:
            area = member.get("area")
            if not area and not member.get("target"):
                area = place_index.get(member.get("place"))
            if area and area != group["area"]:
                group_areas[key + "/" + member["id"]] = area
    group_tiles = {key: locations[area] for key, area in group_areas.items()}
    # Share long hashed URLs across places and groups in the same valley.
    urls = list(dict.fromkeys([*targets.values(), *group_tiles.values()]))
    indices = {url: number for number, url in enumerate(urls)}
    def links(routes):
        return json.dumps({key: indices[url] for key, url in routes.items()}, separators=(",", ":"))
    startup = ((PROJECT / "src/startup-network.js").read_text()
               .replace("ATLAS_OVERVIEW_PACK", json.dumps(pack, separators=(",", ":")))
               .replace("ATLAS_LAYER_URLS", json.dumps(urls, separators=(",", ":")))
               .replace("ATLAS_CLOSEUP_LINKS", links(targets))
               .replace("ATLAS_GROUP_LINKS", links(group_tiles)))
    startup = "<script>" + startup + "</script>"
    pair = r"<script>__ATLAS_WEB_VENDOR__</script>\s*<script>__ATLAS_WEB_APP__</script>"
    page, substitutions = re.subn(pair, f'<script defer src="tiles/{filename}"></script>', page)
    if substitutions != 1:
        raise ValueError("Cannot locate the atlas entry scripts")
    # The HTML shell and interactive runtime start downloading in parallel.
    preload = f'<link rel="preload" as="script" href="tiles/{filename}">'
    page = page.replace("</title></head>", "</title>" + preload + startup + "</head>", 1)
    return include_preview(page, destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--streaming", action="store_true", help="Build a web version with load-on-demand local layers.")
    args = parser.parse_args()
    check_materials()
    check_replacements()
    output = args.output or (PROJECT / "dist/web/index.html" if args.streaming else OUTPUT)
    output.parent.mkdir(parents=True, exist_ok=True)
    result = streaming_page(output.parent) if args.streaming else include_preview(expand(ENTRY, overrides={PHOTO_SCRIPT: landmark_photo_runtime()}))
    output.write_bytes(result.encode("utf-8"))
    # Keep the art review separate. The production atlas never requests these files.
    if args.streaming:
        review = output.parent / "v012"
        review.mkdir(exist_ok=True)
        for name in ("index.html", "review.js", "edition.js", "themes.css"):
            source = PROJECT / "design" / "v012" / name
            target = review / name
            if source.resolve() != target.resolve():
                target.write_bytes(source.read_bytes())
    print(output)


if __name__ == "__main__":
    main()
