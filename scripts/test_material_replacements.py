"""A removal requires a fresh search, even if the remaining dates are valid."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

if __package__:
    from . import material_replacements as review
else:
    import material_replacements as review


class ReplacementTests(unittest.TestCase):
    old = ('external/peak/observation', 'https://example.org/old')
    new = ('landmark/peak-view', 'https://example.org/new')
    item = dict(scope=old[0], old=old[1], query='峰名 观景台 近期原片',
                checked=[new[1]], selected=[new[1]], note='原图地标和山脊均可辨。')

    def test_add_replace_or_document_gap(self):
        review.reviewed_changes(set(), {self.new}, [])
        review.reviewed_changes({self.old}, {self.new}, [self.item])
        gap = self.item | dict(selected=[], note='新照摄于山口另一侧。')
        review.reviewed_changes({self.old}, set(), [gap])

    def test_only_the_same_subject_and_role(self):
        for key in ('text', 'landmark/peak', 'external/peak/place', 'landmark/other-view'):
            with self.subTest(key=key), self.assertRaises(ValueError):
                review.reviewed_changes({self.old}, {(key, self.new[1])}, [self.item])
        both = ('external/peak/both', self.old[1])
        partial = self.item | dict(scope=both[0])
        with self.assertRaises(ValueError):
            review.reviewed_changes({both}, {self.new}, [partial])
        review.reviewed_changes({both}, {self.new}, [partial | dict(unfilled=['place'])])

    def test_no_silent_retirement(self):
        for rows in ([], [self.item, self.item], [self.item | dict(scope='external/peak/place')],
                     [self.item | dict(query=' ')], [self.item | dict(note='')],
                     [self.item | dict(checked=[])], [self.item | dict(selected=['https://example.org/unused'])]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                review.reviewed_changes({self.old}, {self.new}, rows)
        with self.assertRaises(ValueError):
            review.reviewed_changes({self.old}, set(), [self.item])

    def test_register_requires_new_search_and_keeps_previous_evidence(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            register = root / 'current.json'
            report = root / 'review.json'
            original = json.dumps(dict(sources=[self.old], reviews=[]))
            register.write_text(original)
            with patch.object(review, 'DIRECTORY', root), patch.object(review, 'REGISTER', register), \
                    patch.object(review, 'inventory', return_value={self.new}):
                for update in (False, True):
                    with self.assertRaises(ValueError):
                        review.check_replacements(update)
                self.assertEqual(register.read_text(), original)
                report.write_text(json.dumps(dict(reviewed=review.dates.today_in_china().isoformat(),
                                                  items=[self.item])))
                review.check_replacements(True, report)
                self.assertEqual(json.loads(register.read_text()),
                                 dict(sources=[list(self.new)], reviews=[report.name]))
                review.check_replacements()
                with self.assertRaisesRegex(ValueError, 'new review file'):
                    review.check_replacements(True, report)
                report.unlink()
                with self.assertRaisesRegex(ValueError, 'Missing material review'):
                    review.check_replacements()

    def test_article_and_landmark_are_separate_uses(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'content').mkdir()
            (root / 'data').mkdir()
            (root / 'data/text-sources.json').write_text('{}')
            (root / 'content/column-library.js').write_text(
                "const x = [{id:'ice',image:'peak-view',fieldPhotos:{2:{key:'peak-view',caption:'雪线'}},"
                "fieldReferences:{1:['peak','observation']}}]")
            (root / 'content/external-landmark-photos.js').write_text(
                'const refs = '+json.dumps(dict(peak=[dict(role='observation', url=self.old[1])])))
            photos = [(self.new[0], dict(url=self.new[1])),
                      ('external/peak/1', dict(url=self.old[1], role='observation')),
                      ('illustration/ice/3', dict(url=self.old[1], role='illustration'))]
            with patch.object(review.dates, 'ROOT', root), \
                    patch.object(review.dates, 'photo_records', return_value=photos), \
                    patch.object(review.dates, 'satellite_records', return_value=[]):
                self.assertEqual(review.inventory(), {self.old, self.new, ('article/ice', self.old[1]),
                                                      ('article/ice', self.new[1]), ('cover/ice', self.new[1]),
                                                      ('illustration/ice/3', self.old[1])})

    def test_cover_and_plate_do_not_replace_each_other(self):
        cover = ('cover/ice', self.old[1])
        with self.assertRaisesRegex(ValueError, 'does not match'):
            review.reviewed_changes({cover}, {('article/ice', self.new[1])},
                                    [self.item | dict(scope=cover[0])])
