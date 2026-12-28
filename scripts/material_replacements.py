"""Keep a portable record of the sources in use and require evidence for removals."""
import argparse
from datetime import date
import json
from pathlib import Path

if __package__:
    from . import material_dates as dates
else:
    import material_dates as dates

DIRECTORY = dates.ROOT / 'docs/material-review'
REGISTER = DIRECTORY / 'current.json'


def summary_scope(scope):
    """Map a detailed image use back to its original source-list entry."""
    if not scope.startswith('use/'):
        return scope
    name = scope[4:].partition('@')[0]
    if name.startswith(('external/', 'illustration/')):
        return name
    if name.startswith('cover/') or (name.startswith('article/') and '/satellite/' not in name):
        return '/'.join(name.split('/')[:2])
    return None


def inventory():
    entries = {('text', url) for url in json.loads((dates.ROOT / 'data/text-sources.json').read_text())}
    photos = dict(dates.photo_records())
    urls, tiles = {}, {}
    for label, photo in photos.items():
        scope = dates.photo_scope(label, photo)
        if scope.startswith('landmark/') and photo.get('alsoObservation'):
            entries.add((scope + '-view', photo['url']))
        entries.add((scope, photo['url']))
        urls[label] = [photo['url']]
    for label, scene in dates.satellite_records():
        urls[label] = scene.get('sources', [scene['source']])
        entries.update(('satellite/' + label, url) for url in urls[label])
        # A rim and the corresponding central tile share an ID. Only the latter
        # supplies satellitePlate in the reader.
        if not label.startswith('rim/'):
            tiles[label.split('/')[1]] = label
    for scope, label in dates.media_uses(photos, tiles):
        detail = 'use/' + scope
        summary = summary_scope(detail)
        for url in urls[label]:
            if (detail, url) in entries:
                raise ValueError(f'Duplicate picture for {scope}: identify each original photo')
            entries.add((detail, url))
            if summary:
                entries.add((summary, url))
    return entries


def roles(scope):
    """Compare the subject and view, independently of where a picture is hosted."""
    scope = scope.removeprefix('use/').partition('@')[0]
    # imageFigure resolves a chapter's cover to a local photograph before
    # falling back to the same landmark's central satellite tile.
    if scope.startswith('chapter/'):
        cover, sep, subject = scope.partition('/cover/satellite/')
        place, _, tile = subject.partition('/')
        if sep and place and tile == 'core-' + place:
            return {(f'{cover}/cover/landmark/{place}', None)}
    if scope.startswith('satellite/') and scope.count('/') == 2:
        # The atlas resolves a central tile by its ID. Its JS bundle can change
        # when a point moves to a new valley. Never equate it with a rim.
        _, bundle, tile = scope.split('/')
        if bundle.endswith('.js'):
            return {(f'satellite/{tile}', None)}
    if scope.startswith('article/') and scope.count('/') >= 4:
        _, slug, number, source = scope.split('/', 3)
        if source.startswith(('landmark/', 'external/')):
            return {(f'article/{slug}/{number}/{place}', role) for place, role in roles(source)}
    if scope.startswith('external/'):
        _, place, role = scope.split('/')
        kinds = {'place', 'observation'} if role == 'both' else {role}
        return {(place, kind) for kind in kinds}
    if scope.startswith('landmark/'):
        return {dates.landmark_photo_role(scope.split('/')[1])}
    return {(scope, None)}


def reviewed_changes(removed, active, rows):
    """Validate the new review at the time of the switch. Old decisions stay historical."""
    # A single retirement of the last picture on a page also removes its
    # coarse URL summary. Require one review per actual use, not another for
    # the summary. Existing reviews and unnumbered single images stay valid.
    covered_summaries = {(summary_scope(key), url) for key, url in removed if key.startswith('use/')}
    pending = removed - covered_summaries
    active_roles = {}
    for key, url in active:
        active_roles.setdefault(url, set()).update(roles(key))
    for row in rows:
        identity = (row['scope'], row['old'])
        if identity not in pending:
            raise ValueError(f'Unexpected or duplicate retired source: {identity}')
        for field in ('query', 'note'):
            if not isinstance(row.get(field), str) or not row[field].strip():
                raise ValueError(f'{identity}: document the search and decision ({field})')
        for field in ('checked', 'selected'):
            links = row.get(field)
            if not isinstance(links, list) or not all(isinstance(x, str) and x.startswith('https://') for x in links):
                raise ValueError(f'{identity}: {field} must be a list of source URLs')
        if not row['checked'] or set(row['selected']) - set(row['checked']):
            raise ValueError(f'{identity}: record the pages or catalog searches actually checked')
        needed = roles(row['scope'])
        covered = set()
        for url in row['selected']:
            matches = active_roles.get(url, set()) & needed
            if not matches:
                raise ValueError(f'{identity}: replacement does not match the active subject and role')
            covered.update(matches)
        if row['selected'] and covered != needed:
            missing = sorted(role for _, role in needed - covered)
            if row.get('unfilled') != missing:
                raise ValueError(f'{identity}: document the remaining roles in unfilled: {missing}')
        pending.remove(identity)
    if pending:
        raise ValueError('Search for replacements before retiring these sources:\n' +
                         '\n'.join(f'{key} {url}' for key, url in sorted(pending)))


def check_replacements(update=False, review=None):
    saved = json.loads(REGISTER.read_text(encoding='utf-8'))
    previous = {tuple(item) for item in saved['sources'] + saved.get('uses', [])}
    current = inventory()
    for path in saved['reviews']:
        if not (DIRECTORY / path).is_file():
            raise ValueError(f'Missing material review: {path}')
    if previous == current and review is None:
        return
    removed = previous - current
    if not update:
        raise ValueError(f'Material register changed: {len(removed)} retired, {len(current-previous)} added. '
                         'See docs/landmark-update.md and run scripts/material_replacements.py --update.')
    rows = []
    if review:
        name = review.resolve().relative_to(DIRECTORY.resolve()).as_posix()
        if name in saved['reviews'] or name == REGISTER.name:
            raise ValueError('Record this search in a new review file')
        report = json.loads(review.read_text(encoding='utf-8'))
        if date.fromisoformat(report['reviewed']) != dates.today_in_china():
            raise ValueError('Recheck the candidates and record the current Beijing date')
        rows = report['items']
        saved['reviews'].append(name)
    reviewed_changes(removed, current, rows)
    saved['sources'] = sorted(pair for pair in current if not pair[0].startswith('use/'))
    uses = sorted(pair for pair in current if pair[0].startswith('use/'))
    if uses or 'uses' in saved:
        saved['uses'] = uses
    # Preserve other register metadata. Keep one source per line for review.
    fields = []
    for key, value in saved.items():
        if key in ('sources', 'uses'):
            rows = ',\n'.join('    ' + json.dumps(pair, ensure_ascii=False) for pair in value)
            content = '[\n' + rows + '\n  ]'
        else:
            content = json.dumps(value, ensure_ascii=False)
        fields.append('  ' + json.dumps(key, ensure_ascii=False) + ': ' + content)
    REGISTER.write_text('{\n' + ',\n'.join(fields) + '\n}\n', encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--update', action='store_true', help='advance the register after validation')
    parser.add_argument('--review', type=Path, help='new dated JSON file under docs/material-review')
    args = parser.parse_args()
    if args.review and not args.update:
        parser.error('--review requires --update')
    dates.check_materials()
    check_replacements(args.update, args.review)
