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


def overview_pack(destination, overrides, css, imagery_metadata):
    """Group related bytes for compression and take the regional DEM from the context grid."""
    header = {"css": css, "planes": []}
    pixels = bytearray()

    def planes(key, values, channels):
        raw = b64decode(values, validate=True)
        assert len(raw) % channels == 0
        header["planes"].append([key, len(raw), channels])
        for i in range(channels):
            pixels.extend(raw[i::channels])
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
    for path in [*sources, *imagery_metadata]:
        declaration, records = literal(path, overrides)
        key = declaration.split()[-1]
        if path in imagery_metadata:
            assert all("image" not in item and "bundle" not in item for item in records.values()), path
        assert key not in header, key
        header[key] = records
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
