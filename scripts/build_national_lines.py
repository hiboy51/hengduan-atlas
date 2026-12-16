#!/usr/bin/env python3
"""Build a small-scale China location key from Natural Earth and Tianditu data.

    python3 scripts/build_national_lines.py --cache dist/rc2-border --output data/terrain/national-lines.json

No GIS dependencies. The SHA-256 pins and local ZIP cache make a rebuild
deterministic. Only the optional source regeneration downloads data.
"""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from math import hypot
from pathlib import Path
from struct import iter_unpack, unpack_from
from urllib.request import urlopen
from zipfile import ZipFile

COUNTRY_NAME = 'ne_10m_admin_0_countries_chn'
COUNTRY_SHA256 = '16e7589083527d01208b9f645fc8643c767170258e9d13b59d37bc5a1f6a8758'


def records(cache):
    """Read just the WGS84 xy rings and sovereign-code field of the pinned SHP."""
    name = COUNTRY_NAME
    source = cache / 'countries.zip'
    if source.exists():
        raw = source.read_bytes()
    else:
        with urlopen(f'https://naturalearth.s3.amazonaws.com/10m_cultural/{name}.zip', timeout=45) as stream:
            raw = stream.read(6000000)
    if sha256(raw).hexdigest() != COUNTRY_SHA256:
        raise ValueError('Unexpected Natural Earth source ' + str(source))
    if not source.exists():
        source.write_bytes(raw)
    with ZipFile(BytesIO(raw)) as z:
        assert z.read(name + '.VERSION.txt').decode().strip() == '5.1.1'
        dbf = z.read(name + '.dbf')
        shp = z.read(name + '.shp')
    count, start, stride = unpack_from('<IHH', dbf, 4)
    off = 1
    fields = {}
    for p in range(32, start - 1, 32):
        title = dbf[p:p + 11].split(b'\0')[0].decode()
        width = dbf[p + 16]
        fields[title] = slice(off, off + width)
        off += width
    pos = 100
    for i in range(count):
        row = dbf[start + stride * i:start + stride * (i + 1)]
        idx, size = unpack_from('>II', shp, pos)
        pos += 8
        assert idx == i + 1 and unpack_from('<i', shp, pos)[0] == 5
        west, south, east, north, n, length = unpack_from('<ddddII', shp, pos + 4)
        if not (west > 136 or south > 54 or east < 72 or north < 3):
            offsets = unpack_from(f'<{n}I', shp, pos + 44) + (length,)
            points = list(iter_unpack('<dd', shp[pos + 44 + 4 * n:pos + size * 2]))
            assert len(points) == length
            for a, b in zip(offsets, offsets[1:]):
                yield row[fields['SOV_A3']] == b'CH1', points[a:b]
        pos += size * 2


def outlines(cache):
    """Dissolve duplicate edges between mainland, Hong Kong and Macao.

    Shared edges with a *different* sovereign are land borders. No ocean
    section is ever joined to a land border by a synthetic straight chord.
    """
    edges, others = {}, set()
    removed = 0
    for own, ring in records(cache):
        points = [(round(x, 7), round(y, 7)) for x, y in ring]
        assert points[0] == points[-1]
        for a, b in zip(points, points[1:]):
            if a == b:
                continue
            if not own:
                others.add((b, a))
            elif (b, a) in edges:
                del edges[b, a]
                removed += 1
            else:
                edges[a, b] = True
    next_point = dict(edges.keys())
    assert removed == 14 and len(next_point) == len(edges)
    rings = []
    while next_point:
        point = next(iter(next_point))
        ring = [point]
        while point in next_point:
            point = next_point.pop(point)
            ring.append(point)
        assert ring[0] == ring[-1]
        rings.append(ring)
    main, hainan, taiwan, *islands = sorted(rings, key=len, reverse=True)
    assert [len(p) for p in (main, hainan, taiwan)] == [12013, 671, 406]
    shared = [(a, b) in others for a, b in zip(main, main[1:])]
    i, j = [i for i, same in enumerate(shared) if shared[i - 1] != same]
    assert not shared[i] and shared[j] and sum(shared) == 5801
    assert 124 < main[i][0] < 125 and 107 < main[j][0] < 108
    return main[j:] + main[1:i + 1], main[i:j + 1], hainan, taiwan, islands


def simplify(line, tolerance):
    """Douglas–Peucker, endpoints fixed, in atlas degrees at 29°N."""
    if len(line) < 3:
        return line
    first, last = line[0], line[-1]
    dx, dy = (last[0] - first[0]) * .8746, last[1] - first[1]
    length_sq = dx * dx + dy * dy
    best, index = tolerance, None
    for i in range(1, len(line) - 1):
        x, y = (line[i][0] - first[0]) * .8746, line[i][1] - first[1]
        t = max(0, min(1, (x * dx + y * dy) / length_sq)) if length_sq else 0
        distance = hypot(x - dx * t, y - dy * t)
        if distance > best:
            best, index = distance, i
    if index is None:
        return [first, last]
    return simplify(line[:index + 1], tolerance)[:-1] + simplify(line[index:], tolerance)


def rounded(points):
    return [(round(x, 3), round(y, 3)) for x, y in points]


def crossing(points):
    """Return the first pair of crossing chords, if any, after rounding."""
    def orient(a, b, p):
        return (p[1] - a[1]) * (b[0] - a[0]) - (p[0] - a[0]) * (b[1] - a[1])

    segments = [(min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1]), i, a, b)
                for i, (a, b) in enumerate(zip(points, points[1:]))]
    segments.sort()
    for k, (_, xmax, ymin, ymax, i, a, b) in enumerate(segments):
        for j in range(k + 1, len(segments)):
            x, _, y, top, h, c, d = segments[j]
            if x > xmax:
                break
            if y > ymax or top < ymin or abs(i - h) < 2 or abs(i - h) == len(points) - 2:
                continue
            if orient(a, b, c) * orient(a, b, d) <= 0 and orient(c, d, a) * orient(c, d, b) <= 0:
                return i, h


def clean_coast(source):
    """Refine self-intersections at narrow bays with points from the same shore."""
    path = simplify(source, .045)
    indices = {point: i for i, point in enumerate(source)}
    indices[source[0]] = 0
    for _ in range(256):
        rounded_path = rounded(path)
        clashes = crossing(rounded_path)
        if not clashes:
            return rounded_path
        changed = False
        for j in sorted(clashes, reverse=True):
            a = indices[path[j]]
            b = indices[path[j + 1]] if j + 2 < len(path) else len(source) - 1
            if b > a + 1:
                path.insert(j + 1, source[(a + b) // 2])
                changed = True
        if not changed:
            raise ValueError('Cannot resolve self-intersection')
    raise ValueError('Coast refinement did not converge')


def maritime_lines(cache):
    """Use only the ten disjoint maritime arcs in the Tianditu-derived file.

    Packaging: Copyright (c) 2025 JayMuShui, MIT. See license notice and
    geographic provenance in the atlas credits. No connecting chords.
    """
    source = cache / 'tiandi-data.json'
    url = ('https://cdn.jsdelivr.net/gh/JayMuShui/chinese-global-compliant-geodata@main/'
           'src/geojson/countries/as/chn/global/chn-level-1.json')
    if source.exists():
        raw = source.read_bytes()
    else:
        with urlopen(url, timeout=45) as stream:
            raw = stream.read(3000000)
    if sha256(raw).hexdigest() != '11c45e97b70165dfb2bc0c5c8e428108a4723d055e8ffa1663b5eb05783e15d3':
        raise ValueError('Unexpected boundary input ' + str(source))
    if not source.exists():
        source.write_bytes(raw)
    feature = json.loads(raw)['features'][40]
    assert feature['properties']['name'] == '境界线'
    assert feature['geometry']['type'] == 'MultiLineString'
    sea = [rounded(simplify(line, .002)) for line in feature['geometry']['coordinates']]
    assert len(sea) == 10 and all(p[0] != p[-1] for p in sea)
    assert sea[-1] == [(122.817, 24.658), (122.66, 23.669)]
    return sea


def build(cache):
    land, coast, hainan, taiwan, islands = outlines(cache)
    line = rounded(simplify(land, .046))
    shores = [clean_coast(p) for p in (coast, hainan, taiwan)]
    rings = [line + shores[0][1:], *shores[1:]]
    assert all(r[0] == r[-1] and not crossing(r) for r in rings)
    assert all(a != b for r in rings for a, b in zip(r, r[1:]))
    # Point symbols, not connected outlines or area estimates, for tiny islands.
    points = rounded([(sum(x for x, y in p[:-1]) / (len(p) - 1),
                       sum(y for x, y in p[:-1]) / (len(p) - 1)) for p in islands])
    assert any(123.4 < x < 123.9 and 25.6 < y < 26 for x, y in points)
    assert any(111 < x < 113 and 15 < y < 17 for x, y in points)
    assert any(114 < x < 116 and 9 < y < 12 for x, y in points)
    # Independent published locations. Points represent islands and reefs
    # at map scale, not assertions that a shoal rises above sea level.
    points.extend(rounded([
        (123 + 28.4 / 60, 25 + 44.6 / 60),  # 钓鱼岛
        (124 + 33.5 / 60, 25 + 55.3 / 60),  # 赤尾屿
        (116 + 43 / 60, 20 + 42 / 60),      # 东沙岛
        (117 + 50.9 / 60, 15 + 8.1 / 60),   # 黄岩岛 1 号基点
        (112 + 17 / 60, 3 + 58 / 60),       # 曾母暗沙主礁
    ]))
    sea = maritime_lines(cache)
    return dict(land=[line], coast=shores, maritime=sea, islets=points), rings


def write(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    raw = (json.dumps(data, separators=(',', ':')) + '\n').encode()
    path.write_bytes(raw)
    print(path, len(raw), sha256(raw).hexdigest())


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--cache', type=Path, default=Path('dist/rc2-border'))
    cli.add_argument('--output', type=Path, default=Path('data/terrain/national-lines.json'))
    args = cli.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    data, rings = build(args.cache)
    write(args.output, data)
    write(args.cache / 'main-rings.json', rings)
