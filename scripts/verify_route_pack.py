"""Check the selected offline files against their actual map and article sources."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess

import build_route_pack as pack


def subset(source, keys):
    return {k: source[k] for k in keys}


def verify(key, plan, folder, resources, inputs, with_links):
    file = folder / (key + ".html")
    meta = json.loads(file.with_suffix(".json").read_text())
    raw = file.read_bytes()
    if meta["key"] != key or meta["inputSha256"] != inputs or meta["withLinks"] is not with_links:
        raise ValueError(f"Stale or different itinerary for {file}")
    if len(raw) != meta["bytes"] or hashlib.sha256(raw).hexdigest() != meta["sha256"]:
        raise ValueError(f"Wrong size or digest for {file}")
    html = raw.decode()

    def declaration(name):
        marker = "const " + name + "="
        if html.count(marker) != 1:
            raise ValueError(f"Missing or duplicated {name} in {file}")
        return json.JSONDecoder().raw_decode(html, html.index(marker) + len(marker))[0]

    def same(label, actual, expected):
        if actual != expected:
            raise ValueError(f"{file} differs from the catalogue at {label}")

    for name in ("title", "stops", "aliases", "members", "extras", "omitted", "observations", "links", "reaches"):
        same(name, meta[name], plan[name])
    if meta["ordinary"] is not plan["ordinary"]:
        raise ValueError(f"Wrong route category for {file}")
    scope = declaration("routePack")
    same("route", [scope["key"], scope["title"]], [key, plan["title"]])
    same("group list", scope["groups"], list(plan["groups"]))
    same("travel groups", declaration("travelGroups"), pack.subset(plan["groups"], resources.travel))
    same("legacy group links", scope["aliases"], plan["aliases"])
    places, members = set(plan["places"]), set(plan["members"])
    same("route pins", scope["pins"], [stop for stop in plan["stops"] if stop in places][:4])
    points = places | members
    groups = {"group:" + group for group in plan["groups"]}
    if set(meta["stops"]) - points - groups or len(set(meta["stops"])) != len(meta["stops"]):
        raise ValueError(f"Unreachable or duplicate stop in {file}")
    same("target list", set(meta["targets"]), places)
    same("group metadata", set(meta["groups"]), set(plan["groups"]))
    same("closeups", declaration("closeupForPlace"), subset(resources.index, places))
    layers = set()

    def scene(area, core=None):
        # Derive the displayed credit and sampling intervals directly from
        # the original tiles, independently of the builder's scene records.
        tile = core or area
        image, terrain = resources.images[tile], resources.dem[tile]
        if core:
            same(core + " parent", terrain["parent"], area)
        same(tile + " bounds", image["bounds"], terrain["bounds"])
        layers.add(area)
        layers.add(tile)
        return {"area": area, "core": core, "date": image.get("acquired"), "source": image["source"],
                "imageStep": image["step"], "terrainStep": terrain["step"]}

    for place, data in meta["targets"].items():
        expected = "core-" + (resources.extra.get(place, {}).get("sharedCore") or place)
        if data["core"] != expected or data["area"] != resources.index[place]:
            raise ValueError(f"Wrong core for {place} in {file}")
        target = scene(resources.index[place], expected)
        view = plan["views"].get(place)
        if view:
            # Distant mountains use a named target, bends use a map coordinate.
            valid = (view["target"] in points if view.get("target")
                     else view.get("subject") and len(view.get("point", [])) == 2)
            if not valid:
                raise ValueError(f"Missing sightline target of {place} in {file}")
            target["view"] = scene(view["area"], view.get("core"))
            if view.get("stationArea"):
                layers.add(view["stationArea"])
                target["view"]["station"] = view["stationArea"]
        same(place + " scene", data, target)
    for name, group in plan["groups"].items():
        overview = scene(group["area"], group.get("overviewCore"))
        overview["members"] = {}
        for member in group["members"]:
            station = member.get("place") or member["id"]
            if station not in points:
                raise ValueError(f"Missing member {station} of {name} in {file}")
            parent = resources.index.get(member.get("place")) if not member.get("target") else None
            area = member.get("area") or parent or group["area"]
            shared = resources.extra.get(member.get("place"), {}).get("sharedCore")
            candidate = "core-" + (shared or station)
            core = candidate if resources.dem.get(candidate, {}).get("parent") == area else None
            overview["members"][member["id"]] = {
                "place": member.get("place"), "target": member.get("target"), **scene(area, core)}
        same(name + " group scene", meta["groups"][name], overview)
    same("scene coverage", meta["layers"], sorted(layers))
    same("rim image index", meta["rimImages"], sorted(layers & resources.rim_images.keys()))
    same("rim elevation index", meta["rimHeights"], sorted(layers & resources.rim_terrain.keys()))
    same("rim imagery", declaration("rimImagery"), pack.subset(resources.rim_images, layers))
    same("rim elevations", declaration("satelliteRims"), pack.subset(resources.rim_terrain, layers))
    same("rim credits", declaration("rimCredits"), pack.subset(resources.rim_credits, layers))
    same("library", declaration("columnLibrary"), plan["library"])
    same("places", declaration("placeConnections"), plan["links"])
    same("map observations", declaration("articleObservations"), plan["observations"])
    same("reaches", declaration("riverReaches"), plan["reaches"])
    articles = {article["id"]: topic for topic, column in plan["library"].items() for article in column["articles"]}
    same("articles", meta["articles"], articles)
    for origin, links in plan["links"].items():
        if origin not in points or any(target not in points for target, *_ in links):
            raise ValueError(f"Broken connections at {origin} in {file}")
    for article, observations in plan["observations"].items():
        if article not in articles or any(target not in points for target, *_ in observations.values()):
            raise ValueError(f"Broken observations at {article} in {file}")
    same("external photographs", declaration("landmarkExternalPhotos"),
         pack.subset(resources.external, points | set(plan["references"])))
    same("illustration links", declaration("columnPhotoLinks"), pack.subset(resources.illustrations, articles))
    photos = declaration("landmarkPhotographs")
    plates = declaration("satellitePlates")
    same("photo index", meta["photos"], sorted(photos))
    same("plate index", meta["plates"], sorted(plates))
    same("map illustrations", plates, subset(resources.plates, plates))
    for name, info in photos.items():
        src = info.pop("src")
        same(name + " credit", info, resources.photos[name])
        image = base64.b64decode(src.removeprefix("data:image/webp;base64,"), validate=True)
        same(name + " pixels", image, (pack.IMAGES / "landmark-photos" / (name + ".webp")).read_bytes())
    for name in points:
        for slot in (name, name + "-view"):
            if slot in resources.photos and slot not in photos:
                raise ValueError(f"Missing station photo {slot} in {file}")
    expected_lines = {}
    for column in plan["library"].values():
        for article in column["articles"]:
            if "angquFigure" in article:
                expected_lines = resources.angqu
                if any(row[0] not in places for row in article["angquFigure"]["stations"]):
                    raise ValueError(f"Missing comparison point at {article['id']} in {file}")
            if "fieldProfile" in article:
                summit = article["fieldProfile"]["key"]
                profiles = declaration("sightProfiles")
                if summit not in points or profiles[summit]["stations"].keys() - places:
                    raise ValueError(f"Missing section profile endpoints for {article['id']} in {file}")
            for section, image in article.get("fieldPhotos", {}).items():
                for slot in ("earlier", "key", "satellite", "compare"):
                    if slot in image and image[slot] not in (plates if slot in ("satellite", "compare") else photos):
                        raise ValueError(f"Missing {slot} image at {article['id']} §{section} in {file}")
    same("road and river diagram", declaration("angquLines"), expected_lines)
    reading_only = {p["tile"] for p in plates.values() if "tile" in p} - layers
    same("plate tiles", meta["readingOnly"], sorted(reading_only))
    count = 0
    for path, (prefix, source) in resources.files.items():
        keep = layers | reading_only if path.parent == pack.IMAGES else layers
        expected = {k: v for k, v in source.items() if not pack.local(k) or k in keep}
        same(path.name, declaration(prefix.split()[1]), expected)
        count += len(expected)
    print(key, len(raw), "bytes", count, "map records", len(photos), "photos", len(plates), "plates",
          meta["sha256"][:16], flush=True)
    return meta


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("routes", nargs="*")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--with-links", action="store_true")
    parser.add_argument("--dir", type=Path, default=pack.ROOT / "dist/routes")
    args = parser.parse_args()
    if bool(args.routes) == args.all:
        parser.error("Specify route keys or --all")
    if len(set(args.routes)) != len(args.routes):
        parser.error("Duplicate route key")
    pack.build.check_materials()
    pack.build.check_replacements()
    inputs = pack.fingerprint()
    command = ["node", str(pack.ROOT / "scripts/route-pack-data.cjs")]
    if args.with_links:
        command.append("--with-links")
    catalogue = json.loads(subprocess.check_output(command))
    plans = {item["key"]: item for item in catalogue}
    if not plans or len(plans) != len(catalogue):
        raise ValueError("Empty or duplicate route catalogue")
    if args.all:
        expected = {key + ext for key in plans for ext in (".html", ".json")}
        actual = {p.name for p in args.dir.iterdir() if p.suffix.lower() in (".html", ".json")}
        if actual != expected:
            raise ValueError(f"Missing route files {sorted(expected - actual)}, extra {sorted(actual - expected)}")
    resources = pack.Resources()
    records = []
    for key in plans if args.all else args.routes:
        if key not in plans:
            parser.error(f"Unknown route {key}")
        records.append(verify(key, plans[key], args.dir, resources, inputs, args.with_links))
    if args.all and (args.dir / "README.md").read_text() != pack.route_index(records, args.with_links):
        raise ValueError("Mismatched route index")
    if inputs != pack.fingerprint():
        raise RuntimeError("Atlas inputs changed during verification.")


if __name__ == "__main__":
    main()
