"""Find and validate the two saddle sections for each catalogue or group pass."""
import argparse
from base64 import b64decode
import json
import math
import struct

from build_landmark_elevations import PROJECT, GRIDS, literal

OUTPUT = PROJECT / "content/saddle-data.js"
# Match the map projection and the diagonal split in terrain.js.
LON_M = 111320 * math.cos(math.radians(29.1))
LAT_M = 111320
RADII = (180, 300, 450, 600)

# Verified low ground on the same divide, beyond the normal 240 m search.
# Keep the road pin and test these centres against the same DEM criteria.
# Sources, road positions and profiles: docs/material-review/saddles-20261229.md
REVIEWED_CENTRES = {
    "haizi-mountain": ((99.565, 30.28417), 750),
    "maerke-pass": ((101.44766, 30.22242), 600),
}


def offset(center, bearing, distance):
    lon, lat = center
    return lon + math.sin(bearing) * distance / LON_M, lat + math.cos(bearing) * distance / LAT_M


def sampler(grid):
    west, south, east, north = grid["bounds"]
    w, h = grid["w"], grid["h"]
    values = tuple(x[0] for x in struct.iter_unpack("<h", b64decode(grid["height"], validate=True)))
    if len(values) != w * h:
        raise ValueError("Incomplete saddle source grid")

    def sample(point):
        lon, lat = point
        col = (lon - west) / (east - west) * (w - 1)
        row = (north - lat) / (north - south) * (h - 1)
        if not (0 <= col < w - 1 and 0 <= row < h - 1):
            raise ValueError("Saddle section outside the source grid")
        x, y = int(col), int(row)
        u, v = col - x, row - y
        i = y * w + x
        a, b, c, d = values[i], values[i+1], values[i+w], values[i+w+1]
        if min(a, b, c, d) < -1000:
            raise ValueError("Missing saddle elevation sample")
        return a*(1-u-v)+b*u+c*v if u+v <= 1 else d*(u+v-1)+b*(1-v)+c*(1-u)

    return sample


def candidates(point, reviewed):
    if reviewed:
        center, radius = reviewed
        metres = math.hypot((center[0] - point[0]) * LAT_M * math.cos(math.radians(point[1])),
                            (center[1] - point[1]) * LAT_M)
        yield round(metres / 10) * 10, center, (radius,)
        return
    yield 0, point, RADII
    for distance in range(30, 241, 30):
        for i in range(32):
            yield distance, offset(point, i * math.pi / 16, distance), RADII


def fit(point, sample, reviewed=None):
    best = None
    for distance, center, radii in candidates(point, reviewed):
        # Prefer a supported section through the actual pin to a steeper
        # section farther away. Compare relief within the nearest valid ring.
        if best and distance > best[1]["offset"]:
            break
        center = [round(x, 6) for x in center]
        height = sample(center)
        for degrees in range(0, 180, 5):
            bearing = math.radians(degrees)
            for radius in radii:
                ends = [[round(x, 6) for x in offset(center, axis, sign * radius)]
                        for axis in (bearing, bearing + math.pi/2) for sign in (-1, 1)]

                def contrast(i, fraction):
                    # Interpolate the same 41 points as saddleSamples() in the browser.
                    position = [a + (b - a) * fraction for a, b in zip(center, ends[i])]
                    return (sample(position) - height) * (1 if i < 2 else -1)

                outer = [contrast(i, 1) for i in range(4)]
                if min(outer[:2]) < 12 or min(outer[2:]) < 8:
                    continue
                inner = [contrast(i, .5) for i in range(4)]
                if min(inner) < -2:
                    continue
                score = (min(outer[:2]) * .75 + min(outer[2:]) * .8 +
                         min(inner[:2]) * .35 + min(inner[2:]) * .35 - radius * .10)
                if best and score <= best[0]:
                    continue
                # A high shoulder beyond a deep intervening dip (or the
                # reverse on the valley side) does not establish a saddle.
                if any(contrast(i, j / 20) < -2 for i in range(4) for j in range(1, 20)):
                    continue
                best = score, {"center": center, "offset": distance, "ridge": ends[:2],
                               "cross": ends[2:], "eye": int(outer[3] > outer[2])}
    return best and best[1]


def pass_entries(catalog, categories, groups):
    entries = {key: entry for key, entry in catalog.items()
               if entry["type"] == "pass" or "pass" in categories.get(key, [])}
    labels = {key: entry["name"] for key, entry in catalog.items()}
    for group in groups:
        for member in group["members"]:
            if not member.get("place"):
                labels[member["id"]] = member["label"]
            if member.get("kind") != "pass" and "pass" not in member.get("categories", []):
                continue
            if member.get("place"):
                if member["place"] not in entries:
                    raise ValueError(f"Missing catalogue pass category: {member['place']}")
            else:
                entries[member["id"]] = member
    # Inspect the actual feature name. A platform can use the pass as a
    # search alias or a short map label without being the saddle itself.
    for key, label in labels.items():
        if (key.endswith("-pass") or label.endswith(("垭口", "山口", "鞍部"))) and key not in entries:
            raise ValueError(f"Review pass category and location for {key} ({label})")
    return entries


def generate():
    groups = [literal("content/gongga-group.js"), *literal("content/other-peak-groups.js").values(),
              *literal("content/travel-groups.js").values()]
    entries = pass_entries(literal("content/extra-landmarks.js"), literal("content/landmark-categories.js"), groups)
    grids = {key: grid for name in GRIDS for key, grid in literal("data/terrain/" + name).items()}
    results = {}
    for key, entry in entries.items():
        core = "core-" + entry.get("sharedCore", key)
        grid = grids.get(core)
        if not grid or grid.get("source") != "copernicus-glo30" or grid["step"] != 30:
            raise ValueError(f"{key}: missing a 30 m Copernicus GLO-30 grid at {core}")
        read = sampler(grid)
        read(entry["point"])
        section = fit(entry["point"], read, REVIEWED_CENTRES.get(key))
        if not section:
            raise ValueError(f"{key}: no supported saddle. Recheck pin, road, divide and DEM before inclusion.")
        results[key] = section
    return results


def render(data):
    return ('// Generated by scripts/build_saddles.py from the local Copernicus GLO-30 grids.\n'
            'const passSaddles={\n'+',\n'.join('  '+json.dumps(k)+':'+json.dumps(v,separators=(',',':'))
                                               for k,v in data.items())+'\n};\n')


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    values = generate()
    source = render(values)
    if args.check:
        if OUTPUT.read_text() != source:
            raise SystemExit("Saddle data is stale. Run scripts/build_saddles.py")
    else:
        OUTPUT.write_text(source)
    print(f'Validated both saddle sections at {len(values)} distinct passes.')
