"""Fetch a bounded Mapzen Terrarium DEM and reproject to a north-up geographic node grid.
Run with Python 3.10+, numpy, and Pillow. Build the 1800 × 1800 optional atlas hillshade. Cache source tiles in dist/.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib, math, json, time, threading, http.client
from io import BytesIO

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'dist' / 'relief-sources'
BBOX = (95.2, 25.25, 104.95, 33.94)
Z = 9
N = 256*(1 << Z)
HOST = 's3.amazonaws.com'
PREFIX = f'/elevation-tiles-prod/terrarium/{Z}'
LOCAL = threading.local()
HEADERS = {'User-Agent': 'HengduanAtlas/1.0 (regional DEM, offline geographic atlas)'}

def fetch(key):
    x,y=key
    path = ROOT/'cache'/str(Z)/str(x)/f'{y}.png'
    path.parent.mkdir(parents=True,exist_ok=True)
    for attempt in range(5):
        try:
            if path.exists():
                blob=path.read_bytes()
            else:
                if not getattr(LOCAL,'http',None):
                    LOCAL.http=http.client.HTTPSConnection(HOST,timeout=18)
                LOCAL.http.request('GET',f'{PREFIX}/{x}/{y}.png',headers=HEADERS)
                result=LOCAL.http.getresponse()
                blob=result.read()
                if result.status!=200:
                    raise ValueError(f'HTTP {result.status}')
            with Image.open(BytesIO(blob)) as im:
                if im.mode != 'RGB' or im.size != (256,256):
                    raise ValueError(f'Unexpected Terrarium data {im.mode} {im.size}')
                pixels=np.asarray(im,dtype=np.float32)
            tile=pixels[:,:,0]*256+pixels[:,:,1]+pixels[:,:,2]/256-32768
            if tile.min() < 0: print(f'Below sea level at {x}/{y}: {int((tile<0).sum())} pixels',flush=True)
            if tile.min() < -12000 or tile.max() > 9000:
                raise ValueError(f'Unexpected regional elevation range {tile.min()} … {tile.max()}')
            if not path.exists():
                path.write_bytes(blob)
            return x,y,tile,len(blob),hashlib.sha256(blob).hexdigest()
        except Exception as exc:
            if getattr(LOCAL,'http',None):
                LOCAL.http.close()
                LOCAL.http=None
            if attempt==4:
                raise RuntimeError(f'Could not read {x}/{y}.png') from exc
            time.sleep(0.4*2**attempt)

def mercator(lon,lat):
    # Index zero lies at the centre of the northwestern world pixel.
    return ((lon+180)/360*N-0.5,(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)*N/2-0.5)

def project(mosaic,origin,w,h,filter_small=False):
    west,south,east,north=BBOX
    x,y=mercator(np.linspace(west,east,w),np.linspace(north,south,h))
    x-=origin[0]; y-=origin[1]
    if filter_small:
        # Separable low pass on the source before sampling at ~half resolution.
        temp=mosaic.copy()
        temp[:,1:-1]=(mosaic[:,:-2]+mosaic[:,1:-1]*2+mosaic[:,2:])*0.25
        mosaic=temp.copy()
        mosaic[1:-1]=(temp[:-2]+temp[1:-1]*2+temp[2:])*0.25
        del temp
    ix,iy=x.astype(int),y.astype(int)
    assert 1<=ix.min() and ix.max()+2<mosaic.shape[1]
    assert 1<=iy.min() and iy.max()+2<mosaic.shape[0]
    wx=(x-ix).astype('f4')
    wy=(y-iy).astype('f4')[:,None]
    arr=np.empty((h,w),dtype='f4')
    for offset in range(0,h,128):
        rows=slice(offset,offset+128)
        j=iy[rows,None]
        upper=mosaic[j,ix]*(1-wx)+mosaic[j,ix+1]*wx
        lower=mosaic[j+1,ix]*(1-wx)+mosaic[j+1,ix+1]*wx
        arr[rows]=upper*(1-wy[rows])+lower*wy[rows]
    assert np.isfinite(arr).all()
    return arr

def main():
    west,south,east,north=BBOX
    X,Y=mercator(west,north)
    A,B=mercator(east,south)
    x0,y0=math.floor((X-2)/256),math.floor((Y-2)/256)
    x1,y1=math.floor((A+2)/256),math.floor((B+2)/256)
    raw=np.empty(((y1-y0+1)*256,(x1-x0+1)*256),'f4')
    tasks=[(i,j) for j in range(y0,y1+1) for i in range(x0,x1+1)]
    audit={}
    print(f'Fetching {len(tasks)} tiles from {HOST}{PREFIX}',flush=True)
    with ThreadPoolExecutor(max_workers=7) as pool:
        for count,(x,y,grid,size,sha) in enumerate(pool.map(fetch,tasks),1):
            r,c=(y-y0)*256,(x-x0)*256
            raw[r:r+256,c:c+256]=grid
            audit[f'{x}/{y}.png']={'bytes':size,'sha256':sha}
            if count%25==0:
                print(f'{count}/{len(tasks)}',flush=True)
    info=dict(url=f'https://{HOST}{PREFIX}/',bytes=sum(v['bytes'] for v in audit.values()),tiles=audit)
    (ROOT/'manifest.json').write_text(json.dumps(info,indent=2)+'\n')
    original = Path(__file__).resolve().parents[1] / 'data/terrain/atlas-shade.json'
    review = json.loads(original.read_text())
    if review['tiles'] != {key: value['sha256'] for key, value in audit.items()}:
        raise ValueError('Terrain source changed. Review dist/relief-sources/manifest.json before rebuilding.')
    # Filter isolated negative outliers on this inland plateau; retain original files and a change log.
    outliers=[]
    for i,j in zip(*np.where(raw<0)):
        window=raw[max(0,i-1):i+2,max(0,j-1):j+2]
        valid=window[window>=0]
        assert valid.size>=3
        outliers.append([int(i),int(j),float(raw[i,j]),float(np.median(valid))])
    for i,j,old,new in outliers:
        raw[i,j]=new
    (ROOT/'negative-outliers.json').write_text(json.dumps(outliers,indent=2)+'\n')
    origin=(x0*256,y0*256)
    assert outliers == review['negativeCells']
    assert list(BBOX) == review['bounds']
    shade(project(raw,origin,*review['pixels'],True))


def blur(array, radius):
    """Normalised separable box filter with reflected boundaries."""
    for axis in range(2):
        width = 2 * radius + 1
        padding = [(0, 0), (0, 0)]
        padding[axis] = (radius + 1, radius)
        total = np.pad(array, padding, mode='reflect').cumsum(axis=axis, dtype=np.float64)
        array = ((total[width:] - total[:-width]) if axis == 0 else
                 (total[:, width:] - total[:, :-width])) / width
    return array.astype(np.float32)


def shade(h):
    """Pack eight-way shading, crest prominence and a colour ramp for the map."""
    # Angular horizon in eight azimuths. The NW quadrant also occludes direct light.
    rows, cols = h.shape
    west, south, east, north = BBOX
    dx = (111320*np.cos(np.radians(np.linspace(north,south,rows)))[:,None]*(east-west)/(cols-1)).astype('f4')
    dy = 111320*(north-south)/(rows-1)
    edge = np.pad(h, 48, mode='reflect')
    occlusion = np.zeros_like(h)
    cast = np.zeros_like(h)
    for x,y in [(-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)]:
        sky = np.zeros_like(h)
        length = np.hypot(x*dx, y*dy)
        for step in (1,2,3,5,8,13,21,32,48):
            i,j = 48+y*step,48+x*step
            sky = np.maximum(sky, (edge[i:i+rows,j:j+cols]-h)/(length*step))
        occlusion += np.arctan(sky)/8
        if x == -1 and y in (-1,0):
            cast += np.clip((sky-.165)/.23,0,1)*(.75 if y else .25)
    def sun(plane):
        sy,sx = np.gradient(plane)
        p,q = sx/dx,sy/dy
        return (.77*p + .57*q + .28)/np.sqrt(1 + p*p + q*q)
    # Local rock faces and a second, softer source for the overall ridgeline.
    ridge = np.tanh((h - blur(h,8))/365)
    value = .51 + .84*(sun(h)-.28) + .50*(sun(blur(h,3))-.28) - .20*cast
    value += .085*ridge + .49*(.10-occlusion)
    # WebP subsamples chroma. Put fine relief in luma, reserving colour
    # differences for broad ridge shape and elevation tint. The two
    # differences are never used for readings, geometry or contours.
    light = .17 + .66 * np.clip(value, 0, 1)
    channels = np.stack((light + .14 * ridge, light, light + .36 * (h / 7200 - .5)), axis=-1)
    values = (channels * 255).round().clip(0, 255).astype('uint8')
    output = Path(__file__).resolve().parents[1] / 'data/terrain/atlas-shade.webp'
    Image.fromarray(values).save(output, 'WEBP', quality=78, method=6)
    print(output, output.stat().st_size, hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
