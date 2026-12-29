"""Only reviewed publisher pages may be read inside the atlas."""
from pathlib import Path
import json
from tempfile import TemporaryDirectory
import unittest

import source_readers as reader


class SourceReaders(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.file = Path(tmp.name) / 'articles.json'
        self.article = 'https://example.com/article/#photo_12'

    def register(self, url, **changes):
        record = dict(mode='page', reviewed='2026-12-28', narrow=True, fit=[66, 10],
                      verified='Anchor and author visible at both sizes',
                      rights='Original site only', terms=['https://example.com/terms'])
        record.update(changes)
        self.file.write_text(json.dumps({url: record}))
        return reader.reviewed_pages(self.file)

    def test_exact_url_and_permissions(self):
        modes = self.register(self.article)
        entries = [dict(url=u, dateEvidence='field notes') for u in
                   (self.article, self.article[:-1] + '3', self.article.split('#')[0])]
        reader.prepare_links(entries, modes)
        self.assertEqual([x.get('reader') for x in entries], ['page', None, None])
        self.assertEqual([x.get('fit') for x in entries], [[66, 10], None, None])
        self.assertTrue(all('dateEvidence' not in x for x in entries))
        for k in ('gallery', 'page', None):
            with self.assertRaises(ValueError):
                reader.prepare_links([dict(url=self.article, dateEvidence='source', reader=k)], modes)

    def test_review_required(self):
        for override in [dict(mode='media'), dict(mode='text'), dict(mode='gallery'), dict(mode='caption'),
                         dict(rights=' '), dict(verified=''), dict(reviewed='2026-02-29'),
                         dict(narrow='no'), dict(narrow=False), dict(fit=[60]), dict(fit=[0, 0]),
                         dict(fit=[True, 55]), dict(fit=[-1, 25]), dict(terms=['javascript:alert(1)'])]:
            with self.subTest(override=override), self.assertRaises(ValueError):
                self.register(self.article, **override)

    def test_scripting_review_has_no_domain_fallback(self):
        for url in reader.SCRIPTED_DOCUMENTS:
            self.assertEqual(self.register(url, mode='gallery')[url].mode, 'gallery')
            for similar in (url+'/', url+'#extra', url+'-other'):
                with self.subTest(similar=similar), self.assertRaises(ValueError):
                    self.register(similar, mode='gallery')
            with self.assertRaises(ValueError):
                self.register(url, mode='gallery', narrow=False)

    def test_credentials_queries_and_schemes(self):
        for target in ['http://example.com/a', 'https://user@example.com/a', 'https://www.scol.com.cn/story',
                       'https://example.com:8000/x', 'https://example.com/a?token=xx',
                       'https://nightchina.net/?p=123&next=a', 'https://wangchuan0123.blogspot.com/a?m=2',
                       'https://example.com/a b', 'https://example.com/a\\b', 'data:text/html,example']:
            with self.subTest(url=target), self.assertRaises(ValueError):
                self.register(target)
        for target in ['https://nightchina.net/?p=123', 'https://wangchuan0123.blogspot.com/a?m=1#section']:
            self.assertEqual(self.register(target)[target].mode, 'page')
        url = 'https://www.scph.cn/media/123'
        with self.assertRaises(ValueError):
            self.register(url, mode='caption')

    def test_both_viewports_and_reopening_required(self):
        url = self.article
        modes = self.register(url)
        directory = self.file.parent
        uses = ['use/external/test/place@正文第 4 图', 'use/article/benzilan-flood-silt/1/external/test/place@正文第 4 图']
        routes = [dict(use=uses[0], entry='#place=test'),
                  dict(use=uses[1], entry='#topic=rivers&article=benzilan-flood-silt')]
        (directory / 'current.json').write_text(json.dumps({
            'sources': [['external/test/place', url]], 'uses': [[key, url] for key in uses]}))
        with self.assertRaises(ValueError):
            reader.check_images(directory, modes, [url])
        checks = [dict(device=device, open=attempt, ms=1850, passed=True, unobstructed=True, hits=49, clear=True,
                       gestures=0, scale=1, file='arch-768x512.jpg', view=[520, 490],
                       decoded=[500, 334], box=[10, 1, 500, 334], visible=[500, 334])
                  for device in ('desktop', 'touch') for attempt in ('first', 'reopen')]

        def check(modes=modes, routes=routes, checks=checks, **changes):
            row = dict(url=url, mode='page', result='visible', note='The arch and its reflection',
                       positions=[4], routes=[{'checks': checks, **route} for route in routes],
                       files=['arch.jpg'], selector='.gallery img', fit=[66, 10])
            row.update(changes)
            report = dict(reviewed='2026-12-29', rows=[row])
            (directory / 'reader-live-20261229b.json').write_text(json.dumps(report))
            reader.check_images(directory, modes, [url])

        # A second same-day test must supersede the previous report.
        (directory / 'reader-live-20261229.json').write_text(json.dumps(dict(
            reviewed='2026-12-29', rows=[dict(url=url, result='intermittent')])))
        check()
        for changes in [dict(result='intermittent'), dict(note=''), dict(checks=checks[:3]),
                        dict(checks=checks[::-1]), dict(fit=[150, 10]), dict(mode='gallery'),
                        dict(error='Timeout'), dict(passed=False),
                        dict(routes=[routes[0], dict(routes[1], error='Timeout')]),
                        dict(routes=[routes[0], dict(routes[1], checks=checks[:3])]),
                        dict(routes=[dict(routes[0], entry='#place=another'), routes[1]]),
                        dict(routes=[routes[0], dict(routes[1], entry='#topic=rivers&article=lake')]),
                        dict(routes=[routes[0], dict(routes[1], entry='#topic=wrong&article=benzilan-flood-silt')]),
                        dict(files=['wrong.jpg']), dict(routes=routes[:1]), dict(routes=routes * 2),
                        dict(routes=[routes[0], dict(routes[1], use='use/external/test/place@第 5 图')]),
                        dict(positions=[4, 5]), dict(positions=[0]), dict(modes={})]:
            with self.subTest(**changes), self.assertRaises(ValueError):
                check(**changes)
        for change in [dict(gestures=1), dict(gestures=23), dict(gestures=None), dict(hits=48),
                       dict(ms=0), dict(ms=150000), dict(ms=None), dict(ms=42),
                       dict(passed=False), dict(error='Timeout'), dict(visible=[497, 149]),
                       dict(unobstructed=False), dict(clear=False), dict(decoded=[0, 0]),
                       dict(box=[10, 240, 500, 334]), dict(box=[-12, 0, 500, 334]),
                       dict(file='placeholder.jpg'), dict(scale=0.15)]:
            with self.subTest(**change), self.assertRaises(ValueError):
                check(checks=checks[:3] + [dict(checks[3], **change)])
        for fallback in (url, url.partition('#')[0], url+'-old'):
            with self.assertRaises(ValueError):
                reader.check_images(directory, {}, [fallback])
        reader.check_images(directory, {}, ['https://example.com/other'])

        # A second entrance can disappear without changing the set of roles.
        key = 'use/external/yulongcuo/place'
        (directory / 'current.json').write_text(json.dumps({
            'sources': [['external/yulongcuo/place', url]], 'uses': [[key, url]]}))
        group_routes = [dict(use=key, entry='#place=yulongcuo'),
                        dict(use=key, entry='#group=road-g317&member=yulongcuo')]
        check(routes=group_routes)
        for missing in group_routes:
            with self.assertRaises(ValueError):
                check(routes=[missing])

    def test_album_cannot_hide_another_use(self):
        item = dict(url=self.article, role='place', pair=['shore', 'moon'], supplement=True)
        page = self.register(self.article)
        photos = {'lake': dict(url='https://example.org/lake')}
        reader.check_pairs(photos, {'lake': [item]}, page)
        reader.check_pairs(photos | {'lake--second': item}, {}, {})
        reader.check_pairs({'lake': dict(url=self.article, frameAt='01:00'),
                            'lake--second': dict(item, frameAt='02:00')}, {}, {})
        with self.assertRaises(ValueError):
            reader.check_pairs({'lake': dict(url=self.article, frameAt='01:00'),
                                'lake--second': dict(item, frameAt='01:00')}, {}, {})
        with self.assertRaises(ValueError):
            reader.check_pairs(photos, {'lake': [dict(item, supplement=False)]}, page)
        for second in [dict(item, pair=None), dict(item, pair=['moon', 'moon']), dict(item, context=True)]:
            with self.assertRaises(ValueError):
                reader.check_pairs(photos | {'lake--second': second}, {}, {})
        with self.assertRaises(ValueError):
            reader.check_pairs(photos, {'lake': [item]}, {})
        with self.assertRaises(ValueError):
            reader.check_pairs(photos | {'lake--second': item}, {'lake': [item]}, page)

    def test_member_and_standalone_originals(self):
        scope = 'use/external/yaha-pass/observation'
        self.assertTrue(reader.route_matches(scope, '#place=yaha-pass'))
        self.assertTrue(reader.route_matches(scope, '#group=gongga&member=yaha'))
        self.assertFalse(reader.route_matches(scope, '#group=gongga&member=zimei'))
        self.assertFalse(reader.route_matches(scope, '#group=gongga&member=yaha&member=zimei'))
        self.assertFalse(reader.route_matches(scope, '#place=yaha-pass&place=xian'))
        self.assertFalse(reader.route_matches(scope, '#topic=ranges&article=yaha-pass'))

    def test_one_photo_with_two_roles(self):
        url = self.article
        uses = reader.reader_uses({'sources': [['external/lake/place', url],
            ['external/point/observation', url], ['article/mountain', url]],
            'uses': [['use/article/mountain/1/external/point/observation', url]]})
        self.assertEqual(uses[url], {'use/external/lake/place', 'use/external/point/observation',
                                      'use/article/mountain/1/external/point/observation'})

    def test_paper_reference(self):
        for url in ['https://news.scol.com.cn/item', 'https://chinanews.com.cn/report',
                    'https://www.chinanews.com/item', 'https://www.cpanet.org.cn/report']:
            with self.subTest(url=url), self.assertRaises(ValueError):
                reader.prepare_links([dict(url=url, dateEvidence='original')], {})
        article = 'https://www.scol.com.cn/item'
        self.file.write_text(json.dumps({url: {'published': '2026-01-01'} for url in
                                        (article, 'https://cbgc.scol.com.cn/story', 'https://notscol.com.cn/')}))
        self.assertEqual(reader.printed_sources(self.file), {article: ['四川在线', '2026-01-01']})
