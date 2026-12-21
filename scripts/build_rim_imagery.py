"""Build the outer viewing layer from the 2016 EOxCloudless WMS (CC BY 4.0).

Use --fetch once, then --check offline with the cached JPEGs and Pillow.
No requests are made during an atlas build or from the reader's browser.
"""
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from time import sleep
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import argparse
import json
import math
from PIL import Image

from build_landmark_elevations import literal, PROJECT

CACHE = PROJECT / "dist/eo-rims"
OUTPUT = PROJECT / "data/imagery/satellite-rims.js"
REVIEW = PROJECT / "data/imagery/satellite-rims.json"
WMS = "https://tiles.maps.eox.at/wms"
LAYER = "s2cloudless"
# Visible cutlines or cloud banks in the mosaic at these locations. Retain the base
# image and the measured outer relief in preference to another straight edge.
CUTLINES = {"close-zoige-group", "close-yingxiu", "close-banda-town", "close-liuku",
            "close-xingyicuo", "close-sangdui-wetland", "close-maoya-grassland"}


def patch(item, fetch):
    name, rim = item
    bounds = rim["bounds"]
    west, south, east, north = bounds
    # Raster pixel centres span the requested geographic extent. Limit a large
    # valley's transfer, keeping the foreground on its native source throughout.
    dx = (east-west)*111320*math.cos(math.radians((south+north)/2))
    dy = (north-south)*111320
    step = max(88, dx/850, dy/850)
    w, h = round(dx/step), round(dy/step)
    params = {"service": "WMS", "request": "GetMap", "version": "1.1.1", "layers": LAYER,
              "styles": "", "format": "image/jpeg", "srs": "EPSG:4326",
              "bbox": ",".join(map(str,bounds)), "width": w, "height": h}
    url = WMS + "?" + urlencode(params)
    filename = CACHE / f"{name}-{sha256(url.encode()).hexdigest()[:12]}.jpg"
    for attempt in range(4):
        try:
            if filename.exists():
                blob = filename.read_bytes()
            elif fetch:
                req = Request(url, headers={"User-Agent": "HengduanAtlas/1.0 (educational atlas)"})
                with urlopen(req, timeout=35) as response:
                    blob = response.read()
            else:
                raise FileNotFoundError(filename)
            with Image.open(BytesIO(blob)) as src:
                if src.format != "JPEG" or src.size != (w,h):
                    raise ValueError(f"Invalid WMS size or format for {name}")
                rgb = src.convert("RGB")
            if not filename.exists():
                filename.write_bytes(blob)
            break
        except OSError:
            if attempt == 3 or not fetch:
                raise
            sleep(2**attempt)
    pixels = rgb.convert("L")
    histogram = pixels.histogram()
    if (name in CUTLINES or pixels.getextrema()[1] - pixels.getextrema()[0] < 32
            or histogram[0]+histogram[-1] > w*h*.2 or sum(histogram[240:]) > w*h*.30):
        print("Omitting composite", name, flush=True)
        return name, None, None
    encoded = BytesIO()
    rgb.save(encoded, format="WEBP", quality=78, method=6)
    webp = encoded.getvalue()
    record = dict(bounds=bounds, w=w, h=h, original=sha256(blob).hexdigest(), sha256=sha256(webp).hexdigest())
    print(name, w, h, len(webp), flush=True)
    return name, record, "data:image/webp;base64,"+b64encode(webp).decode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--sample", action="store_true", help="Only cache and inspect Genyen")
    args = parser.parse_args()
    rims = literal("data/terrain/satellite-rims.js")
    if args.fetch:
        CACHE.mkdir(parents=True, exist_ok=True)
    if args.sample:
        patch(("close-genie-south", rims["close-genie-south"]), args.fetch)
        return
    with ThreadPoolExecutor(max_workers=3) as pool:
        data = list(pool.map(lambda item: patch(item, args.fetch), sorted(rims.items())))
    summary = dict(wms=WMS, layer=LAYER, year=2016, license="https://cloudless.eox.at/license-non-commercial",
                   tiles={name: info for name, info, _ in data if info})
    images = [json.dumps(k)+":"+json.dumps(v) for k, _, v in data if v]
    source = "const rimImagery={\n"+",\n".join(images)+"\n};\n"
    for path, text in [(OUTPUT, source), (REVIEW, json.dumps(summary, indent=2)+"\n")]:
        if args.check:
            if path.read_text() != text:
                raise ValueError(f"Cached source or conversion differs at {path}")
        else:
            path.write_text(text)


if __name__ == "__main__":
    main()
