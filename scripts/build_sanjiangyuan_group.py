"""Build a geographically bounded overview of the eastern Three-River Source area."""
from base64 import b64decode, b64encode
from io import BytesIO
import math

import numpy as np
from PIL import Image
import rasterio as rio
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling

from build_detail_tiles import write_literal
from check import read_literal

NAME = 'close-sanjiangyuan-group'
BOUNDS = [94.92, 32.51, 98.72, 35.27]
TILE90 = 'https://copernicus-dem-90m.s3.amazonaws.com'


def elevation():
    west, south, east, north = BOUNDS
    w = round((east-west)*111320*math.cos(math.radians((south+north)/2))/900)+1
    h = round((north-south)*111320/900)+1
    dx = (east-west)/(w-1)/2
    dy = (north-south)/(h-1)/2
    transform = from_bounds(west-dx,south-dy,east+dx,north+dy,w,h)
    output = np.full((h,w),np.nan,dtype='float32')
    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',
                 GDAL_HTTP_TIMEOUT='20',GDAL_HTTP_MAX_RETRY='2'):
        for lat in range(math.floor(south), math.floor(north)+1):
            for lon in range(math.floor(west), math.floor(east)+1):
                key=f'Copernicus_DSM_COG_30_N{lat:02d}_00_E{lon:03d}_00_DEM'
                with rio.open(f'{TILE90}/{key}/{key}.tif') as ds:
                    with WarpedVRT(ds,crs='EPSG:4326',transform=transform,width=w,height=h,
                                   resampling=Resampling.bilinear,nodata=-9999) as vrt:
                        values=vrt.read(1,masked=True)
                        valid=~np.ma.getmaskarray(values)
                        output[valid]=values.data[valid]
    if not np.isfinite(output).all():
        raise ValueError("Incomplete Copernicus coverage in the eastern Three-River Source region.")
    return {"bounds":BOUNDS,"w":w,"h":h,"step":900,"source":"copernicus-glo90",
            "label":"三江源 · 东部源区","height":b64encode(np.rint(output).astype('<i2').tobytes()).decode()}


def satellite():
    original=read_literal('data/imagery/satellite.js')['regional']
    west,south,east,north=original['bounds']
    w,h=original['w'],original['h']
    x0,y0,x1,y1=BOUNDS
    box=((x0-west)*w/(east-west),(north-y1)*h/(north-south),
         (x1-west)*w/(east-west),(north-y0)*h/(north-south))
    img=Image.open(BytesIO(b64decode(original['image'].split(',',1)[1])))
    tile=img.resize((round(box[2]-box[0]),round(box[3]-box[1])),Image.Resampling.BILINEAR,box=box)
    result=BytesIO();tile.save(result,'WEBP',quality=90,method=4)
    return {"bounds":BOUNDS,"w":tile.width,"h":tile.height,"step":original['step'],
            "source":"https://cloudless.eox.at/documentation/product-list","mosaic":"eox-2016",
            "image":"data:image/webp;base64,"+b64encode(result.getvalue()).decode()}


if __name__=='__main__':
    t=elevation();s=satellite()
    write_literal('data/terrain/sanjiangyuan-group.js','sanjiangyuanGroupElevation',{NAME:t})
    write_literal('data/imagery/sanjiangyuan-group.js','sanjiangyuanGroupSatellite',{NAME:s})
    print(f"{NAME}: {t['w']}x{t['h']} DEM, {s['w']}x{s['h']} RGB")
