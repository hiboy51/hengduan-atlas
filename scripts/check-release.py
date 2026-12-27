"""Check the exact public atlas package and probe matching files on one or more hosts."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
import re
from urllib.parse import urljoin
from urllib.request import Request, urlopen
from zipfile import ZipFile


def referenced_asset(names, key, extension):
    # Match a complete asset key. core-yala-youcuo is not core-yala.
    pattern = re.compile(rf'tiles/{re.escape(key)}-[a-f0-9]{{12}}\.{extension}')
    matches = [name for name in names if pattern.fullmatch(name)]
    if len(matches) != 1:
        raise ValueError(f'Expected one referenced {key} asset, found {matches}')
    return matches[0]


def release(root):
    # Ignore old hashed files left by incremental local builds. Only follow the
    # runtime and image references in this specific version of the atlas.
    entry = (root / 'index.html').read_bytes()
    runtime, = re.findall(rb'<script defer src="(tiles/atlas-[a-f0-9]{12}\.js)"', entry)
    runtime = runtime.decode()
    assets = {name.decode() for name in re.findall(
        rb'"(tiles/[a-z0-9-]+-[a-f0-9]{12}\.(?:json|webp|bin|svg|png))"', entry + (root / runtime).read_bytes())}
    names = {'index.html', runtime, *assets}
    digests = {name: sha256((root / name).read_bytes()).hexdigest() for name in sorted(names)}
    for name in names - {'index.html'}:
        if not digests[name].startswith(Path(name).stem.rsplit('-', 1)[1]):
            raise ValueError(f'Hash mismatch in local build: {name}')
    sample = ['index.html', runtime, *sorted(n for n in assets if n.endswith('.bin'))]
    for key, extension in [('atlas-shade', 'webp'), ('core-yala', 'json'),
                           ('close-jiuzhai', 'json'), ('photo-five-flower-lake', 'webp'),
                           ('scene-yangtze-first-bend', 'webp'), ('scene-napa-spring', 'webp')]:
        sample.append(referenced_asset(assets, key, extension))
    sample.extend(sorted(n for n in assets if n.startswith('tiles/favicon-')))
    return digests, sample


def write_outputs(path, digests):
    runtime = referenced_asset(digests, 'atlas', 'js')
    tile = referenced_asset(digests, 'core-yala', 'json')
    with path.open('a', encoding='utf-8') as output:
        print('index_digest=' + digests['index.html'], file=output)
        for key, name in [('runtime', runtime), ('tile', tile)]:
            print(f'{key}={name}', file=output)
            print(f'{key}_digest={digests[name]}', file=output)


def check_archive(path, digests):
    with ZipFile(path) as archive:
        names = [info.filename for info in archive.infolist() if not info.is_dir()]
        if sorted(names) != sorted(digests):
            raise ValueError(f'Unexpected, missing or duplicate files: {set(names) ^ digests.keys()}')
        for name in names:
            if sha256(archive.read(name)).hexdigest() != digests[name]:
                raise ValueError(f'Package differs from build: {name}')
        print(f'Archive matches all {len(names)} files.')


def check_hosts(sites, digests, sample):
    def check(base, name):
        url = urljoin(base.rstrip('/') + '/', '' if name == 'index.html' else name)
        request = Request(url, headers={'Cache-Control': 'no-cache', 'User-Agent': 'Hengduan-Atlas-Release'})
        with urlopen(request, timeout=30) as response:
            digest = sha256(response.read()).hexdigest()
        if digest != digests[name]:
            raise ValueError(f'Published file differs from build: {url} ({digest[:12]})')
        return base, name, digest[:12]

    # Interleave sites. Require every digest and propagate any failed request.
    with ThreadPoolExecutor(max_workers=4) as pool:
        pending = [pool.submit(check, site, name) for name in sample for site in sites]
        for result in pending:
            print(*result.result(), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--web', type=Path, default=Path('dist/web'))
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--github-output', type=Path)
    parser.add_argument('sites', nargs='*')
    args = parser.parse_args()
    if not (args.archive or args.sites or args.github_output):
        parser.error('Specify an archive, a site URL or an Actions output file')
    digests, sample = release(args.web)
    if args.archive:
        check_archive(args.archive, digests)
    if args.github_output:
        write_outputs(args.github_output, digests)
    if args.sites:
        check_hosts(args.sites, digests, sample)
