#!/usr/bin/env python3
"""Build the atlas-only provincial reference lines from pinned Natural Earth data.

With the public upstream input available locally:
    python3 scripts/build_provincial_boundaries.py /path/to/source.geojson
Without an input argument the program downloads the pinned public upstream file.
"""
import hashlib
import json
import math
from collections import Counter, defaultdict
from pathlib import Path
import sys
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parent.parent
VERSION = "5.1.0"
SOURCE = "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/"
LICENSE_URL = "https://www.naturalearthdata.com/about/terms-of-use/"
DOWNLOAD = (
    f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v{VERSION}/geojson/"
    "ne_10m_admin_1_states_provinces_lines.geojson"
)
SHA256 = "1a1f30ccaaf4cc9c4bde34266f0b8cbb955d3a4cf254b756912255f2ec7c75b6"
BOUNDS = (96.8, 25.1, 104.2, 33.1)  # W, S, E, N of the primary atlas DEM.
TOLERANCE_KM = 1.3
Y_KM = 111.32
X_KM = Y_KM * math.cos(math.radians(29.1))  # local planar scale used by the atlas
PROVINCES = frozenset(("Sichuan", "Yunnan", "Xizang", "Qinghai", "Gansu", "Guizhou"))
FEATURE_CLASSES = frozenset(("Admin-1 boundary", "Admin-1 statistical meta bounds"))


def clip_segment(a, b):
    """Clip a single segment to BOUNDS without creating a path along the frame."""
    west, south, east, north = BOUNDS
    dx, dy = b[0] - a[0], b[1] - a[1]
    start, end = 0.0, 1.0
    for delta, offset in ((-dx, a[0] - west), (dx, east - a[0]),
                          (-dy, a[1] - south), (dy, north - a[1])):
        if delta == 0:
            if offset < 0:
                return None
            continue
        t = offset / delta
        if delta < 0:
            start = max(start, t)
        else:
            end = min(end, t)
        if start >= end:
            return None
    def sample(t):
        return (round(min(east, max(west, a[0] + t * dx)), 8),
                round(min(north, max(south, a[1] + t * dy)), 8))
    return sample(start), sample(end)


def distance_to_segment_sq(p, a, b):
    px, py = (p[0] - a[0]) * X_KM, (p[1] - a[1]) * Y_KM
    dx, dy = (b[0] - a[0]) * X_KM, (b[1] - a[1]) * Y_KM
    t = min(1, max(0, (px * dx + py * dy) / (dx * dx + dy * dy))) if (dx or dy) else 0
    return (px - t * dx) ** 2 + (py - t * dy) ** 2


def simplify(points):
    """Ramer–Douglas–Peucker with shared endpoints retained."""
    if len(points) < 3:
        return points
    keep = {0, len(points) - 1}
    pending = [(0, len(points) - 1)]
    while pending:
        first, last = pending.pop()
        if last - first < 2:
            continue
        max_distance, pivot = max(
            (distance_to_segment_sq(points[i], points[first], points[last]), i)
            for i in range(first + 1, last)
        )
        if max_distance > TOLERANCE_KM ** 2:
            keep.add(pivot)
            pending.extend(((first, pivot), (pivot, last)))
    return [points[i] for i in sorted(keep)]


def clipped_parts(points, seen):
    """Emit continuous clipped parts and remove repeated undirected seams."""
    part = []
    for a, b in zip(points, points[1:]):
        clip = clip_segment(a, b)
        if not clip or clip[0] == clip[1]:
            continue
        key = tuple(sorted(clip))
        if key in seen:
            continue
        seen.add(key)
        first, last = clip
        if part and part[-1] != first:
            yield part
            part = []
        if not part:
            part.append(first)
        part.append(last)
    if part:
        yield part


def stitch_parts(parts, protected):
    """Join source fragments for a province pair without flattening junctions."""
    endpoints = defaultdict(list)
    for index, line in enumerate(parts):
        endpoints[line[0]].append(index)
        endpoints[line[-1]].append(index)
    unused = set(range(len(parts)))
    while unused:
        start = min(unused)
        unused.remove(start)
        line = parts[start][:]
        # Iterate both outward directions; vertices at a branch stay separate.
        for _ in range(2):
            while line[-1] not in protected and len(endpoints[line[-1]]) == 2:
                matches = [index for index in endpoints[line[-1]] if index in unused]
                if len(matches) != 1:
                    break
                index = matches[0]
                unused.remove(index)
                next_line = parts[index]
                line.extend((next_line if next_line[0] == line[-1] else next_line[::-1])[1:])
            line.reverse()
        yield line


def convert(raw):
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise ValueError("Source hash does not match the pinned Natural Earth v5.1.0 GeoJSON")
    paths = []
    by_pair = defaultdict(list)
    touched_by = defaultdict(set)
    seen = set()
    points_before = 0
    for item in json.loads(raw)["features"]:
        tags = item["properties"]
        pair = frozenset((tags.get("NAME_L"), tags.get("NAME_R")))
        if (
            tags.get("ADM0_A3") != "CHN" or len(pair) != 2 or not pair <= PROVINCES
            or tags.get("FEATURECLA") not in FEATURE_CLASSES
        ):
            continue
        feature = item["geometry"]
        parts = ([feature["coordinates"]] if feature["type"] == "LineString"
                 else feature["coordinates"])
        for line in parts:
            for clipped in clipped_parts(line, seen):
                points_before += len(clipped)
                ordered_pair = tuple(sorted(pair))
                by_pair[ordered_pair].append(clipped)
                for point in clipped:
                    touched_by[point].add(ordered_pair)
    assert set(by_pair) == {("Guizhou", "Yunnan"), ("Qinghai", "Sichuan"),
                            ("Qinghai", "Xizang"), ("Sichuan", "Xizang"),
                            ("Sichuan", "Yunnan"), ("Xizang", "Yunnan")}, sorted(by_pair)
    protected = {point for point, pairs in touched_by.items() if len(pairs) > 1}
    for pair in sorted(by_pair):
        for stitched in stitch_parts(by_pair[pair], protected):
            reduced = []
            for point in simplify(stitched):
                point = tuple(round(value, 4) for value in point)
                if not reduced or reduced[-1] != point:
                    reduced.append(point)
            if len(reduced) > 1:
                paths.append(reduced)
    # Numeric and topology checks on the delivered geometry.
    edges = [tuple(sorted((a, b))) for path in paths for a, b in zip(path, path[1:])]
    assert len(edges) == len(set(edges)), "duplicate boundary segment"
    assert all(BOUNDS[0] <= x <= BOUNDS[2] and BOUNDS[1] <= y <= BOUNDS[3]
               for path in paths for x, y in path), "coordinate outside atlas frame"
    vertices = Counter(point for path in paths for point in path)
    assert all(vertices[tuple(round(value, 4) for value in point)] >= len(touched_by[point])
               for point in protected), "a province junction was lost"
    result = {
        "source": SOURCE, "sourceData": DOWNLOAD, "attribution": "Natural Earth",
        "license": "Public domain", "licenseUrl": LICENSE_URL, "version": VERSION,
        "scale": 10000000, "simplificationKm": TOLERANCE_KM, "bounds": BOUNDS,
        "paths": paths,
    }
    print(f"{sorted(by_pair)}; {len(paths)} paths, {points_before} → {sum(map(len, paths))} points")
    return result


def main():
    if len(sys.argv) == 2:
        raw = Path(sys.argv[1]).read_bytes()
    elif len(sys.argv) == 1:
        with urlopen(DOWNLOAD, timeout=40) as data:
            raw = data.read()
    else:
        raise SystemExit(__doc__)
    geo = convert(raw)
    (ROOT / "data/vectors/provincial-boundaries.js").write_text(
        "// Generated by scripts/build_provincial_boundaries.py. Educational reference only.\n"
        "const provincialBoundaries=" + json.dumps(geo, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
