"""Read native-pixel, lossless Sentinel-2 crops for the illustrated columns."""
from hashlib import sha256
from pathlib import Path
import re


def crop_bytes(root, plate):
    """Check the packaged WebP against its signed-off extent, size and digest."""
    filename, scene = plate["file"], plate["scene"]
    if ("tile" in plate or not re.fullmatch(r"[a-z0-9-]+\.webp", filename)
            or not filename.endswith("-" + scene["acquired"] + ".webp")):
        raise ValueError(f"Invalid seasonal image name or date: {filename}")
    data = (Path(root) / "seasonal" / filename).read_bytes()
    if sha256(data).hexdigest() != plate["sha256"]:
        raise ValueError(f"Wrong seasonal image digest: {filename}")
    if (len(data) < 25 or data[:4] != b"RIFF" or data[8:16] != b"WEBPVP8L"
            or data[20] != 0x2f or int.from_bytes(data[4:8], "little") + 8 != len(data)):
        raise ValueError(f"Expected a lossless WebP: {filename}")
    dimensions = int.from_bytes(data[21:25], "little")
    width, height = (dimensions & 0x3fff) + 1, ((dimensions >> 14) & 0x3fff) + 1
    west, south, east, north = scene["extent"]
    if (scene["w"] != width or scene["h"] != height or scene["step"] != 10
            or not re.fullmatch(r"EPSG:326\d\d", scene["crs"])
            or any(type(n) is not int or n % 10 for n in scene["extent"])
            or (east - west, north - south) != (10 * width, 10 * height)):
        raise ValueError(f"Wrong image dimensions or grid: {filename}")
    return data


def check_pair(plates, first, second):
    """Our before/after pictures use the same satellite, orbit, tile and pixel grid."""
    if not all("file" in plates.get(key, {}) for key in (first, second)):
        raise ValueError(f"A comparison needs two dated crops: {first} / {second}")
    a, b = plates[first]["scene"], plates[second]["scene"]
    if a["acquired"] >= b["acquired"]:
        raise ValueError(f"Expected a later date for {second}")
    if (any(a[key] != b[key] for key in ("w", "h", "step", "crs", "extent", "orbit"))
            or a["source"].split("/")[-1].split("_")[:2] != b["source"].split("/")[-1].split("_")[:2]):
        raise ValueError(f"Comparison footprints or satellite tracks differ: {first} / {second}")
