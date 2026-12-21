"""Report existing location density and candidate coverage, without adding markers."""
import csv
from math import asin, cos, radians, sin, sqrt
from statistics import median
import sys

from build_landmark_elevations import PROJECT, group_only_positions, waypoint_positions


RADII = (25, 50, 75)
# Study-area coordinate only. See the citation in docs/landmark-proposals.md.
REGION_SAMPLES = {"yanyuan-basin": (101.4, 27.5)}


def distance(a, b):
    x, y, u, v = map(radians, (*a, *b))
    h = sin((v-y)/2)**2 + cos(y)*cos(v)*sin((u-x)/2)**2
    return 2 * 6371 * asin(sqrt(h))


def main():
    positions = {**waypoint_positions(), **group_only_positions()}
    existing = {}
    for key, point in positions.items():
        existing.setdefault(tuple(point), []).append(key)

    out = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n")
    out.writerow(["样本", "ID", *(f"{r}公里内" for r in RADII), "最近已有位置", "公里"])

    def report(label, key, point):
        distances = [(distance(point, other), ids) for other, ids in existing.items() if point != other]
        nearest, ids = min(distances)
        counts = [sum(d <= r for d, _ in distances) for r in RADII]
        out.writerow([label, key, *counts, "/".join(ids), f"{nearest:.1f}"])
        return counts

    counts = [report("现有", "/".join(ids), point) for point, ids in existing.items()]
    print(f"{len(positions)} entries, {len(existing)} locations", file=sys.stderr)
    for radius, values in zip(RADII, zip(*counts)):
        print(f"{radius} km: median {median(values):g}, isolated {values.count(0)}", file=sys.stderr)

    sparse = set()
    road = set()
    with (PROJECT / "docs/landmark-proposals.tsv").open(encoding="utf-8") as stream:
        for row in csv.DictReader(stream, delimiter="\t"):
            key = row["候选ID"]
            # The two disputed name-to-water assignments share one directory entry.
            if key in positions or ("cuopu-sisters" in positions and key in {"cuopu-zhima", "cuopu-kangzhu"}):
                continue
            if row["WGS84经度"] and row["WGS84纬度"]:
                point = (float(row["WGS84经度"]), float(row["WGS84纬度"]))
                report("候选参考点", key, point)
            elif key in REGION_SAMPLES:
                point = REGION_SAMPLES[key]
                report("研究区粗坐标", key, point)
            else:
                continue
            if row["拓展线"] == "补疏":
                sparse.add(point)
            elif key in {"yela-pass", "nujiang-bends"}:
                road.add(point)

    # Keep the two what-if comparisons separate from the baseline TSV.
    for label, extra in [("补疏", sparse), ("补疏及业拉山路段", sparse | road)]:
        points = set(existing) | extra
        isolated = sum(not any(distance(p, q) <= 50 for q in points if q != p) for p in points)
        print(f"{label} {len(points)} locations, {isolated} isolated within 50 km", file=sys.stderr)


if __name__ == "__main__":
    main()
