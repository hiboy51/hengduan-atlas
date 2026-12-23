"""Review and prepare Sentinel-2 L2A windows for the atlas, without editing its catalog.

Requires NumPy, Pillow and Rasterio. Use --list to shortlist scenes, --scene
to inspect the actual SCL footprint, and --output to prepare a review package.
The output JSON contains dem, photo and stats. Keep stats in the review log.
Inspect the rendered terrain and original imagery before inclusion.

Examples
    python scripts/sentinel_scene.py --existing hailuo --list
    python scripts/sentinel_scene.py --existing hailuo --scene S2C_47RQN_20250925_0_L2A
    python scripts/sentinel_scene.py --point 101.8833 30.87931 --scene S2A_47RQQ_20260505_1_L2A \
        --output dist/danba-review.json
"""

import argparse
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from material_dates import cutoff, require_recent, today_in_china
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

from build import PROJECT
from build_detail_tiles import SENTINEL_ITEMS, area_bounds
from build_landmark_elevations import GRIDS, group_only_positions, literal, waypoint_positions
from extend_detail_tiles import crop_grid, inside_parent


CACHE = PROJECT / 'dist' / 'sentinel-cache'
COLORS = ('red', 'green', 'blue')
SCENE = re.compile(r'S2[A-Z]_\d{2}[A-Z]{3}_\d{8}_\d+_L2A')


def _path(cache, tag, params, ext='.json'):
    key = sha256(json.dumps(params, sort_keys=True).encode()).hexdigest()[:20]
    return Path(cache) / (tag + '-' + key + ext)


def _save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(data)
    Path(f.name).replace(path)


def _read_json(url):
    request = Request(url, headers={'User-Agent': 'Hengduan educational atlas'})
    with urlopen(request, timeout=35) as response:
        return json.load(response)


def meta(scene, cache=CACHE):
    if not SCENE.fullmatch(scene):
        raise ValueError(f'Invalid scene identifier {scene}')
    day = datetime.strptime(scene.split('_')[2], '%Y%m%d').date().isoformat()
    require_recent(day, scene)
    path = _path(cache, 'scene', scene)
    cached = path.exists()
    item = json.loads(path.read_text()) if cached else _read_json(f'{SENTINEL_ITEMS}/{scene}')
    if (item['id'] != scene or item['collection'] != 'sentinel-2-l2a'
            or item['properties']['datetime'][:10] != day):
        raise ValueError('Invalid Sentinel metadata')
    if not cached:
        _save(path, json.dumps(item).encode())
    return item


def candidates(point, lo=None, hi=None, cloud=10, limit=100, *, cache=CACHE):
    """Return a bounded shortlist. Scene-level cloud cover does not clear a local window."""
    x, y = point
    today = today_in_china()
    lo = max(lo or '', cutoff(today).isoformat())
    hi = min(hi or today.isoformat(), today.isoformat())
    if lo > hi:
        raise ValueError('Search interval lies outside the five-year window')
    params = {
        'collections': 'sentinel-2-l2a', 'bbox': f'{x-.0001:.6f},{y-.0001:.6f},{x+.0001:.6f},{y+.0001:.6f}',
        'datetime': f'{lo}T00:00:00Z/{hi}T23:59:59Z', 'limit': limit,
        'query': json.dumps({'eo:cloud_cover': {'lt': cloud}}),
    }
    path = _path(cache, 'list', params)
    if path.exists():
        return json.loads(path.read_text())
    search = 'https://earth-search.aws.element84.com/v1/search?' + urlencode(params)
    result = []
    for item in _read_json(search)['features']:
        if item['collection'] != 'sentinel-2-l2a' or not set((*COLORS, 'scl')) <= item['assets'].keys():
            continue
        properties = item['properties']
        if properties.get('earthsearch:boa_offset_applied') is None:
            continue
        _save(_path(cache, 'scene', item['id']), json.dumps(item).encode())
        result.append(dict(id=item['id'], date=properties['datetime'][:10],
                           cloud=properties['eo:cloud_cover'], sun=properties.get('view:sun_elevation', 0),
                           snow=properties.get('s2:snow_ice_percentage')))
    # Prefer higher sun in steep valleys but always screen the local crop separately.
    result.sort(key=lambda item: item['cloud'] + max(58 - item['sun'], 0) * .22)
    _save(path, json.dumps(result).encode())
    return result


def _window(scene, bounds, band, res, lat, cache):
    west, south, east, north = bounds
    if lat is None:
        lat = (south + north) / 2
    width = round((east-west)*111320*math.cos(math.radians(lat))/res)
    height = round((north-south)*111320/res)
    if min(width, height) < 1 or max(width, height) > 8192:
        raise ValueError(f'Invalid raster dimensions {width}×{height}')
    path = _path(cache, band, [scene, list(bounds), width, height], '.npy')
    if path.exists():
        return np.load(path, allow_pickle=False)
    asset = meta(scene, cache)['assets'][band]
    if not asset['href'].startswith('https://sentinel-cogs.s3.us-west-2.amazonaws.com/'):
        raise ValueError('Unexpected imagery host')
    method = Resampling.nearest if band == 'scl' else Resampling.bilinear
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',
                      GDAL_HTTP_TIMEOUT='30', GDAL_HTTP_MAX_RETRY='1', GDAL_HTTP_RETRY_DELAY='1'):
        with rasterio.open(asset['href']) as src:
            if src.nodata != 0:
                raise ValueError(f'Unrecognized source no-data {src.nodata}')
            with WarpedVRT(src, crs='EPSG:4326', transform=from_bounds(*bounds, width, height),
                           width=width, height=height, resampling=method) as crop:
                data = crop.read(1, masked=True).filled(0)
    payload = BytesIO()
    np.save(payload, data, allow_pickle=False)
    _save(path, payload.getvalue())
    return data


def check_scl(scene, bounds, point=None, *, cache=CACHE):
    """SCL at 20 m. nodata and defect count pixels. All coverage statistics are percentages."""
    # https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S2L2A.html
    scl = _window(scene, bounds, 'scl', 20, None, cache)
    h, w = scl.shape
    x, y = w//2, h//2
    if point is not None:
        west, south, east, north = bounds
        x = int((point[0]-west)/(east-west)*w)
        y = int((north-point[1])/(north-south)*h)
        if not (west < point[0] < east and south < point[1] < north):
            raise ValueError('Target outside extent')
    middle = scl[max(0, y-25):y+26, max(0, x-25):x+26]

    def pct(a, values):
        return round(float(np.mean(np.isin(a, values))*100), 5)

    return dict(scene=scene, target=int(scl[y, x]), nodata=int((scl == 0).sum()), defect=int((scl == 1).sum()),
                clouds=pct(scl, [8, 9, 10]), cloud_shadow=pct(scl, [3]), terrain_shadow=pct(scl, [2]),
                snow=pct(scl, [11]), unclassified=pct(scl, [7]), center_clouds=pct(middle, [3, 8, 9, 10]),
                center_shadow=pct(middle, [2]), center_snow=pct(middle, [11]))


def dem(bounds, *, cache=CACHE):
    """Read the same multi-tile Copernicus grid as extend_detail_tiles, snapped to whole arcseconds."""
    path = _path(cache, 'dem', list(bounds))
    if not path.exists():
        west, south, east, north = bounds
        if not (0 < west < east < 180 and 0 < south < north < 90):
            raise ValueError('Expected increasing east longitude and north latitude bounds')
        # Separate range requests avoid truncated multipart GeoTIFF responses.
        with rasterio.Env(GDAL_HTTP_MULTIRANGE='SERIAL', GDAL_HTTP_RETRY_DELAY='1'):
            terrain = crop_grid(bounds)
        _save(path, json.dumps(terrain).encode())
    return json.loads(path.read_text())


def rgb(scene, bounds, res=10, lat=None, *, cache=CACHE, stats=None):
    """Render reflectance using the Hailuogou curve, with extra headroom for bright snow."""
    if res < 10:
        raise ValueError('True-color Sentinel-2 bands have 10 m nominal sampling')
    item = meta(scene, cache)
    applied = item['properties'].get('earthsearch:boa_offset_applied')
    if not isinstance(applied, bool):
        raise ValueError('Unverified BOA offset')

    def channel(name):
        band = item['assets'][name]['raster:bands'][0]
        raw = _window(scene, bounds, name, res, lat, cache)
        # The source COG may already include the correction even when STAC still
        # lists -0.1. See https://github.com/Element84/earth-search/issues/9
        reflectance = raw * band['scale'] + (0 if applied else band.get('offset', 0))
        scaled = np.interp(reflectance, [0, .02, .05, .12, .3, .6, 1, 1.5],
                           [0, .10, .22, .40, .63, .83, .96, 1])
        return np.rint(255*scaled).astype('uint8'), raw == 0

    with ThreadPoolExecutor(3) as pool:
        values, missing = zip(*pool.map(channel, COLORS))
    # A zero in one band is ambiguous. After independently confirming SCL
    # coverage, retain that zero and count it for review. Do not manufacture
    # missing colors using neighbouring pixels. Reject complete RGB gaps.
    invalid = int(np.logical_and.reduce(missing).sum())
    partial = int(np.logical_or.reduce(missing).sum())
    if invalid:
        raise ValueError(f'RGB gaps for {scene}: {invalid} pixels with all channels missing')
    if partial:
        footprint = check_scl(scene, bounds, cache=cache)
        if footprint['nodata'] or footprint['defect']:
            raise ValueError(f'Unverified RGB zeros for {scene}: {footprint}')
    if stats is not None:
        stats.update(affected_rgb_pixels=partial, boa_offset_applied=applied)
    return np.stack(values, axis=-1)


def photo_for_grid(point, scene, bounds, *, cache=CACHE, res=10, max_cloud=0, max_center_cloud=0):
    """Replace imagery alone. Keep the input grid bounds, elevations and coordinates unchanged."""
    stats = check_scl(scene, bounds, point, cache=cache)
    if (stats['nodata'] or stats['defect'] or stats['target'] in (3, 8, 9, 10)
            or stats['center_clouds'] > max_center_cloud or stats['clouds'] + stats['cloud_shadow'] > max_cloud):
        raise ValueError(f'{scene} failed screening: {stats}')
    pixels = rgb(scene, bounds, res, point[1], cache=cache, stats=stats)
    encoded = BytesIO()
    Image.fromarray(pixels).save(encoded, 'WEBP', quality=92, method=4)
    height, width = pixels.shape[:2]
    photo = dict(bounds=bounds, w=width, h=height, step=res, source=f'{SENTINEL_ITEMS}/{scene}',
                 acquired=meta(scene, cache)['properties']['datetime'][:10], footprint='scl',
                 rendering='reflectance',
                 image='data:image/webp;base64,' + b64encode(encoded.getvalue()).decode())
    return photo, stats


def build(name, point, scene, size=6, parent=None, label=None, bounds=None, *, cache=CACHE,
          parent_bounds=None, res=10, max_cloud=0):
    """Prepare a (terrain, satellite, review) tuple for an independently checked scene ID."""
    if bounds is None:
        bounds = inside_parent(point, parent_bounds, size) if parent_bounds else area_bounds(point, (size, size))
    terrain = dem(bounds, cache=cache)
    bounds = terrain['bounds']
    terrain['label'] = label or name
    if parent:
        terrain['parent'] = parent
    if parent_bounds:
        w, s, e, n = parent_bounds
        if not (w < bounds[0] < bounds[2] < e and s < bounds[1] < bounds[3] < n):
            raise ValueError(f'{name} extends beyond its parent')
    photo, stats = photo_for_grid(point, scene, bounds, res=res, max_cloud=max_cloud, cache=cache)
    return terrain, photo, stats


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    location = parser.add_mutually_exclusive_group(required=True)
    location.add_argument('--existing', help='Atlas landmark or group member ID, without core-')
    location.add_argument('--point', type=float, nargs=2, metavar=('LON', 'LAT'), help='WGS84 coordinates')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--list', action='store_true', help='List recent candidates ordered by cloud and sun')
    mode.add_argument('--scene', help='Exact Earth Search scene ID to screen')
    parser.add_argument('--cache', type=Path, default=CACHE)
    parser.add_argument('--size', type=float, default=6, help='Approximate crop width in km for a new point')
    parser.add_argument('--max-cloud', type=float, default=0,
                        help='Maximum cloud and cloud shadow percentage for the whole crop.')
    parser.add_argument('--max-center-cloud', type=float, default=0,
                        help='Central kilometre cloud percentage after visual review. Target must remain clear.')
    parser.add_argument('--output', type=Path, help='Prepare a review JSON instead of only screening the scene')
    args = parser.parse_args()
    if args.output and args.list:
        parser.error('--output requires a scene ID')
    if args.size <= 0 or not 0 <= args.max_cloud <= 100 or not 0 <= args.max_center_cloud <= .4:
        parser.error('Invalid size or cloud percentage')
    point = args.point
    if args.existing:
        point = (waypoint_positions() | group_only_positions()).get(args.existing)
        if not point:
            parser.error('Unknown landmark')
    if args.list:
        print(json.dumps(candidates(point, cache=args.cache), indent=2))
        return
    if args.existing:
        key = 'core-' + args.existing
        for name in GRIDS:
            terrain = literal('data/terrain/' + name).get(key)
            if terrain:
                break
        else:
            parser.error('Missing core grid')
    else:
        terrain = dem(area_bounds(point, (args.size, args.size)), cache=args.cache)
    bounds = terrain['bounds']
    if args.output:
        photo, stats = photo_for_grid(point, args.scene, bounds, cache=args.cache, max_cloud=args.max_cloud,
                                            max_center_cloud=args.max_center_cloud)
        package = dict(dem=terrain, photo=photo, stats=stats)
        _save(args.output, json.dumps(package, ensure_ascii=False, separators=(',', ':')).encode())
    else:
        stats = check_scl(args.scene, bounds, point, cache=args.cache)
    print(json.dumps(stats, indent=2))


if __name__ == '__main__':
    main()
