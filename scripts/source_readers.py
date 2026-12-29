"""Keep publisher documents separate from photograph republication rights."""
from collections import defaultdict
from datetime import date
import json
import re
from urllib.parse import urlsplit

# Only these documents require scripting to load photographs when scrolled.
# Each was tested without the publisher's cookies, referrer or origin access.
SCRIPTED_DOCUMENTS = frozenset((
    "https://decision01.com/post/b5ca29f5.html#Day-02：泸定-—-新都桥",
    "https://sourcexu.com/yubeng",
    "https://cthks.com/20261214/161690",
    "https://www.cthks.com/20261211/161330",
    "https://www.cthks.com/20261220/162384",
))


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
            if url not in SCRIPTED_DOCUMENTS or item.get('narrow') is not True:
                raise ValueError(f'Unreviewed scripted gallery: {url}')
        elif mode != 'page':
            raise ValueError(f'Unexpected document mode: {url}')
        date.fromisoformat(item['reviewed'])
        if not (all(isinstance(item.get(k), str) and item[k].strip() for k in ('rights', 'verified'))
                and isinstance(item['narrow'], bool) and isinstance(item['terms'], list)
                and all(urlsplit(t).scheme in ('http', 'https') and urlsplit(t).hostname for t in item['terms'])):
            raise ValueError(f'Missing page review: {url}')
        modes[url] = mode if item['narrow'] else mode + '-wide'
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


def check_images(directory, modes, cited):
    """A successful document load cannot vouch for any of its photographs."""
    # check_replacements has already matched this register to the live catalogue.
    uses = reader_uses(json.loads((directory / 'current.json').read_text(encoding='utf-8')))
    latest = {}
    for path in sorted(directory.glob('reader-live-????????.json')):
        report = json.loads(path.read_text(encoding='utf-8'))
        stamp = date.fromisoformat(report['reviewed']).strftime('%Y%m%d')
        if path.name != f'reader-live-{stamp}.json':
            raise ValueError(f'Inconsistent publisher test date: {path}')
        urls = set()
        for row in report['rows'] + report.get('additions', []):
            url = row['url']
            if url in urls:
                raise ValueError(f'Duplicate publisher result: {url}')
            urls.add(url)
            latest[url] = row
    for url in set(cited) | modes.keys():
        row = latest.get(url)
        if not row and url not in modes:
            continue  # A separate, ordinary citation never offered as a dialog.
        if not row or row.get('result') != 'visible' or url not in modes:
            raise ValueError(f'Unverified reader photograph or fallback: {url}')
        mode = modes[url].removesuffix('-wide')
        assigned = row.get('assigned', [])
        if (not uses[url] or not uses[url] <= set(assigned) or len(assigned) != len(set(assigned))):
            raise ValueError(f'Review each reader use and photo number: {url}')
        sizes = row.get(mode, [])
        positions = row.get('positions', [])
        files = row.get('files', [])
        # Desktop then touch, first open and reopen on each. Multiple
        # photos from one article must all be present in each check.
        if (row.get('mode') != mode or not row.get('note', '').strip()
                or not positions or any(type(i) is not int or i < 1 for i in positions)
                or len(set(positions)) != len(positions) or len(files) != len(positions)
                or len(set(files)) != len(files) or any(not name for name in files)
                or len(sizes) != 4 or any(
                    len(batch.split(',')) != len(positions) or
                    any(not re.fullmatch(r'[1-9]\d*×[1-9]\d*', size)
                        for size in batch.split(',')) for batch in sizes)):
            raise ValueError(f'Incomplete reader photograph check: {url}')


def prepare_links(entries, modes):
    for entry in entries:
        if print_publisher(entry['url']):
            raise ValueError(f"Publisher requires link permission: {entry['url']}")
        if 'reader' in entry:
            raise ValueError('Only an exact URL in source-reader.json can open in the reader')
        del entry['dateEvidence']
        if entry['url'] in modes:
            entry['reader'] = modes[entry['url']]
