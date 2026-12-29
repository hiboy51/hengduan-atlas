"""Keep publisher documents separate from photograph republication rights."""
from collections import defaultdict
from datetime import date
from functools import lru_cache
import json
import re
from typing import NamedTuple
from urllib.parse import unquote, urlsplit

if __package__:
    from . import material_dates
else:
    import material_dates

# Only this exact article needs scripts to show the image on arrival.
SCRIPTED_DOCUMENTS = frozenset(("https://www.cthks.com/20261211/161330#post-161330",))


class ReviewedPage(NamedTuple):
    mode: str
    fit: list
    reviewed: str


def print_publisher(url):
    """Cite these works by name and date only. Keep editorial URLs in the ledger."""
    host = (urlsplit(url).hostname or '').rstrip('.')
    # 川观新闻 publishes a separate user agreement.
    if host == 'cbgc.scol.com.cn':
        return None
    for domain, publisher in (('scol.com.cn', '四川在线'), ('chinanews.com.cn', '中国新闻网'),
                              ('chinanews.com', '中国新闻网'), ('cpanet.org.cn', '中国摄影家协会')):
        if host == domain or host.endswith('.' + domain):
            return publisher
    return None


def printed_sources(path):
    rows = json.loads(path.read_text(encoding='utf-8'))
    return {url: [publisher, source['published']] for url, source in rows.items()
            if (publisher := print_publisher(url))}


def reviewed_pages(path):
    pages = json.loads(path.read_text(encoding='utf-8'))
    modes = {}
    for url, item in pages.items():
        parsed = urlsplit(url)
        if (parsed.scheme != 'https' or not parsed.hostname or parsed.netloc != parsed.hostname
                or any(ord(c) <= 32 or c == '\\' for c in url) or print_publisher(url)
                or (parsed.query and not (
                    (parsed.hostname == 'nightchina.net' and re.fullmatch(r'p=[0-9]+', parsed.query))
                    or (parsed.hostname == 'wangchuan0123.blogspot.com' and parsed.query == 'm=1')))):
            raise ValueError(f'Invalid original page: {url}')
        mode = item['mode']
        if mode == 'gallery':
            if url not in SCRIPTED_DOCUMENTS:
                raise ValueError(f'Unreviewed scripted gallery: {url}')
        elif mode != 'page':
            raise ValueError(f'Unexpected document mode: {url}')
        date.fromisoformat(item['reviewed'])
        fit = item.get('fit')
        # Height of the complete picture as a percentage of frame width,
        # plus the space the publisher puts above it. Zero uses a fixed
        # minimum page height for sites with different mobile breakpoints.
        if not (isinstance(fit, list) and len(fit) == 2 and all(type(n) is int for n in fit)
                and 0 <= fit[0] <= 300 and 0 <= fit[1] <= 1200 and any(fit)):
            raise ValueError(f'Missing original page layout: {url}')
        if not (all(isinstance(item.get(k), str) and item[k].strip() for k in ('rights', 'verified'))
                and item['narrow'] is True and isinstance(item['terms'], list)
                and all(urlsplit(t).scheme in ('http', 'https') and urlsplit(t).hostname for t in item['terms'])):
            raise ValueError(f'Missing page review: {url}')
        modes[url] = ReviewedPage(mode, fit, item['reviewed'])
    return modes


def reader_uses(register):
    """Count a numbered picture, its map role and each chapter reference separately."""
    uses = defaultdict(set)
    for scope, url in register['uses']:
        uses[url].add(scope)
    for scope, url in register['sources']:
        if not scope.startswith(('external/', 'illustration/')):
            continue
        # Single-image originals have no section or number in the caption.
        if all('use/' + scope != key.partition('@')[0] for key in uses[url]):
            uses[url].add('use/' + scope)
    return uses


def image_key(name):
    """Allow different srcset sizes of one photograph, never a different gallery item."""
    return re.sub(r'-\d+x\d+(?=\.[^.]+$)', '', name)


def check_landing(result, expected):
    view, box, decoded, visible = (result.get(key) for key in ('view', 'box', 'decoded', 'visible'))
    for values, length in ((view, 2), (box, 4), (decoded, 2), (visible, 2)):
        if not (isinstance(values, list) and len(values) == length and all(type(n) is int for n in values)):
            return False
    x, y, width, height = box
    scale = result.get('scale')
    return (result.get('passed') is True and 'error' not in result
            and type(result.get('ms')) is int and 1800 <= result['ms'] < 150000
            and type(result.get('gestures')) is int and result['gestures'] == 0
            and result.get('clear') is True and result.get('unobstructed') is True
            and result.get('hits') == 49 and min(decoded) > 100
            and type(scale) in (int, float) and 0 < scale <= 1
            and abs(width - visible[0]) <= 1 and abs(height - visible[1]) <= 1
            and visible[0] * scale >= 140 and visible[1] * scale >= 80
            and x >= -1 and y >= -1 and x + width <= view[0] + 1 and y + height <= view[1] + 1
            and isinstance(result.get('file'), str) and image_key(result['file']) == image_key(expected))


def document_key(url):
    return unquote(url.partition('#')[0])


@lru_cache(maxsize=1)
def entrance_index(root):
    """Follow the catalogue, not just the successfully recorded browser paths."""
    content = root / 'content'
    groups = {'gongga': material_dates.read_literal(content / 'gongga-group.js'),
              **material_dates.read_literal(content / 'other-peak-groups.js'),
              **material_dates.read_literal(content / 'travel-groups.js')}
    # The remaining inline group uses literal member data. The browser
    # check independently expands the actual JS catalogue and legacy URLs.
    inline = (root / 'src/map/groups.js').read_text(encoding='utf-8')
    yala = re.search(r'\byala:\s*\{.*?\bmembers:\s*(\[.*?\])\s*,\s*sources:', inline, re.S)
    if not yala:
        raise ValueError('Missing inline Yala group members')
    groups['yala'] = {'members': material_dates.static_object(yala[1])}
    members, group_only = defaultdict(set), set()
    for group, record in groups.items():
        for member in record['members']:
            key = member.get('place') or member['id']
            if not member.get('place'):
                group_only.add(key)
            members[key].add('#group=' + group + '&member=' + (member.get('id') or key))
    articles = {article['id']: '#topic=' + topic + '&article=' + article['id']
                for topic, section in material_dates.column_library().items() for article in section['articles']}
    return members, group_only, articles


def required_routes(use):
    parts = use.partition('@')[0].split('/')
    if len(parts) < 4:
        return set()
    kind, key = parts[1:3]
    members, group_only, articles = entrance_index(material_dates.ROOT)
    if kind in ('article', 'illustration'):
        return {articles[key]} if key in articles else set()
    if kind != 'external':
        return set()
    return members.get(key, set()) | (set() if key in group_only else {'#place=' + key})


def route_matches(use, entry):
    # An explicit satellite view may be checked in addition to the default.
    if use.startswith('use/external/'):
        entry = entry.removesuffix('&view=photo')
    return entry in required_routes(use)


def check_images(directory, modes, cited):
    """A whole document, a decoded thumbnail or a scroll to a photo is insufficient."""
    uses = reader_uses(json.loads((directory / 'current.json').read_text(encoding='utf-8')))
    latest, tried = {}, set()
    # Alphabetic suffixes preserve earlier reviews when a second check is
    # necessary on the same day. Old failures still forbid a link fallback.
    for path in sorted(directory.glob('reader-live-????????*.json')):
        report = json.loads(path.read_text(encoding='utf-8'))
        stamp = date.fromisoformat(report['reviewed']).strftime('%Y%m%d')
        if not re.fullmatch(rf'reader-live-{stamp}[a-z]?\.json', path.name):
            raise ValueError(f'Inconsistent publisher test date: {path}')
        urls = set()
        for row in report['rows'] + report.get('additions', []):
            url = row['url']
            if url in urls:
                raise ValueError(f'Duplicate publisher result: {url}')
            urls.add(url)
            latest[url] = (row, report['reviewed'])
            tried.add(document_key(url))
    for url in set(cited) | modes.keys():
        if url not in modes and document_key(url) not in tried:
            continue  # A separate citation never offered as a dialog.
        row, reviewed = latest.get(url, ({}, None))
        if (row.get('result') != 'visible' or url not in modes
                or 'error' in row or row.get('passed', True) is not True):
            raise ValueError(f'Unverified reader photograph or fallback: {url}')
        page = modes[url]
        routes = row.get('routes', [])
        assigned = [(r.get('use'), r.get('entry')) for r in routes]
        if (not uses[url] or uses[url] != {use for use, entry in assigned}
                or len(assigned) != len(set(assigned))
                or any((use, entry) not in assigned for use in uses[url] for entry in required_routes(use))
                or not all(isinstance(entry, str) and route_matches(use, entry) for use, entry in assigned)):
            raise ValueError(f'Review each reader use and photo number: {url}')
        files, positions = row.get('files', []), row.get('positions', [])
        # A single deep link may serve several roles for the same photograph.
        if (not row.get('selector') or not row.get('note', '').strip()
                or row.get('mode') != page.mode or page.reviewed > reviewed or row.get('fit') != page.fit
                or len(files) != 1 or not isinstance(files[0], str) or not files[0].strip()
                or len(positions) != 1 or type(positions[0]) is not int or positions[0] < 1):
            raise ValueError(f'Incomplete reader photograph check: {url}')
        expected = [('desktop', 'first'), ('desktop', 'reopen'), ('touch', 'first'), ('touch', 'reopen')]
        for route in routes:
            checks = route.get('checks', [])
            if ('error' in route or route.get('passed', True) is not True
                    or [(r.get('device'), r.get('open')) for r in checks] != expected
                    or not all(check_landing(r, files[0]) for r in checks)):
                raise ValueError(f"Photo must be directly visible on first open and reopen: {route['entry']} {url}")


def check_pairs(photos, references, pages):
    """An album is one existing place or observation picture plus one alternate."""
    def labels(pair):
        return (isinstance(pair, list) and len(pair) == 2 and
                all(isinstance(label, str) and label.strip() for label in pair) and pair[0].strip() != pair[1].strip())

    def observation(key):
        name = key + '-view'
        return None if name in material_dates.viewpoint_ids() else photos.get(name)

    for key, photo in photos.items():
        if key.endswith('--second'):
            main = key.removesuffix('--second')
            if (main not in photos or photos[main].get('context') or not labels(photo.get('pair'))
                    or any(photo.get(k) for k in ('context', 'alsoObservation', 'original'))
                    or observation(main) or material_dates.landmark_photo_role(main)[1] != 'place'
                    or (photo['url'], photo.get('frameAt')) == (photos[main]['url'], photos[main].get('frameAt'))):
                raise ValueError(f'Invalid second landmark photograph: {key}')
        elif 'pair' in photo:
            raise ValueError(f'Put the two labels on the second photograph: {key}')
    for key, group in references.items():
        readers = [item for item in group if item['url'] in pages]
        for item in group:
            if 'pair' in item and item['url'] not in pages:
                raise ValueError(f'An ordinary link cannot be paired: {key}')
        place, view = photos.get(key), observation(key)
        both = place and (place.get('alsoObservation') or (view and place['url'] == view['url']))
        primary = [photo for photo in (place, None if both else view) if photo and not photo.get('context')]
        for item in readers:
            role = item['role']
            if not item.get('supplement') and (both or (role == 'observation' and view)
                    or (role == 'place' and place) or (role == 'both' and place and view)):
                raise ValueError(f'Original photograph hidden by another image: {key}')
        if readers and key + '--second' in photos:
            raise ValueError(f'Conflicting second photographs: {key}')
        if readers and primary:
            if len(readers) != 1 or len(primary) != 1 or not labels(readers[0].get('pair')):
                raise ValueError(f'Missing paired photograph labels: {key}')
        elif any('pair' in item for item in readers):
            raise ValueError(f'No image to pair with this source: {key}')


def prepare_links(entries, modes):
    for entry in entries:
        if print_publisher(entry['url']):
            raise ValueError(f"Publisher requires link permission: {entry['url']}")
        if 'reader' in entry or 'fit' in entry:
            raise ValueError('Only an exact URL in source-reader.json can open in the reader')
        del entry['dateEvidence']
        if entry['url'] in modes:
            page = modes[entry['url']]
            entry['reader'], entry['fit'] = page.mode, page.fit
