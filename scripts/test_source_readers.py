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
        record = dict(mode='page', reviewed='2026-12-28', narrow=True,
                      verified='Anchor and author visible at both sizes',
                      rights='Original site only', terms=['https://example.com/terms'])
        record.update(changes)
        self.file.write_text(json.dumps({url: record}))
        return reader.reviewed_pages(self.file)

    def test_exact_url_and_permissions(self):
        modes = self.register(self.article, mode='page', narrow=False)
        entries = [dict(url=u, dateEvidence='field notes') for u in
                   (self.article, self.article[:-1] + '3', self.article.split('#')[0])]
        reader.prepare_links(entries, modes)
        self.assertEqual([x.get('reader') for x in entries], ['page-wide', None, None])
        self.assertTrue(all('dateEvidence' not in x for x in entries))
        for k in ('gallery', 'page', None):
            with self.assertRaises(ValueError):
                reader.prepare_links([dict(url=self.article, dateEvidence='source', reader=k)], modes)

    def test_review_required(self):
        for override in [dict(mode='media'), dict(mode='text'), dict(mode='gallery'), dict(mode='caption'),
                         dict(rights=' '), dict(verified=''), dict(reviewed='2026-02-29'),
                         dict(narrow='no'), dict(terms=['javascript:alert(1)'])]:
            with self.subTest(override=override), self.assertRaises(ValueError):
                self.register(self.article, **override)

    def test_scripting_review_has_no_domain_fallback(self):
        for url in reader.SCRIPTED_DOCUMENTS:
            self.assertEqual(self.register(url, mode='gallery'), {url: 'gallery'})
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
            self.assertEqual(self.register(target), {target: 'page'})
        url = 'https://www.scph.cn/media/123'
        with self.assertRaises(ValueError):
            self.register(url, mode='caption')

    def test_both_viewports_and_reopening_required(self):
        url = self.article
        modes = self.register(url, narrow=False)
        directory = self.file.parent
        uses = ['use/external/test/place@正文第 4 图', 'use/external/test/place@正文第 5 图',
                'use/article/rivers/2/external/test/place@正文第 4 图']
        (directory / 'current.json').write_text(json.dumps({
            'sources': [['external/test/place', url]], 'uses': [[key, url] for key in uses]}))
        with self.assertRaises(ValueError):
            reader.check_images(directory, modes, [url])
        sizes = ['820×610,610×820'] * 2 + ['320×240,240×320'] * 2
        def check(modes=modes, **changes):
            row = dict(url=url, mode='page', result='visible', note='Both views show the bridge',
                       positions=[4, 5], assigned=uses, files=['arch.jpg', 'pier.jpg'], page=sizes)
            row.update(changes)
            report = dict(reviewed='2026-12-29', rows=[row])
            (directory / 'reader-live-20261229.json').write_text(json.dumps(report))
            reader.check_images(directory, modes, [url])
        check()
        for changes in [dict(result='intermittent'), dict(note=''), dict(page=sizes[:3]),
                        dict(page=sizes[:3]+['320×240,0×0']), dict(mode='gallery'),
                        dict(files=['loadding.jpg'] * 2), dict(page=['320×240'] * 4),
                        dict(assigned=uses[:2]), dict(assigned=[*uses, uses[1]]),
                        dict(assigned=[uses[0], uses[2], 'use/external/test/place@正文第 2 图']),
                        dict(positions=[4, 4]), dict(positions=[0, 5]),
                        dict(modes={}, result='unverified')]:
            with self.subTest(**changes), self.assertRaises(ValueError):
                check(**changes)
        reader.check_images(directory, {}, ['https://example.com/other'])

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
