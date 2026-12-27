"""Lossless web transport for the first view. No external build dependencies."""

from base64 import b64decode
import gzip
from hashlib import sha256
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TERRAIN = ROOT / "data/terrain"
IMAGERY = ROOT / "data/imagery"

# Only plain declarations belong here. Tile locations and sizes stay in the
# runtime so the release inventory can verify them before the first request.
PACKED_SOURCES = (
    "data/vectors/three-rivers", "data/vectors/principal-rivers", "data/vectors/range-water",
    "data/vectors/local-water", "data/vectors/lixiao", "data/terrain/closeup-index",
    "data/terrain/landmark-elevations", "content/extra-landmarks", "content/landmark-geography",
    "content/travel-groups", "content/gongga-group", "content/other-peak-groups",
    "content/mountain-ranges", "content/viewpoint-relations", "content/landmark-categories",
    "content/published-landmark-elevations", "content/peak-elevations", "content/saddle-data",
    "content/external-landmark-photos",
)


def asset(directory, stem, suffix, payload):
    name = f"tiles/{stem}-{sha256(payload).hexdigest()[:12]}.{suffix}"
    (directory / name).write_bytes(payload)
    return name


def literal(path, overrides):
    text = overrides[path] if path in overrides else path.read_text(encoding="utf-8")
    declaration, expression = text.split("=", 1)
    return declaration.strip(), json.loads(expression.strip().removesuffix(";"))


def pack_lines(records, pixels):
    """Replace each path by its byte range, keeping its exact first point and decimal scale."""
    if isinstance(records, dict):
        return {k: pack_lines(v, pixels) for k, v in records.items()}
    if not isinstance(records, list) or not records:
        return records
    if not (isinstance(records[0], list) and len(records[0]) == 2
            and isinstance(records[0][0], (float, int))):
        return [pack_lines(value, pixels) for value in records]

    for digits in range(5, 10):
        scale = 10 ** digits
        points = [(round(x * scale), round(y * scale)) for x, y in records]
        if all([x / scale, y / scale] == p for (x, y), p in zip(points, records)):
            break
    else:
        return records  # Leave unusually precise paths as unmodified JSON.
    steps = [n - p for here, prev in zip(points[1:], points) for n, p in zip(here, prev)]
    if any(d < -(2**31) or d >= 2**31 for d in steps):
        return records
    width = 2 if all(-32768 <= d < 32768 for d in steps) else 4
    start = len(pixels)
    pixels.extend(struct.pack(f"<{len(steps)}{'h' if width == 2 else 'i'}", *steps))
    return {"$path": [start, len(pixels), width, scale, *points[0]]}


def overview_pack(destination, overrides, css, imagery_metadata):
    """Group related bytes for compression and take the regional DEM from the context grid."""
    header = {"css": css, "planes": []}
    pixels = bytearray()

    def planes(key, values, channels):
        raw = b64decode(values, validate=True)
        assert len(raw) % channels == 0
        header["planes"].append([key, len(raw), channels])
        for i in range(channels):
            plane = raw[i::channels]
            if key == "ridge":
                # Adjacent colours change slowly. Keep differences modulo 256,
                # never quantize the source. Two passes help the shading channel.
                if i in (1, 2):
                    plane = bytes((n - p) & 255 for n, p in zip(plane, raw[i-1::channels]))
                for _ in range(2 if i == 3 else 1):
                    plane = bytes((n - p) & 255 for n, p in zip(plane, b'\0' + plane))
            pixels.extend(plane)
        return raw

    # Keep on-demand tile URLs in the program. All first-view rasters
    # arrive as typed arrays, avoiding base64 decoding and its extra copies.
    for name in ("context", "ridge-colors"):
        path = TERRAIN / (name + ".js")
        declaration, layer = literal(path, overrides)
        key = declaration.split()[-1]
        if name == "context":
            stride = 2 * len(layer["longitude"])
            context = planes("context", layer.pop("height"), 2)
            source = "context"
        else:
            planes("ridge", layer.pop("height"), 4)
            source = "ridge"
        overrides[path] = (f"{declaration}=" + json.dumps(layer, separators=(",", ":"))
                           + f";{key}.height=opening.{source};\n")
    path = TERRAIN / "elevation.js"
    declaration, dem = literal(path, overrides)
    regional = dem["regional"]
    raw = b64decode(regional.pop("height"), validate=True)
    width, rows = regional["w"] * 2, regional["h"]
    offset = context.find(raw[:width])
    # The grids coincide today. If future source data diverge, keep both exact.
    if offset >= 0 and all(context[offset+i*stride:offset+i*stride+width] == raw[i*width:(i+1)*width]
                           for i in range(rows)):
        header["crop"] = [offset, stride, width, rows]
    else:
        pixels.extend(raw)
        header["planes"].append(["region", len(raw), 1])
    overrides[path] = (declaration + "=" + json.dumps(dem, ensure_ascii=False, separators=(",", ":"))
                       + ";demSource.regional.height=opening.region;\n")
    path = TERRAIN / "relief-light.js"
    declaration, lights = literal(path, overrides)
    planes("light", lights.pop("regional"), 3)
    assert not lights, "Unexpected inline relief layers"
    overrides[path] = declaration + "={regional:opening.light};\n"

    # Repeated field names, sources and place names compress well alongside
    # the vector data. The existing loader restores these before startAtlas.
    sources = [ROOT / (name + ".js") for name in PACKED_SOURCES]
    sources.append(IMAGERY / "satellite-rims.json")
    header["pathStart"] = len(pixels)
    for path in [*sources, *imagery_metadata]:
        declaration, records = literal(path, overrides)
        key = declaration.split()[-1]
        if path in imagery_metadata:
            assert all("image" not in item and "bundle" not in item for item in records.values()), path
        assert key not in header, key
        header[key] = pack_lines(records, pixels) if path.parent.name == "vectors" else records
        overrides[path] = f"{declaration}=opening.{key};\n"

    meta = json.dumps(header, ensure_ascii=False, separators=(",", ":")).encode()
    data = struct.pack("<I", len(meta)) + meta + pixels
    zipped = gzip.compress(data, compresslevel=6, mtime=0)
    return {"gzip": [asset(destination, "overview", "bin", zipped), len(zipped)],
            "raw": [asset(destination, "overview-raw", "bin", data), len(data)]}


def story_photographs(destination):
    declaration, photos = literal(ROOT / "data/imagery/photographs.js", {})
    for key, photo in photos.items():
        media, body = photo["src"].split(",", 1)
        assert media == "data:image/webp;base64"
        photo["src"] = asset(destination, "plate-" + key, "webp", b64decode(body, validate=True))
    return declaration + "=" + json.dumps(photos, ensure_ascii=False, separators=(",", ":")) + ";"
