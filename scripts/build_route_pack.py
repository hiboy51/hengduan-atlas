"""Build self-contained atlas route files. Example: python3 scripts/build_route_pack.py lixiao lugu-ring"""
import argparse
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

import build
import material_dates as dates

ROOT = build.PROJECT
TERRAIN = ROOT / "data/terrain"
ANGQU = ROOT / "data/vectors/angqu.js"
IMAGES = ROOT / "data/imagery"
CONTENT = ROOT / "content"
SCOPE = ROOT / "src/route-pack.js"


def encoded(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def declaration(name, data):
    return f"const {name}={encoded(data)};\n"


def local(key):
    return key.startswith(("close-", "core-"))


def subset(data, keys):
    return {key: value for key, value in data.items() if key in keys}


def fingerprint():
    """Abort before installation if a concurrent edit changed an input."""
    files = {p for folder in ("src", "content", "vendor", "data", "docs/audit-west", "docs/material-review")
             for p in (ROOT / folder).rglob("*") if p.is_file() and not p.name.startswith(".")
             and "__pycache__" not in p.parts}
    files.update(ROOT / "scripts" / name for name in (
        "build.py", "material_dates.py", "material_replacements.py", "build_route_pack.py",
        "route-pack-data.cjs", "seasonal.py", "overview_pack.py"))
    files.add(ROOT / "docs/LICENSE-tianditu-pack.txt")
    digest = sha256()
    for path in sorted(files):
        digest.update(path.relative_to(ROOT).as_posix().encode() + b"\0" + sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def runtime_data(path):
    # Keep the shared offline build's public credits and omit the same audit-only fields.
    return json.loads(build.expand(path).split("=", 1)[1].strip().removesuffix(";"))


class Resources:
    def __init__(self):
        self.angqu = dates.read_literal(ANGQU)
        self.index = dates.read_literal(TERRAIN / "closeup-index.js")
        self.extra = dates.read_literal(CONTENT / "extra-landmarks.js")
        self.travel = dates.read_literal(CONTENT / "travel-groups.js")
        # Use the full edition's checked crops, dates and reader credits.
        self.plates = runtime_data(CONTENT / "satellite-plates.js")
        self.photos = json.loads(build.PHOTO_MANIFEST.read_text())
        self.external = runtime_data(CONTENT / "external-landmark-photos.js")
        self.illustrations = runtime_data(CONTENT / "column-photo-links.js")
        self.rim_credits = runtime_data(IMAGES / "satellite-rims.json")
        self.rim_terrain = dates.read_literal(TERRAIN / "satellite-rims.js")
        self.rim_images = dates.read_literal(IMAGES / "satellite-rims.js")
        self.files, self.dem, self.images = {}, {}, {}
        for directory, names, destination in (
            (TERRAIN, ("elevation.js", "expanded-elevation.js", "detail-elevation.js",
                       "gongga-group-elevation.js", "travel-group-elevation.js", "jiuzhai-detail.js",
                       "genie-south.js") + build.EXTRA_SPATIAL_LAYERS, self.dem),
            (IMAGES, ("satellite.js",) + build.DETAIL_IMAGERY, self.images),
        ):
            for filename in names:
                path = directory / filename
                title, raw = path.read_text().split("=", 1)
                records = json.loads(raw.strip().removesuffix(";"))
                self.files[path] = (title.strip(), records)
                destination.update(records)
        # Reuse the source audit's exact image selection for articles and chapters.
        tiles = {label.split("/")[1]: label for label, _ in dates.satellite_records() if not label.startswith("rim/")}
        self.slots = list(dates.media_uses(dict(dates.photo_records()), tiles))
        source = (ROOT / "src/explore.js").read_text()
        covers = re.search(r"\bconst\s+exploreCovers\s*=\s*(\{[^{}]*\})", source)
        if not covers:
            raise ValueError("Cannot identify exploration covers")
        self.common = set(dates.static_object(covers[1]).values())
        # The river chapter reuses the two existing river plates and a story photo.
        self.common.update(("bing", "yangtze-first-bend"))

    def plate(self, key):
        item = self.plates[key]
        if not item.get("src") and not self.images.get(item.get("tile"), {}).get("image"):
            raise ValueError(f"Missing illustration for {key}")
        return item

    def media(self, points, articles, reaches):
        photos = (points | {id + "-view" for id in points}) & self.photos.keys()
        photos.update(self.common & self.photos.keys())
        plates = (self.common - photos) & self.plates.keys()
        for position, record in self.slots:
            if position.startswith("chapter/overview/reach/") and position.split("/")[3] not in reaches:
                continue
            kind, key, *_ = position.split("/")
            if kind != "chapter" and not (kind in ("cover", "article") and key in articles):
                continue
            if "/satellite/" in position:
                plates.add(position.split("/satellite/", 1)[1].split("/")[0])
            elif record.startswith("landmark/"):
                photos.add(record.split("/", 1)[1])
        records = {}
        for key in sorted(photos):
            payload = (IMAGES / "landmark-photos" / (key + ".webp")).read_bytes()
            records[key] = {**self.photos[key], "src": "data:image/webp;base64," + b64encode(payload).decode()}
        return records, {k: self.plate(k) for k in sorted(plates)}

    def scene(self, area, core=None):
        for key in filter(None, (area, core)):
            if not (self.dem.get(key, {}).get("height") and self.images.get(key, {}).get("image")):
                raise ValueError(f"Incomplete satellite layer {key}")
            if self.dem[key].get("bounds") != self.images[key].get("bounds"):
                raise ValueError(f"Terrain and imagery bounds differ for {key}")
        if core and self.dem[core].get("parent") != area:
            raise ValueError(f"Invalid parent {area} for {core}")
        image = self.images[core or area]
        return dict(area=area, core=core, date=image.get("acquired"), source=image["source"],
                    imageStep=image["step"], terrainStep=self.dem[core or area]["step"])

    def scenes(self, plan):
        layers, targets, groups = set(), {}, {}
        def scene(area, core=None):
            layers.add(area)
            if core:
                layers.add(core)
            return self.scene(area, core)

        for key in plan["places"]:
            place = self.extra.get(key, {})
            core = "core-" + (place.get("sharedCore") or key)
            target = scene(self.index[key], core)
            view = plan["views"].get(key)
            if view:
                target["view"] = scene(view["area"], view.get("core"))
                if view.get("stationArea"):
                    scene(view["stationArea"])
                    target["view"]["station"] = view["stationArea"]
            targets[key] = target
        for key, group in plan["groups"].items():
            data = scene(group["area"], group.get("overviewCore"))
            data["members"] = {}
            for member in group["members"]:
                mid, place = member["id"], member.get("place")
                # Same parent as groupDetailArea. A sightline, unlike a
                # standalone subject, is framed in the group's landscape.
                parent = self.index[place] if place and not member.get("target") else group["area"]
                area = member.get("area") or parent
                candidate = targets[place]["core"] if place else "core-" + mid
                core = candidate if self.dem.get(candidate, {}).get("parent") == area else None
                data["members"][mid] = dict(place=place, target=member.get("target"), **scene(area, core))
            groups[key] = data
        return layers, targets, groups

    def render(self, plan):
        places = set(plan["places"])
        points = places | set(plan["members"])
        links = plan["links"]
        articles = {a["id"]: topic for topic, section in plan["library"].items() for a in section["articles"]}
        photos, plates = self.media(points, articles, {reach["from"] for reach in plan["reaches"]})
        layers, targets, groups = self.scenes(plan)
        plate_tiles = {plate["tile"] for plate in plates.values() if "tile" in plate}
        scope_id = [plan["key"], sorted(places), sorted(groups), sorted(articles), sorted(layers)]
        scope = {"key": plan["key"], "title": plan["title"],
                 "version": sha256(encoded(scope_id).encode()).hexdigest()[:16],
                 "groups": list(groups), "aliases": plan["aliases"],
                 "pins": [id for id in plan["stops"] if id in places][:4]}
        compare = any("angquFigure" in a for topic in plan["library"].values() for a in topic["articles"])
        overrides = {
            ANGQU: declaration("angquLines", self.angqu if compare else {}),
            SCOPE: declaration("routePack", scope),
            TERRAIN / "closeup-index.js": declaration("closeupForPlace", subset(self.index, places)),
            TERRAIN / "satellite-rims.js": declaration("satelliteRims", subset(self.rim_terrain, layers)),
            IMAGES / "satellite-rims.js": declaration("rimImagery", subset(self.rim_images, layers)),
            IMAGES / "satellite-rims.json": declaration("rimCredits", subset(self.rim_credits, layers)),
            build.PHOTO_SCRIPT: declaration("landmarkPhotographs", photos),
            CONTENT / "external-landmark-photos.js": declaration(
                "landmarkExternalPhotos", subset(self.external, points | set(plan["references"]))),
            CONTENT / "column-photo-links.js": declaration("columnPhotoLinks", subset(self.illustrations, articles)),
            CONTENT / "column-library.js": declaration("columnLibrary", plan["library"]),
            CONTENT / "satellite-plates.js": declaration("satellitePlates", plates),
            CONTENT / "river-reaches.js": declaration("riverReaches", plan["reaches"]),
            CONTENT / "travel-groups.js": declaration("travelGroups", subset(plan["groups"], self.travel)),
            ROOT / "src/connections.js": declaration("placeConnections", links) +
                                        declaration("articleObservations", plan["observations"]),
        }
        for path, (declaration_text, records) in self.files.items():
            keep = layers | plate_tiles if path.parent == IMAGES else layers
            retained = {k: v for k, v in records.items() if not local(k) or k in keep}
            overrides[path] = declaration_text + "=" + encoded(retained) + ";\n"
        html = build.include_preview(build.expand(build.ENTRY, overrides=overrides))
        if overrides[SCOPE].strip() not in html:
            raise ValueError("Route scope missing from atlas entry")
        if re.search(r'<(?:script|img)\s+[^>]*?src=["\'](?!data:)', html):
            raise ValueError("Unexpected external resource in offline HTML")
        manifest = {key: plan[key] for key in ("key", "title", "ordinary", "stops", "members", "links",
                                             "observations", "extras", "omitted", "aliases", "reaches")}
        manifest.update(targets=targets, groups=groups, articles=articles, layers=sorted(layers),
                        readingOnly=sorted(plate_tiles - layers), photos=sorted(photos), plates=sorted(plates),
                        rimImages=sorted(layers & self.rim_images.keys()), rimHeights=sorted(layers & self.rim_terrain.keys()))
        return html.encode(), manifest


def route_index(records, with_links):
    title = "沿途扩展版" if with_links else "随行版"
    lines = [f"# 穿行横断 · {title}", "",
             "选一条路线，带走对应的 HTML 文件。断网后用浏览器打开，地图、专栏和图集里的照片都在文件中。原帖和资料出处需要联网。", ""]
    if with_links:
        lines += ["从沿途地标出发，还可以再走一步，看相连的地点和河段。", ""]
    lines += ["| 路线 | 目录项 | 专栏 | 文件大小 |", "| --- | ---: | ---: | ---: |"]
    for r in records:
        title = r["title"].replace("|", r"\|")
        lines.append(f'| [{title}]({r["key"]}.html) | {len(r["stops"])} | {len(r["articles"])} | {r["bytes"] / 1048576:.1f} MiB |')
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("routes", nargs="*", help="Route keys from --list")
    parser.add_argument("--list", action="store_true", help="List available route keys and titles")
    parser.add_argument("--all", action="store_true", help="Include all journeys and thematic trails")
    parser.add_argument("--with-links", action="store_true", help="Also embed one hop from route landmarks")
    parser.add_argument("--check", action="store_true", help="Measure and verify in memory only")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "dist/routes")
    args = parser.parse_args()
    source = fingerprint()
    cmd = ["node", str(ROOT / "scripts/route-pack-data.cjs")]
    if args.with_links:
        cmd.append("--with-links")
    plans = {p["key"]: p for p in json.loads(subprocess.check_output(cmd))}
    if args.list:
        for key, p in plans.items():
            print(key, p["title"], len(p["stops"]))
        return
    if bool(args.routes) == args.all:
        parser.error("Specify route keys or --all")
    keys = list(plans) if args.all else list(dict.fromkeys(args.routes))
    for key in keys:
        if key not in plans or not re.fullmatch("[a-z0-9-]+", key) or key == "index":
            parser.error("Invalid route key " + key)
    build.check_materials()
    build.check_replacements()
    resources = Resources()

    def generate(directory):
        records = []
        for key in keys:
            raw, record = resources.render(plans[key])
            digest = sha256(raw).hexdigest()
            record.update(bytes=len(raw), sha256=digest, inputSha256=source, withLinks=args.with_links)
            if directory:
                records.append(record)
                (directory / (key + ".html")).write_bytes(raw)
                (directory / (key + ".json")).write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
            print(key, len(raw), digest, len(record["layers"]), len(record["articles"]), flush=True)
        if args.all and directory:
            (directory / "README.md").write_text(route_index(records, args.with_links))
        if source != fingerprint():
            raise RuntimeError("Atlas inputs changed during this build. No route files installed.")

    if args.check:
        generate(None)
        return
    args.output_dir.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output_dir) as tmp:
        staging = Path(tmp)
        generate(staging)
        for path in staging.iterdir():
            path.replace(args.output_dir / path.name)


if __name__ == "__main__":
    main()
