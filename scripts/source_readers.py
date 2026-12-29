"""Keep publisher documents separate from photograph republication rights."""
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
        elif mode == 'caption':
            if not re.fullmatch(r'https://www\.scph\.cn/media/[0-9]+', url):
                raise ValueError(f'Unexpected caption page: {url}')
        elif mode not in ('text', 'page'):
            raise ValueError(f'Unexpected document mode: {url}')
        date.fromisoformat(item['reviewed'])
        if not (all(isinstance(item.get(k), str) and item[k].strip() for k in ('rights', 'verified'))
                and isinstance(item['narrow'], bool) and isinstance(item['terms'], list)
                and all(urlsplit(t).scheme in ('http', 'https') and urlsplit(t).hostname for t in item['terms'])):
            raise ValueError(f'Missing page review: {url}')
        modes[url] = mode if item['narrow'] else mode + '-wide'
    return modes


def prepare_links(entries, modes):
    for entry in entries:
        if print_publisher(entry['url']):
            raise ValueError(f"Publisher requires link permission: {entry['url']}")
        if 'reader' in entry:
            raise ValueError('Only an exact URL in source-reader.json can open in the reader')
        del entry['dateEvidence']
        if entry['url'] in modes:
            entry['reader'] = modes[entry['url']]
