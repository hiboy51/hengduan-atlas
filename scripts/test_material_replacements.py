"""A removal requires a fresh search, even if the remaining dates are valid."""
from contextlib import contextmanager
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

    def test_viewpoint_id_keeps_its_own_suffix(self):
        for place in ('jianziwan-bends-view', 'jinsha-bend-view', 'lugu-south-view'):
            self.assertEqual(review.roles('landmark/' + place), {(place, 'place')})
            self.assertEqual(review.roles('landmark/' + place + '-view'), {(place, 'observation')})
            self.assertEqual(review.roles('external/' + place + '/both'),
                             {(place, 'place'), (place, 'observation')})

    def test_chapter_cover_can_use_the_same_places_photo(self):
        old = ('use/chapter/relief/cover/satellite/peak/core-peak', self.old[1])
        item = self.item | dict(scope=old[0])
        cover = 'use/chapter/relief/cover/landmark/peak'
        review.reviewed_changes({old}, {(cover, self.new[1])}, [item])
        for wrong in ('landmark/peak', cover + '-view', cover + '-other',
                      cover.replace('relief', 'ice'), cover.replace('cover', '2')):
            with self.subTest(wrong=wrong), self.assertRaises(ValueError):
                review.reviewed_changes({old}, {(wrong, self.new[1])}, [item])
        other = (old[0].replace('core-peak', 'core-other'), old[1])
        with self.assertRaises(ValueError):
            review.reviewed_changes({other}, {(cover, self.new[1])}, [item | dict(scope=other[0])])

    def test_moving_a_tile_keeps_its_identity_and_still_needs_review(self):
        old = ('satellite/detail-satellite.js/core-dugong', self.old[1])
        scene = ('satellite/settlements.js/core-dugong', self.new[1])
        item = self.item | dict(scope=old[0], query='独龙江乡 孔当', note='同一乡驻地，更新定位和高清图。')
        with self.assertRaises(ValueError):
            review.reviewed_changes({old}, {scene}, [])
        review.reviewed_changes({old}, {scene}, [item])
        for scope in ('satellite/settlements.js/core-bapo', 'satellite/settlements.js/close-dugong',
                      'satellite/rim/core-dugong', 'use/article/river/1/satellite/dugong/core-dugong'):
            with self.subTest(scope=scope), self.assertRaises(ValueError):
                review.reviewed_changes({old}, {(scope, scene[1])}, [item])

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

    @contextmanager
    def atlas(self, photos, scenes=()):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for folder in ('content', 'data', 'src'):
                (root / folder).mkdir()
            (root / 'data/text-sources.json').write_text('{}')
            (root / 'content/river-reaches.js').write_text('const riverReaches=[];')
            (root / 'src/map').mkdir()
            (root / 'src/map/chapter.js').write_text('const riverVisits=[];')
            (root / 'content/satellite-plates.js').write_text(
                'const plates={"peak":{"tile":"core-peak"}};')
            (root / 'src/atlas.js').write_text(
                "const chapterCovers={ice:'peak-view'}; function updateOverviewPlate(){const id='peak-view';}")
            (root / 'content/articles.js').write_text(
                "const articles={overview:{image:'unused'},ice:{image:'peak-view',imageAfter:0}};")

            def write_library(article):
                body = "const columnLibrary={topic:{articles:[{sections:[1,2,3]," + article + "}]}};"
                (root / 'content/column-library.js').write_text(body)

            with patch.object(review.dates, 'ROOT', root), \
                    patch.object(review.dates, 'photo_records', return_value=photos), \
                    patch.object(review.dates, 'satellite_records', return_value=scenes):
                yield write_library

    def test_article_and_landmark_are_separate_uses(self):
        photos = [(self.new[0], dict(url=self.new[1])),
                  ('external/peak/1', dict(url=self.old[1], role='observation')),
                  ('illustration/ice/3', dict(url=self.old[1], role='illustration', title='陶罐（第 7 图）'))]
        with self.atlas(photos) as write_library:
            write_library(
                "id:'ice',image:'peak-view',fieldPhotos:{2:{key:'peak-view',caption:'雪线'}},"
                "fieldReferences:{1:['peak','observation']}")
            self.assertEqual(review.inventory(), {
                self.old, self.new, ('article/ice', self.old[1]), ('article/ice', self.new[1]),
                ('cover/ice', self.new[1]), ('illustration/ice/3', self.old[1]),
                ('use/illustration/ice/3@第 7 图', self.old[1]),
                ('use/article/ice/1/external/peak/observation', self.old[1]),
                ('use/article/ice/2/landmark/peak-view', self.new[1]),
                ('use/cover/ice/landmark/peak-view', self.new[1]),
                ('use/chapter/ice/cover/landmark/peak-view', self.new[1]),
                ('use/chapter/overview/plate/landmark/peak-view', self.new[1]),
            })

    def test_article_cover_and_two_consecutive_field_photos(self):
        photos = [(self.new[0], dict(url=self.new[1])),
                  ('landmark/ice-cover', dict(url='https://example.org/sky')),
                  ('landmark/ice', dict(url='https://example.org/snow'))]
        with self.atlas(photos) as write_library:
            write_library("id:'ice',image:'ice-cover',fieldPhotos:{1:{earlier:'ice',key:'peak-view'}}")
            used = review.inventory()
            self.assertIn(('use/cover/ice/landmark/ice-cover', 'https://example.org/sky'), used)
            self.assertIn(('use/article/ice/1/landmark/ice', 'https://example.org/snow'), used)
            self.assertIn(('use/article/ice/1/landmark/peak-view', self.new[1]), used)
            write_library("id:'ice',fieldPhotos:{1:{earlier:'peak-view',key:'peak-view'}}")
            with self.assertRaisesRegex(ValueError, 'two different'):
                review.inventory()
            write_library("id:'ice',fieldPhotos:{1:{earlier:'missing',key:'peak-view'}}")
            with self.assertRaisesRegex(ValueError, 'Missing image'):
                review.inventory()

    def test_same_post_tracks_each_section_target_and_original_picture(self):
        url = self.old[1]
        first = dict(url=url, role='place', title='入口（「上山」一段第 2 图）')
        second = first | dict(title='洞门（「下山」一段第 2 图）')
        photos = [(self.new[0], dict(url=self.new[1])), ('external/gate/1', first), ('external/tunnel/1', second)]
        with self.atlas(photos) as write_library:
            original = "id:'road',fieldReferences:{1:['gate','place'],2:['tunnel','place']}"
            write_library(original)
            before = review.inventory()
            detail = ('use/article/road/2/external/tunnel/place@「下山」一段第 2 图', url)
            row = self.item | dict(scope=detail[0], checked=[url], selected=[url])
            for changed in (original.replace(",2:['tunnel','place']", ''), original.replace('tunnel', 'gate')):
                write_library(changed)
                after = review.inventory()
                self.assertEqual(before - after, {detail})
                with self.assertRaisesRegex(ValueError, 'does not match'):
                    review.reviewed_changes({detail}, after, [row])
            write_library(original)
            second['title'] = '洞口（「下山」一段第 2 图）'
            self.assertEqual(before, review.inventory())
            second['title'] = '洞口（「下山」一段第 3 图）'
            after = review.inventory()
            lost = before - after
            other = 'use/external/tunnel/place@「下山」一段第 2 图'
            self.assertEqual(lost, {detail, (other, url)})
            with self.assertRaisesRegex(ValueError, 'Search for replacements'):
                review.reviewed_changes(lost, after, [row])
            review.reviewed_changes(lost, after, [row, row | dict(scope=other)])

    def test_pair_on_one_page_cannot_silently_lose_one_picture(self):
        pair = dict(url=self.old[1], role='place', title='车站和街道（「下山」一段第 11、12 图）')
        photos = [(self.new[0], dict(url=self.new[1])), ('external/town/1', pair)]
        with self.atlas(photos) as write_library:
            write_library("id:'road',fieldReferences:{3:['town','place']}")
            before = review.inventory()
            pair['title'] = '车站（「下山」一段第 11 图）'
            after = review.inventory()
            lost = before - after
            self.assertEqual(len(lost), 2)  # Both the map and section 3 used this pair.
            self.assertTrue(all(scope.endswith('第 11、12 图') for scope, _ in lost))
            with self.assertRaisesRegex(ValueError, 'Search for replacements'):
                review.reviewed_changes(lost, after, [])
            photos.append(('external/town/2', pair | dict(title='街道')))
            with self.assertRaisesRegex(ValueError, 'Identify each original picture'):
                review.inventory()

    def test_satellite_plate_tracks_all_inputs_and_excludes_surround(self):
        inputs = [self.old[1], self.new[1]]
        scenes = [('map.js/core-peak', dict(source=inputs[0], sources=inputs)),
                  ('rim/core-peak', dict(source='https://example.org/surround'))]
        with self.atlas([(self.new[0], dict(url=self.new[1]))], scenes) as write_library:
            write_library("id:'ice',fieldPhotos:{2:{satellite:'peak'}}")
            before = review.inventory()
            write_library("id:'ice'")
            after = review.inventory()
            scope = 'use/article/ice/2/satellite/peak/core-peak'
            self.assertEqual(before - after, {(scope, link) for link in inputs})
            with self.assertRaisesRegex(ValueError, 'Search for replacements'):
                review.reviewed_changes(before - after, after, [])
            write_library("id:'ice',fieldPhotos:{2:{satellite:'missing'}}")
            with self.assertRaisesRegex(ValueError, 'Missing image for article/ice/2'):
                review.inventory()

    def test_add_detail_preserves_metadata_and_does_not_invent_review(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            register = root / 'current.json'
            review_path = root / 'previous.json'
            review_path.write_text('{}')
            original = dict(sources=[list(self.old)], reviews=[review_path.name], metadata={'edition': 5})
            register.write_text(json.dumps(original))
            detail = ('use/external/peak/observation@第 7 图', self.old[1])
            with patch.object(review, 'DIRECTORY', root), patch.object(review, 'REGISTER', register), \
                    patch.object(review, 'inventory', return_value={self.old, detail}):
                review.check_replacements(update=True)
                review.check_replacements()
                self.assertEqual(json.loads(register.read_text()), original | dict(uses=[list(detail)]))
            # The disappearing summary and its only use require one decision.
            review.reviewed_changes({self.old, detail}, {self.new}, [self.item | dict(scope=detail[0])])

    def test_cover_and_plate_do_not_replace_each_other(self):
        cover = ('cover/ice', self.old[1])
        with self.assertRaisesRegex(ValueError, 'does not match'):
            review.reviewed_changes({cover}, {('article/ice', self.new[1])},
                                    [self.item | dict(scope=cover[0])])
