"""Reproduce the atlas terrain scale and grid comparisons without network access."""

from base64 import b64decode
from functools import lru_cache
from math import cos, radians
from struct import unpack

from check import read_literal

SCALE_KM = 111.32
REFERENCE_LATITUDE = 29.1


@lru_cache(maxsize=1)
def elevation_assets():
    return read_literal("data/terrain/elevation.js")


@lru_cache(maxsize=None)
def grid(area_id):
    data = elevation_assets()[area_id]
    values = unpack(f"<{data['w'] * data['h']}h", b64decode(data["height"]))
    return data["bounds"], data["w"], data["h"], values


def interpolate(area_id, lon, lat):
    (west, south, east, north), width, height, values = grid(area_id)
    x = (lon-west)/(east-west)*(width-1)
    y = (north-lat)/(north-south)*(height-1)
    if not (0 <= x <= width-1 and 0 <= y <= height-1):
        raise ValueError(f"Point outside {area_id}: {lon}, {lat}")
    col, row = min(int(x), width-2), min(int(y), height-2)
    dx, dy = x-col, y-row
    index = row * width + col
    top = values[index]*(1-dx) + values[index+1]*dx
    bottom = values[index+width]*(1-dx) + values[index+width+1]*dx
    return top*(1-dy) + bottom*dy


def crossings(parts, latitude):
    for part in parts:
        for (lon_a, lat_a), (lon_b, lat_b) in zip(part, part[1:]):
            if min(lat_a, lat_b) <= latitude < max(lat_a, lat_b):
                yield lon_a + (lon_b-lon_a)*(latitude-lat_a)/(lat_b-lat_a)


def parallel_distance(lon_a, lon_b, latitude):
    return abs(lon_a-lon_b)*SCALE_KM*cos(radians(latitude))


def report():
    print("Horizontal east–west scale at the regional raster edges")
    for lat in (25.1, 33.1):
        error = cos(radians(REFERENCE_LATITUDE))/cos(radians(lat))-1
        print(f"{lat:.1f}° N: {error:+.1%}")

    print("\nThree Parallel Rivers intersections at 28.10° N")
    vectors = read_literal("data/vectors/principal-rivers.js")
    transect = [
        (name, min(crossings(vectors[river], 28.10), key=lambda lon: abs(lon-approx)))
        for name, river, approx in [("Nu", "146", 98.65), ("Lancang", "40", 98.98), ("Jinsha", "15", 99.53)]
    ]
    print(", ".join(f"{name} {lon:.3f}° E" for name, lon in transect))
    for (left, west), (right, east) in zip(transect, transect[1:]):
        print(f"{left} to {right}: {parallel_distance(west, east, 28.10):.1f} km "
              f"(atlas horizontal scale {parallel_distance(west, east, REFERENCE_LATITUDE):.1f} km)")

    print("\nJinsha–Dadu regional transect at 29.60° N")
    for river, name in [("15", "Jinsha"), ("540", "Yalong"), ("309", "Dadu")]:
        for lon in crossings(vectors[river], 29.60):
            if 98.90 <= lon <= 102.34:
                print(f"{name} {lon:.3f}° E: {interpolate('regional', lon, 29.60):.0f} m")
    print("Gongga labeled point at 101.87906° E, 29.59585° N")
    for area in ("regional", "range-daxue", "close-gongga"):
        print(f"{area}: {interpolate(area, 101.87906, 29.59585):.0f} m "
              f"(grid {elevation_assets()[area]['step']} m)")
    print("Published Gongga summit: 7508.9 m")

    print("\nTiger Leaping Gorge sample at 27.1922° N, 100.075–100.160° E")
    lons = [100.075 + (100.160-100.075)*step/400 for step in range(401)]
    for area in ("regional", "close-tiger"):
        samples = [(interpolate(area, lon, 27.1922), lon) for lon in lons]
        minimum, low_lon = min(samples)
        maximum, high_lon = max(samples)
        print(f"{area}: {minimum:.0f} m at {low_lon:.3f}° E to {maximum:.0f} m at {high_lon:.3f}° E "
              f"(local relief {maximum-minimum:.0f} m)")


if __name__ == "__main__":
    report()
