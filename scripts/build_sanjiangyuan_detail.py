"""Build local Sanjiangyuan views from GLO-30 and SCL-checked Sentinel-2, not the regional mosaic."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from urllib.parse import urlencode

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build_detail_tiles import SENTINEL_ITEMS, SENTINEL_SCENES, area_bounds, crop_imagery, get, write_literal
from check import read_literal
from extend_detail_tiles import crop_grid

PARENT = "close-sanjiangyuan-group"
TERRAIN = "data/terrain/sanjiangyuan-group.js"
IMAGERY = "data/imagery/sanjiangyuan-group.js"
SCENES = "https://earth-search.aws.element84.com/v1/search?"
# Broader native-resolution lake tiles preserve context along both shorelines.
EXTENT_KM = {"zhaling": 15, "eling": 15}


def data(member, cache):
    key, position = member["id"], member["point"]
    stored = cache/(key+".json")
    if stored.exists():
        print("Cached",key,flush=True)
        return key, *json.loads(stored.read_bytes())
    size = EXTENT_KM.get(key, 4.2)
    dem = crop_grid(area_bounds(position,(size,size)))
    dem.update(parent=PARENT,label=member["label"])
    box = dem["bounds"]
    # Candidates ranked by scene cloud first; the actual crop, including its
    # centre, independently screens clouds, missing coverage and lake ice.
    query = {"collections":"sentinel-2-l2a", "bbox":",".join(map(str,box)),
             "datetime":"2025-06-01T00:00:00Z/2025-10-15T23:59:59Z",
             "sortby":"+properties.eo:cloud_cover", "limit":44}
    features = json.loads(get(SCENES+urlencode(query),cache/(key+"-stac.json")).read_bytes())["features"]
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_TIMEOUT="24", GDAL_HTTP_MAX_RETRY="1"):
        for item in features:
            scene = item["id"]
            bbox = item["bbox"]
            if not (bbox[0] <= box[0] < box[2] <= bbox[2] and bbox[1] <= box[1] < box[3] <= bbox[3]):
                continue
            try:
                with rasterio.open(item["assets"]["scl"]["href"]) as source:
                    with WarpedVRT(source, crs="EPSG:4326", transform=from_bounds(*box,241,241), width=241,
                                   height=241, resampling=Resampling.nearest) as image:
                        classes = image.read(1)
                obscured = np.isin(classes,[1,3,8,9,10])
                if (classes==0).any() or obscured.mean()>.035 or obscured[108:133,108:133].mean()>.03:
                    print("Reject",key,scene,"missing",float((classes==0).mean()),"cloud/shadow",float(obscured.mean()),flush=True)
                    continue
                if key in EXTENT_KM and (classes==11).mean()>.015:
                    print("Reject",key,scene,"ice/snow",float((classes==11).mean()),flush=True)
                    continue
                (cache/(scene+".json")).write_text(json.dumps(item,separators=(",",":")),encoding="utf-8")
                SENTINEL_SCENES[key]=scene
                photo=crop_imagery(box,position[1],key,cache,verified_footprint=True,resolution_m=10)
                stored.write_text(json.dumps([dem,photo],ensure_ascii=False,separators=(",",":")),encoding="utf-8")
                print("Verified",key,scene,photo["w"],photo["h"],"cloud/shadow",round(float(obscured.mean())*100,2),flush=True)
                return key,dem,photo
            except (OSError,AssertionError,ValueError,rasterio.errors.RasterioError) as error:
                print("Retry",key,scene,error,flush=True)
    raise ValueError(f"No SCL-verified, cloud-free complete Sentinel-2 crop for {key}")


def build(cache):
    group=read_literal("content/travel-groups.js")["sanjiangyuan"]
    with ThreadPoolExecutor(max_workers=7) as pool:
        crops=list(pool.map(lambda member:data(member,cache),group["members"]))
    terrain={k:v for k,v in read_literal(TERRAIN).items() if not k.startswith("core-")}
    imagery={k:v for k,v in read_literal(IMAGERY).items() if not k.startswith("core-")}
    terrain.update({"core-"+key:dem for key,dem,_ in crops})
    imagery.update({"core-"+key:photo for key,_,photo in crops})
    write_literal(TERRAIN,"sanjiangyuanGroupElevation",terrain)
    write_literal(IMAGERY,"sanjiangyuanGroupSatellite",imagery)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache",type=Path,required=True)
    args=parser.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    build(args.cache)
