"""Rebuild or check the road / river comparison in the G214 article.

--source DIR accepts the g214.json, wj.json and major.json OSM responses
described in network.raw of the review ledger. No download or GIS dependency.
The ledger records the ordered ways and the vertex at each stop. Follow the
shared junctions, never a straight chord between villages or a routing API.
"""
import argparse
from hashlib import sha256
import json
from math import hypot
from pathlib import Path

from build_landmark_elevations import literal, waypoint_positions
from build_lixiao_road import metres, project

ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / "docs/material-review/upper-valleys-20261227.json"
OUTPUT = ROOT / "data/vectors/angqu.js"


def simplify(line):
    # 155 m is half a unit in the 340-wide figure. Preserve every station.
    if len(line) <= 2:
        return line
    error, pivot = max((project(p, line[0], line[-1])[0], i)
                       for i, p in enumerate(line[1:-1], 1))
    if error <= 155:
        return [line[0], line[-1]]
    return simplify(line[:pivot+1])[:-1] + simplify(line[pivot:])


def extract(folder, network):
    ways, points = {}, {}
    for name in ("wj", "g214", "major"):
        data = (folder / (name + ".json")).read_bytes()
        if sha256(data).hexdigest() != network["raw"][name]["sha256"]:
            raise ValueError("Review changes in the OSM extract " + name)
        for item in json.loads(data)["elements"]:
            if item["type"] == "node":
                points[item["id"]] = [item["lon"], item["lat"]]
            if item["type"] == "way":
                ways[item["id"]] = item
                for node, pt in zip(item["nodes"], item.get("geometry", [])):
                    points[node] = [pt["lon"], pt["lat"]]

    result = {}
    for kind in ("road", "river"):
        line = []
        for step in network[kind]["steps"]:
            if step["orig"] == "nangqen" or step["destination"] == "qamdo-town":
                continue
            links = [ways[i]["nodes"] for i in step["ways"]]
            stops = [step["startNode"]]
            for first, second in zip(links, links[1:]):
                junction, = set(first).intersection(second)
                stops.append(junction)
            stops.append(step["endNode"])
            section = [points[stops[0]]]
            for way, start, end in zip(links, stops, stops[1:]):
                i, j = way.index(start), way.index(end)
                if i == j or (kind == "river" and i > j):
                    raise ValueError(f"Incorrect {kind} direction between {start} and {end}")
                direction = 1 if i < j else -1
                section.extend(points[way[k]] for k in range(i+direction, j+direction, direction))
            if line and line[-1] != section[0]:
                raise ValueError(f"Gap at {step['orig']}")
            line = line[:-1] + simplify(section)
        result[kind] = line
    return result


def check_angqu(lines, points):
    for kind, order in [
        ("road", "jiasangka jiduo riwoche daritong sangduo zhaxigong jialin eluozhen"),
        ("river", "jiasangka jialin eluozhen"),
    ]:
        line = lines[kind]
        edges = list(zip(line, line[1:]))
        limit = 5000 if kind == "road" else 3000
        if not edges or any(not 0 < hypot(*metres(a, b)) <= limit for a, b in edges):
            raise ValueError(f"Missing or discontinuous {kind} in G214 diagram")
        last = -1
        for key in order.split():
            distance, pos = min((dist, i+t) for i, (a, b) in enumerate(edges)
                                for dist, t in [project(points[key], a, b)])
            if (distance > (250 if kind == "road" else 400) or pos <= last
                    or key == "jiasangka" and pos != 0
                    or key == "eluozhen" and pos != len(edges)):
                raise ValueError(f"Review {key} on {kind} at vertex {pos} with offset {distance:.1f} m")
            last = pos
    # Validate the split as well as both endpoints. The road reaches a different
    # valley at Riwoche and Sangduo while the Angqu stays to the northeast.
    edges = list(zip(lines["river"], lines["river"][1:]))
    for key in ("riwoche", "sangduo"):
        if min(project(points[key], a, b)[0] for a, b in edges) < 30000:
            raise ValueError(f"Recheck the river course near {key}")
    expected = json.loads(LEDGER.read_text())["figure"]["sha256"]
    if sha256(json.dumps(lines, separators=(",", ":")).encode()).hexdigest() != expected:
        raise ValueError("The road or river differs from the reviewed WGS84 trace")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if not args.source and not args.check:
        parser.error("--source DIR required to rebuild")
    if args.source:
        lines = extract(args.source, json.loads(LEDGER.read_text())["network"])
    else:
        lines = literal("data/vectors/angqu.js")
    check_angqu(lines, waypoint_positions())
    body = json.dumps(lines, separators=(",", ":"))
    output = ("// © OpenStreetMap contributors (ODbL 1.0), 2026-12-27. WGS84. See build_angqu_figure.py.\n"
              f"const angquLines={body};\n")
    if args.check:
        if output != OUTPUT.read_text():
            raise ValueError("G214 figure differs from the reviewed traces")
    else:
        OUTPUT.write_text(output)
    print(f"Angqu figure: {len(lines['road'])} road and {len(lines['river'])} river vertices.")


if __name__ == "__main__":
    main()
