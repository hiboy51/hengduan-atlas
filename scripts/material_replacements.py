"""Keep a portable record of the sources in use and require evidence for removals."""
import argparse
from datetime import date
import json
import re
from pathlib import Path

if __package__:
    from . import material_dates as dates
else:
    import material_dates as dates

DIRECTORY = dates.ROOT / 'docs/material-review'
REGISTER = DIRECTORY / 'current.json'


def inventory():
    # Numbers within an external gallery are not stable when a second picture is added.
    entries = {('text', url) for url in json.loads((dates.ROOT / 'data/text-sources.json').read_text())}
    embedded = {}
    for key, photo in dates.photo_records():
        if key.startswith('external/'):
            key = key.rsplit('/', 1)[0] + '/' + photo['role']
        elif key.startswith('landmark/'):
            embedded[key.split('/')[1]] = photo['url']
            if photo.get('alsoObservation'):
                entries.add((key + '-view', photo['url']))
        entries.add((key, photo['url']))
    for key, scene in dates.satellite_records():
        entries.update(('satellite/' + key, url) for url in scene.get('sources', [scene['source']]))
    # An article can reuse a photograph from a landmark. Track the article's
    # source too, so removing a section link cannot be hidden by its map entry.
    library = (dates.ROOT / 'content/column-library.js').read_text(encoding='utf-8')
    references = dates.read_literal(dates.ROOT / 'content/external-landmark-photos.js')
    for article in re.split(r"\bid\s*:\s*", library)[1:]:
        slug = re.match(r"""['"]([a-z0-9-]+)['"]""", article)[1]
        for key in re.findall(r"""\bimage\s*:\s*['"]([a-z0-9-]+)['"]""", article):
            entries.add(('cover/' + slug, embedded[key]))
        for fields in re.findall(r"\bfieldPhotos\s*:\s*\{((?:[^{}]|\{[^{}]*\})*)\}", article):
            for key in re.findall(r"""\bkey\s*:\s*['"]([a-z0-9-]+)['"]""", fields):
                if key not in embedded:
                    raise ValueError(f'Missing embedded photo {key} for {slug}')
                entries.add(('article/' + slug, embedded[key]))
        for group in re.findall(r"\bfieldReferences\s*:\s*\{([^{}]+)\}", article):
            pattern = r"""\[\s*['"]([a-z0-9-]+)['"]\s*,\s*['"](place|observation|both)['"]\s*\]"""
            pairs = re.findall(pattern, group)
            if len(pairs) != group.count('[') or not pairs:
                raise ValueError(f'Invalid article photo references in {slug}')
            for place, role in pairs:
                matches = [x for x in references.get(place, []) if x['role'] == role]
                if not matches:
                    raise ValueError(f'Missing {place} {role} photo for {slug}')
                entries.update(('article/' + slug, x['url']) for x in matches)
    return entries


def roles(scope):
    """Compare the subject and view, independently of where a picture is hosted."""
    if scope.startswith('external/'):
        _, place, role = scope.split('/')
        kinds = {'place', 'observation'} if role == 'both' else {role}
        return {(place, kind) for kind in kinds}
    if scope.startswith('landmark/'):
        place = scope.split('/')[1]
        return {(place.removesuffix('-view'), 'observation' if place.endswith('-view') else 'place')}
    return {(scope, None)}


def reviewed_changes(removed, active, rows):
    """Validate the new review at the time of the switch. Old decisions stay historical."""
    pending = set(removed)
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
    previous = {tuple(item) for item in saved['sources']}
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
    saved['sources'] = sorted(current)
    # One identity per line makes individual substitutions easy to review in a diff.
    entries = ',\n'.join('    '+json.dumps(pair, ensure_ascii=False) for pair in saved['sources'])
    history = json.dumps(saved['reviews'], ensure_ascii=False)
    REGISTER.write_text('{\n  "reviews": '+history+',\n  "sources": [\n'+entries+'\n  ]\n}\n',
                        encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--update', action='store_true', help='advance the register after validation')
    parser.add_argument('--review', type=Path, help='new dated JSON file under docs/material-review')
    args = parser.parse_args()
    if args.review and not args.update:
        parser.error('--review requires --update')
    dates.check_materials()
    check_replacements(args.update, args.review)
