"""Make an offline field index from the reviewed memberships and the two rendered atlases."""
from collections import Counter, defaultdict
from pathlib import Path
import csv
import json

from build_landmark_elevations import group_only_positions, waypoint_positions

OUT = Path('dist/audit23')
DOC = Path('docs/audit-west')
LABELS = dict(large='川西大环线', small='川西小环线', autumn='赏秋名胜', snow='雪山名胜',
              view='观雪山点位', meadow='高原草甸', lake='海子')
ROUTES = {
    'large': ['kangding honghaizi yuzixi xinduqiao yajiang letong litang-monastery shangrila-town garze-town daofu moshi danba jiaju shuangqiao',
              'barkam zheduo-pass luhuo', 'daocheng yading-village seda jianziwan-pass siguniang-town'],
    'small': ['wenchuan maobiliang shuangqiao zhonglu danba jiaju bamei tagong balang-shengdu zheduo-pass kangding moxi hailuo',
              'moshi xinduqiao muge luding-bridge', 'siguniang-town yala'],
}


def load(file):
    return json.loads(file.read_text(encoding='utf-8'))


def indexed(items):
    result = {row['id']: row for row in items}
    assert len(result) == len(items)
    return result


def assemble():
    data = load(OUT/'all.json')
    scope = indexed(load(OUT/'scope.json'))
    mobile, desktop = [indexed(load(OUT/str(w)/'frames.json')) for w in [390, 1378]]
    assert scope.keys() == mobile.keys() == desktop.keys()
    steps = load(OUT/'390/links.json')
    assert steps == load(OUT/'1378/links.json')
    crops = indexed(load(OUT/'pixels/inventory.json'))
    photos = load(Path('data/imagery/landmark-photos.json'))
    coords = {**waypoint_positions(), **group_only_positions()}
    with (DOC/'observations.tsv').open(encoding='utf-8') as f:
        notes = indexed(list(csv.DictReader(f, delimiter='\t')))
    assert scope.keys() == notes.keys(), scope.keys() ^ notes.keys()
    sources = defaultdict(list)
    for name in ('routes', 'seasons', 'snow'):
        for record in load(DOC/(name+'.json')):
            # Today's trail index includes later additions outside this audit snapshot.
            if record['id'] not in scope:
                continue
            assert set(record['categories']) <= LABELS.keys()
            assert record['source'].startswith(('https://', 'http://'))
            sources[record['id']].append(record)
    routes = {}
    for key, groups in ROUTES.items():
        routes[key] = {code: step for step, group in zip(('主样本', '别线或对照', '延伸'), groups)
                       for code in group.split()}
        assert routes[key].keys() == {k for k, v in sources.items() if any(key in row['categories'] for row in v)}
    articles, inbound, group_links = {}, defaultdict(list), defaultdict(list)
    for gid, group in data['landmarkGroups'].items():
        for m in group['members']:
            group_links[m.get('place', m['id'])].append('group-'+gid)
    for topic, column in data['columnLibrary'].items():
        for a in column['articles']:
            hash_ = '#topic='+topic+'&article='+a['id']
            articles['专题 · '+a['title']] = dict(title=a['title'], hash=hash_)
            for section, (key, label, cue) in data['articleObservations'].get(a['id'], {}).items():
                if key in scope:
                    inbound[key].append(dict(title=a['title'], section=section, label=label, cue=cue, hash=hash_))
    result, expected = [], []
    for key, entry in scope.items():
        m, d = mobile[key], desktop[key]
        for field in ('kind', 'core', 'stamp', 'area', 'title', 'body', 'photos', 'external', 'links', 'article', 'nearby', 'sight'):
            assert m[field] == d[field], (key, field)
        assert m['title'] and m['body'] and m['core'] == entry['core'], key
        for w in ('390', '1378'):
            assert (OUT/w/(key+'.jpg')).stat().st_size > 1000
        group = data['landmarkGroups'].get(entry['group'], {})
        member = next((x for x in group.get('members', []) if x['id'] == key), {})
        is_group = key.startswith('group-')
        role = '聚落' if is_group else '仅组内' if entry['group'] else '目录'
        sight = data['viewpointRelations'].get(key, member)
        target = sight.get('target')
        aim = scope[target]['name'] if target in scope else sight.get('subject', '')
        active = crops.get(m['core'].removeprefix('core-'))
        if m['core']:
            assert active and active['year'] in m['stamp'], key
        tags = [tag for tag in LABELS if any(tag in v['categories'] for v in sources[key])]
        labels = [data['types'][k][0] if k != 'cluster' else '地标组' for k in entry['kinds']]
        local = []
        for photo in m['photos']:
            asset = key+'-view' if photo['role'] == 'observation' else key
            assert Path('data/imagery/landmark-photos/'+asset+'.webp').is_file()
            local.append(dict(photos[asset], asset=asset, role=photo['role']))
        status = '聚落总图' if is_group else '有内嵌照' if local else '仅外链' if m['external'] else '缺实拍'
        article = articles[m['article']] if m['article'] else None
        assert [e[0] for e in m['links']] == [e[0] for e in data['placeConnections'].get(key, [])]
        expected.extend([[entry['hash'], scope[t]['hash']] for t, _ in m['links']])
        if article:
            expected.append([entry['hash'], article['hash']])
        expected.extend([[a['hash'], entry['hash']] for a in inbound[key]])
        result.append(dict(id=key, name=entry['name'], hash=entry['hash'], labels=labels, role=role,
                           tags=tags, refs=sources[key], routes={k: v[key] for k, v in routes.items() if key in v},
                           groups=group_links[key], members=[x.get('place', x['id']) for x in group.get('members', [])] if is_group else [],
                           priority=notes[key]['处置'], review=notes[key]['画面与内容校对'], point=coords.get(key),
                           **{k: m[k] for k in ('kind', 'core', 'stamp', 'grid', 'body', 'links', 'external', 'rail')},
                           nearby=m['nearby'],
                           camera=[m['camera'], d['camera']], aim=aim, distance=' '.join(m['sight']), local=local,
                           photo=status, pixel=active, article=article, inbound=inbound[key]))
    assert Counter(map(tuple, expected)) == Counter(map(tuple, steps))
    return result


def save(records):
    names = {e['id']: e['name'] for e in records}
    with (OUT/'west.csv').open('w', encoding='utf-8-sig', newline='') as f:
        out = csv.writer(f)
        out.writerow(['入口', '名称', '项目键', '探索现类', '审校主题', '大环线', '小环线', '处置', '对照意见',
                      '读者原文', '手机栏名', '场景', '影像标注', '地形与影像', '手机俯角', '手机缩放值', '桌面俯角',
                      '桌面缩放值', '视线目标', '直线距离', '影像提示', '实拍情况', '本地图注', '图源及许可', '外链',
                      '下一站', '附近地标（按直线距离）', '直达专栏', '正文回看地图', '所属聚落', '分类依据', '依据链接', '地图地址片段'])
        for r in records:
            out.writerow([r['role'],r['name'],r['id'],'、'.join(r['labels']),'、'.join(LABELS[t] for t in r['tags']),
                          r['routes'].get('large'),r['routes'].get('small'),r['priority'],r['review'],r['body'],r['rail'],
                          r['kind'],r['stamp'],r['grid'],*[round(c[k], 2) for c in r['camera'] for k in ['angle','zoom']],
                          r['aim'],r['distance'],(r['pixel'] or {}).get('check'),r['photo'],
                          ' / '.join(p['caption'] for p in r['local']),
                          ' / '.join(p['author']+' '+p['license']+' '+p['url'] for p in r['local']),
                          ' / '.join(p['label']+' '+p['url'] for p in r['external']),
                          ' / '.join(v+' '+names[k] for k,v in r['links']),
                          '、'.join(p['name'] for p in r['nearby']),(r['article'] or {}).get('title'),
                          ' / '.join(a['title']+' §'+a['section'] for a in r['inbound']),
                          '、'.join(names[k] for k in r['groups']),' / '.join(v['basis'] for v in r['refs']),
                          ' / '.join(v['source'] for v in r['refs']), r['hash']])
    template = Path('scripts/west-review.html').read_text(encoding='utf-8')
    payload = json.dumps(dict(labels=LABELS, rows=records, order={k:list(v for g in groups for v in g.split()) for k,groups in ROUTES.items()}),
                         ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    (OUT/'index.html').write_text(template.replace('/*DATA*/', payload),encoding='utf-8')
    print(len(records), 'reviewed entries', Counter(r['priority'] for r in records))


if __name__ == '__main__':
    save(assemble())
