"""Reduce a complete OSM G662 route to the two above-ground lines in the atlas.

Save the response to [out:json];relation(18181200);out geom; and pass that
file to this script. No network or geo dependencies are needed for --check.
"""
import argparse
import json
import math
from pathlib import Path

from build_landmark_elevations import literal, waypoint_positions


RELATION, TUNNEL = 18181200, 1206301159
OUTPUT = Path(__file__).resolve().parents[1] / "data/vectors/lixiao.js"


def metres(start, end):
    # Local metric for simplification at 31° N, never used to publish mileage.
    return (end[0] - start[0]) * 95100, (end[1] - start[1]) * 111200


def project(point, start, end):
    a, b = metres(start, end)
    c, d = metres(start, point)
    length2 = a*a + b*b
    t = min(1, max(0, (a*c + b*d) / length2)) if length2 else 0
    return math.hypot(c - a*t, d - b*t), t


def simplify(line):
    if len(line) <= 2:
        # A long straight OSM segment can have no intermediate nodes.
        n = math.ceil(math.hypot(*metres(line[0], line[-1])) / 260)
        if n > 1:
            return [line[0], *[[round(a + (b-a)*i/n, 8) for a, b in zip(*line)] for i in range(1, n)], line[-1]]
        return line
    error, pivot = max((project(p, line[0], line[-1])[0], i)
                       for i, p in enumerate(line[1:-1], 1))
    if error <= 12:
        # Limit the span between terrain samples even on a straight road.
        if math.hypot(*metres(line[0], line[-1])) < 260:
            return [line[0], line[-1]]
        pivot = len(line) // 2
    return simplify(line[:pivot+1])[:-1] + simplify(line[pivot:])


def extract(response, points):
    route, = (e for e in response["elements"] if e["type"] == "relation" and e["id"] == RELATION)
    if route["tags"].get("ref") != "G662" or route["tags"].get("route") != "road":
        raise ValueError("Review changed route identity")
    ways = [(way["ref"], [[p["lon"], p["lat"]] for p in way["geometry"]])
            for way in route["members"] if way["type"] == "way"]
    last = points["erdaoqiao"]
    if last not in (ways[0][1][0], ways[0][1][-1]):
        ways.reverse()
    lines = [[last]]
    for ref, line in ways:
        if line[-1] == last:
            line.reverse()
        if line[0] != last:
            raise ValueError(f"Discontinuous route at way {ref}")
        last = line[-1]
        if ref == TUNNEL:
            if [line[0], last] != [points["lixiao-east"], points["lixiao-west"]]:
                raise ValueError("Tunnel portals changed")
            lines.append([last])
        else:
            lines[-1].extend(line[1:])
    return [simplify(line) for line in lines]


def check_route(lines, points):
    east, west = lines
    for line, start, end in [(east, "erdaoqiao", "lixiao-east"), (west, "lixiao-west", "chenmazi")]:
        if line[0] != points[start] or line[-1] != points[end]:
            raise ValueError(f"Incorrect endpoints: {start}, {end}")
        for a, b in zip(line, line[1:]):
            if not 0 < math.hypot(*metres(a, b)) <= 260:
                raise ValueError(f"Check road sampling between {a} and {b}")
    # Do not project village pins onto an imaginary road across the ridge.
    segments = [(a, b) for line in lines for a, b in zip(line, line[1:])]
    previous, maximum = -1, 0
    members = literal("content/travel-groups.js")["lixiao"]["members"]
    for member in members:
        key = member["place"]
        error, pos = min((dist, i + t + (i >= len(east)-1))
                         for i, (a, b) in enumerate(segments)
                         for dist, t in [project(points[key], a, b)])
        if pos <= previous or error > 160:
            raise ValueError(f"Review road order or pin for {key} ({error:.0f} m from line)")
        previous, maximum = pos, max(maximum, error)
    print(f"G662: {len(east)+len(west)} vertices, {len(members)} stops in order, max offset {maximum:.0f} m.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("osm", type=Path, nargs="?")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    points = waypoint_positions()
    if args.osm is None:
        if not args.check:
            parser.error("Pass the Overpass JSON file to rebuild the road")
        check_route(literal("data/vectors/lixiao.js"), points)
        return
    response = json.loads(args.osm.read_text())
    lines = extract(response, points)
    check_route(lines, points)
    date = response["osm3s"]["timestamp_osm_base"][:10]
    body = ",\n  ".join(json.dumps(line, separators=(",", ":")) for line in lines)
    output = (f"// Road centreline © OpenStreetMap contributors (ODbL 1.0), relation {RELATION}, {date}.\n"
              f"// WGS84, from Erdaoqiao to Chenmazi. The gap between the two lines is tunnel way {TUNNEL}.\n"
              f"const lixiaoRoad=[\n  {body}\n];\n")
    if args.check:
        if output != OUTPUT.read_text():
            raise ValueError(f"Road does not match {args.osm}")
    else:
        OUTPUT.write_text(output)


if __name__ == "__main__":
    main()
