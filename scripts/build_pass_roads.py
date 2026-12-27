"""Prepare the three surface-road overlays from OpenStreetMap v0.6 map JSON.

Save https://api.openstreetmap.org/api/0.6/map.json?bbox=... as qe.json,
bm.json and dl.json in one directory, with the extents in BOXES below.
Run python3 scripts/build_pass_roads.py DIR to build or append --check to
compare. With --check alone, verify the bundled vectors offline.
"""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data/vectors/pass-roads.js"
BOXES = {
    "qe": "98.81,31.86,99.063,32.016",
    "bm": "98.96,28.32,99.19,28.46",
    "dl": "98.405,27.669,98.653,27.875",
}
# Each path is (first node, last node, signed OSM ways). A minus sign reverses
# the way. Only the first and last ways may be clipped. The first two paths
# end and start at opposite ends of a tunnel. Never include that way in a path.
ROUTES = {
    "chola-crossing": {
        "source": "qe", "ref": "G317", "tunnel": 497399439,
        "pins": ("chola-east", "chola-west"), "pass": "chola-old-pass",
        "area": "close-chola-old-pass",
        "bounds": [98.86083333333333, 31.886111111111113, 98.98805555555556, 31.99388888888889],
        "paths": [
            (298214536, 4889633971, [-530918075, 497399438, 530918227, 530918226]),
            (4889633973, 298212933, [27179057]),
            (298214517, 4889633966, [-530918076, -1413866021, -1413866020]),
        ],
        "keep": {298214517, 4889633966, 4221243007},
    },
    "baima-roads": {
        "source": "bm", "ref": "G214", "tunnel": 740111695,
        "pins": ("baima1-se", "baima1-nw"), "pass": "baima-pass",
        "area": "close-baima-pass",
        "bounds": [98.9187103, 28.3069436, 99.0922897, 28.4596564],
        "paths": [
            (6504680643, 6504680660, [-692846658, -1069022396, -1069022397]),
            (3295424450, 2607486852, [-291923071, -363622192]),
            (224492754, 2607486835, [-444602832, -1069022438, -26339866]),
        ],
        "keep": {2607486835, 224461553},
    },
    "dulong-tunnel": {
        "source": "dl", "ref": "G353", "tunnel": 293950003,
        "pins": ("dulong-se", "dulong-nw"),
        "area": "close-dulong-tunnel",
        "bounds": [98.41388888888889, 27.75111111111111, 98.55611111111111, 27.895],
        "paths": [
            (2794526295, 2794526319, [531210381, 1238660629, 1238660630]),
            (2975272803, 2975272808, [1243672696, 1243672697, 293950002]),
        ],
        "keep": set(),
    },
}
# Lock the reviewed linework, including the two outer cuts and the switchbacks.
DIGESTS = {
    "chola-crossing": "a348072e43aead05bbb2dc2ca5b372d23df787378f6e506c91f4cdf421b86dd9",
    "baima-roads": "188a1ddcebcbf33c6376cb719ac496d3c5cf92237ba1e12e5b2ae7b6968d8f42",
    "dulong-tunnel": "511b92c1f02b810c740e3f061512e13cba1270a88b3ae69f6e77bfd081529951",
}


def compact(value):
    return json.dumps(value, separators=(",", ":"))


def metres(a, b):
    return ((b[0] - a[0]) * 111320 * math.cos(math.radians(a[1])),
            (b[1] - a[1]) * 111320)


def simplify(line):
    # Retain only original nodes. Four metres is below half a 10 m image pixel.
    if len(line) <= 2:
        return line
    dx, dy = metres(line[0], line[-1])
    length2 = dx*dx + dy*dy

    def offset(point):
        x, y = metres(line[0], point)
        t = min(1, max(0, (x*dx + y*dy) / length2)) if length2 else 0
        return math.hypot(x - t*dx, y - t*dy)

    error, i = max((offset(p), i) for i, p in enumerate(line[1:-1], 1))
    if error <= 4:
        if length2 <= 170**2:
            return [line[0], line[-1]]
        i = len(line) // 2
    return simplify(line[:i+1])[:-1] + simplify(line[i:])


def extract(response, spec):
    ways = {e["id"]: e for e in response["elements"] if e["type"] == "way"}
    points = {e["id"]: [e["lon"], e["lat"]] for e in response["elements"] if e["type"] == "node"}
    tunnel = ways[spec["tunnel"]]
    first, second = spec["paths"][:2]
    if (tunnel["tags"].get("tunnel") != "yes" or tunnel["tags"].get("ref") != spec["ref"]
            or {tunnel["nodes"][0], tunnel["nodes"][-1]} != {first[1], second[0]}):
        raise ValueError(f"Tunnel changed: {spec['tunnel']}")
    lines = []
    for index, (start, end, refs) in enumerate(spec["paths"]):
        line = []
        previous = start
        for j, ref in enumerate(refs):
            way = ways[abs(ref)]
            tags = way["tags"]
            road = tags.get("ref") if index < 2 else tags.get("old_ref", "").split("（")[0]
            if (road != spec["ref"] or not tags.get("highway")
                    or tags.get("tunnel", "no") != "no" or "construction" in tags
                    or tags["highway"] in {"proposed", "construction"}):
                raise ValueError(f"Review road identity for way {ref}")
            nodes = way["nodes"][::1 if ref > 0 else -1]
            if j == 0:
                nodes = nodes[nodes.index(start):]
            if j == len(refs) - 1:
                nodes = nodes[:nodes.index(end)+1]
            if len(nodes) < 2 or previous != nodes[0]:
                raise ValueError(f"Disconnected road at way {ref}")
            # Keep both ends of every way, including bridges and short links.
            cuts = [0, *(i for i in range(1, len(nodes)-1) if nodes[i] in spec["keep"]), len(nodes)-1]
            for low, high in zip(cuts, cuts[1:]):
                section = simplify([points[n] for n in nodes[low:high+1]])
                line.extend(section[1:] if line else section)
            previous = nodes[-1]
        lines.append(line)
    result = {"approach": lines[:2]}
    if len(lines) == 3:
        result["old"] = lines[2]
    return result


def check_pass_roads(data, coordinates, grids=None):
    if data.keys() != ROUTES.keys():
        raise ValueError("Incorrect crossing groups")
    for group, spec in ROUTES.items():
        row = data[group]
        expected = {"approach", "old"} if "pass" in spec else {"approach"}
        if row.keys() != expected or len(row["approach"]) != 2:
            raise ValueError(f"Incorrect surface lines at {group}")
        west, south, east, north = grids[spec["area"]]["bounds"] if grids is not None else spec["bounds"]
        lines = row["approach"] + ([row["old"]] if "old" in row else [])
        for line in lines:
            if len(line) < 2:
                raise ValueError(f"Missing road at {group}")
            for x, y in line:
                if not (west + .005 < x < east - .005 and south + .005 < y < north - .005):
                    raise ValueError(f"Road outside the inset at {group}")
            if any(not 0 < math.hypot(*metres(a, b)) <= 310 for a, b in zip(line, line[1:])):
                raise ValueError(f"Discontinuous surface at {group}")
        a, b = row["approach"]
        start, end = spec["pins"]
        if a[-1] != coordinates[start] or b[0] != coordinates[end]:
            raise ValueError(f"Incorrect tunnel gap at {group}")
        if "old" in row:
            old = row["old"]
            pin = coordinates[spec["pass"]]
            # The existing Baima pin is rounded to four decimals (~3 m).
            if (not any(math.hypot(*metres(pin, p)) <= 5 for p in old[1:-1])
                    or old[-1] not in b or (group == "chola-crossing" and old[0] not in a)):
                raise ValueError(f"Missing pass or junction at {group}")
        if group == "chola-crossing":
            bridge = [[98.9608921, 31.9120958], [98.9591364, 31.9111911]]
            if not any([p, q] == bridge for p, q in zip(a, a[1:])):
                raise ValueError("Missing G317 bridge")
        if sha256(compact(row).encode()).hexdigest() != DIGESTS[group]:
            raise ValueError(f"Review changed surface geometry at {group}")


def render(data):
    return ("// Surface roads © OpenStreetMap contributors (ODbL 1.0), WGS84.\n"
            "// https://www.openstreetmap.org/copyright\n"
            "const passRoads=" + compact(data) + ";\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("osm", type=Path, nargs="?")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if not args.osm and not args.check:
        parser.error("Pass the directory of OSM extracts to rebuild the roads")
    catalog = (ROOT / "content/extra-landmarks.js").read_text(encoding="utf-8")
    places = json.loads(catalog.split("=", 1)[1].strip().removesuffix(";"))
    points = {key: value["point"] for key, value in places.items()}
    if args.osm:
        data = {key: extract(json.loads((args.osm / (spec["source"] + ".json")).read_text(encoding="utf-8")), spec)
                for key, spec in ROUTES.items()}
    else:
        data = json.loads(OUTPUT.read_text(encoding="utf-8").split("=", 1)[1].strip().removesuffix(";"))
    check_pass_roads(data, points)
    result = render(data)
    if args.check:
        if result != OUTPUT.read_text(encoding="utf-8"):
            raise ValueError("Bundled pass roads are stale")
    else:
        OUTPUT.write_text(result, encoding="utf-8")
    print(f"Checked {len(data)} crossings and six surface approaches, {len(result.encode())} bytes.")


if __name__ == "__main__":
    main()
