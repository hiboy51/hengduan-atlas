"""Regenerate the static web startup preview from the atlas DEM (requires cwebp)."""

import base64
from bisect import bisect_right
import json
import math
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SIZE = 440
WEST, SOUTH, EAST, NORTH = 95.2, 25.25, 104.95, 33.94


def main():
    text = (ROOT / "data/terrain/context.js").read_text(encoding="utf-8")
    data = json.loads(text.split("=", 1)[1].strip().removesuffix(";"))
    lons, lats = data["longitude"], data["latitude"]
    inverted_lats = [-lat for lat in lats]
    height = struct.unpack(f"<{len(lons) * len(lats)}h", base64.b64decode(data["height"]))

    def sample(lon, lat):
        x = bisect_right(lons, lon) - 1
        y = bisect_right(inverted_lats, -lat) - 1
        tx = (lon - lons[x]) / (lons[x + 1] - lons[x])
        ty = (lat - lats[y]) / (lats[y + 1] - lats[y])
        i = y * len(lons) + x
        return ((1 - tx) * height[i] + tx * height[i + 1]) * (1 - ty) + (
            (1 - tx) * height[i + len(lons)] + tx * height[i + len(lons) + 1]
        ) * ty

    dx, dy = (EAST - WEST) / (SIZE - 1), (NORTH - SOUTH) / (SIZE - 1)
    ground = [sample(WEST + x * dx, NORTH - y * dy) for y in range(SIZE) for x in range(SIZE)]
    colors = [(0, (29, 63, 59)), (2100, (58, 87, 73)), (4300, (116, 123, 94)), (6600, (205, 191, 155))]
    raster = bytearray()
    for y in range(SIZE):
        for x in range(SIZE):
            i = y * SIZE + x
            h = ground[i]
            east = (ground[y * SIZE + min(x + 1, SIZE - 1)] - ground[y * SIZE + max(x - 1, 0)]) / 2100
            south = (ground[min(y + 1, SIZE - 1) * SIZE + x] - ground[max(y - 1, 0) * SIZE + x]) / 2400
            sun = max(0, (.72 + .58 * east + .38 * south) / math.sqrt(1 + east * east + south * south))
            for (low, a), (high, b) in zip(colors, colors[1:]):
                if h <= high or high == colors[-1][0]:
                    t = min(1, max(0, (h - low) / (high - low)))
                    light = .51 + .67 * sun
                    raster.extend(round(min(255, (v + (w - v) * t) * light)) for v, w in zip(a, b))
                    break

    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "preview.ppm"
        source.write_bytes(f"P6\n{SIZE} {SIZE}\n255\n".encode("ascii") + raster)
        subprocess.run(
            ["cwebp", "-quiet", "-q", "76", str(source), "-o", str(ROOT / "src/preview-overview.webp")],
            check=True,
        )


if __name__ == "__main__":
    main()
