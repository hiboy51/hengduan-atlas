"""Exercise the five-year gate without a network connection or the system clock."""
from datetime import date
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

if __package__:
    from . import material_dates as dates
else:
    import material_dates as dates


TODAY = date(2026, 12, 23)
S2 = 'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20261025_0_L2A'


class DateRules(unittest.TestCase):
    def test_edges(self):
        for day in ('2021-12-23', '2026-12-23', '2022', '2022-01', '2024-02-29'):
            dates.require_recent(day, 'source', TODAY)
        for day in ('2021-12-22', '2026-12-24', '2021-12', '2021', '2026', '2026-12',
                    '2026-02-29', '2025-1', '2024-13', '', 'no date', 2024, None):
            with self.subTest(day=day), self.assertRaises(ValueError):
                dates.require_recent(day, 'source', TODAY)

    def test_calendar_renewal_and_leap_days(self):
        self.assertEqual(dates.cutoff(date(2028, 2, 29)), date(2023, 2, 28))
        for first, expired in [('2022-01-01', '2027-01-02'), ('2023-02-28', '2028-03-01'),
                               ('2024-02-29', '2029-03-01'), ('2023-12-31', '2029-01-01')]:
            self.assertEqual(dates.first_expired(date.fromisoformat(first)), date.fromisoformat(expired))

    def test_photo_must_have_capture_evidence(self):
        dates.photo_date({'takenOn':'2024-06', 'dateEvidence':'Original caption'}, 'image', TODAY)
        for photo in [{'published':'2025-09-07','uploaded':'2025-09-07','dateEvidence':'Upload'},
                      {'takenOn':'2020-06','dateEvidence':'EXIF'},
                      {'takenOn':'2025','dateEvidence':True}, {'takenOn':'2025','dateEvidence':'  '}]:
            with self.assertRaises(ValueError):
                dates.photo_date(photo, 'image', TODAY)

    def test_external_trip_interval(self):
        def check(value, label="external/town/1"):
            return dates.photo_date(dict(takenOn=value, dateEvidence="Author itinerary"), label, TODAY)
        for label in ("external/town/1", "illustration/salt/1"):
            self.assertEqual(check("2021-12-23/2022-01-07", label), (date(2021, 12, 23), date(2022, 1, 7)))
            for bad in ("2021-12-22/2022-01-07", "2023-02/2023-04", "2025-01-01/2026-12-24",
                        "2024-03-01/2024-02-01", "2024-01-01/2024-02-01/2024-04-01",
                        "2023-07-24/2023-07-24", "2024-02-30/2024-03-02"):
                with self.subTest(label=label, value=bad), self.assertRaises(ValueError):
                    check(bad, label)
        with self.assertRaises(ValueError):
            check("2024-09-12/2024-10-01", "landmark/town")

    def test_numbered_illustrations_keep_their_own_capture_dates(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'content').mkdir()
            (root / 'landmark-photos.json').write_text('{}')
            (root / 'photographs.js').write_text('const photos={};')
            (root / 'content/external-landmark-photos.js').write_text('const refs={};')
            current = dict(url='https://example.org/report', takenOn='2025-09-01', dateEvidence='图 2 图注')
            old = current | dict(takenOn='2021-12-22', dateEvidence='图 11 图注')
            (root / 'content/column-photo-links.js').write_text(
                'const illustrations=' + json.dumps({'clay': {'1': current, '2': old}}) + ';')
            with patch.object(dates, 'ROOT', root), patch.object(dates, 'IMAGERY', root):
                photos = dict(dates.photo_records())
                self.assertEqual(photos, {'illustration/clay/1': current, 'illustration/clay/2': old})
                dates.photo_date(photos['illustration/clay/1'], 'illustration/clay/1', TODAY)
                with self.assertRaisesRegex(ValueError, 'outside'):
                    dates.photo_date(photos['illustration/clay/2'], 'illustration/clay/2', TODAY)

    def test_every_satellite_source_must_agree(self):
        s2 = dict(acquired='2026-10-25', source=S2)
        modis = dict(acquired='2025-11-01/2025-11-30', mosaic='modis-terra-truecolor',
                     source='https://worldview.earthdata.nasa.gov/?v=94,22,107,36&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2025-11-01')
        for record in (s2, modis):
            dates.image_period(record, 'ok', TODAY)
        for record in [s2 | dict(acquired='2026-10-26'), s2 | dict(source='https://example.org/'),
                       s2 | dict(sources=[S2,S2.replace('20261025','20161025')]),
                       modis | dict(sources=[modis['source'], 'https://example.org/old']),
                       modis | dict(acquired='2025-11-01/2025-10-01'),
                       modis | dict(acquired='2025-11-01/2027-01-01'), modis | dict(mosaic='other')]:
            with self.assertRaises(ValueError):
                dates.image_period(record, 'bad', TODAY)

    def test_deadlines_keep_all_mosaic_products_and_tile_locations(self):
        main = S2.replace('20261025', '20220201')
        other = main.replace('47RPL', '47RQL')
        scenes = {'map.js/close-lake': ('2022-02-01', [main, other]),
                  'rim/close-lake': ('2022-02-01', [main, other])}
        with patch.object(dates, 'media_uses', return_value=[('article/lake/2/satellite/lake/close-lake',
                                                              'map.js/close-lake')]):
            self.assertFalse(dates.expiring_materials(TODAY, 30, {}, {}, scenes, []))
            rows = dates.expiring_materials(TODAY, 45, {}, {}, scenes, [])
        self.assertEqual({item['url'] for item in rows}, {main, other})
        self.assertEqual(len(rows), 2)
        for item in rows:
            self.assertEqual(item['firstExpired'], '2027-02-02')
            self.assertEqual([use['scope'] for use in item['uses']],
                             ['satellite/map.js/close-lake', 'use/article/lake/2/satellite/lake/close-lake',
                              'satellite/rim/close-lake'])

    def test_deadlines_use_earliest_date_and_keep_all_locations(self):
        url = 'https://example.org/road'
        photos = {'external/pass/1': dict(url=url, role='place', takenOn='2022-01-01/2022-01-10'),
                  'external/pass/2': dict(url=url, role='observation', takenOn='2022-02-02')}
        sources = {url: dict(published='2022-01')}
        positions = [dict(file='docs/audit-west/routes.json', id=key) for key in ('gate', 'pass')]
        with patch.object(dates, 'media_uses', return_value=[]):
            def report(days):
                return dates.expiring_materials(TODAY, days, sources, photos, {}, [(url, p) for p in positions])
            self.assertFalse(report(9))
            self.assertEqual(len(report(10)), 2)
            records = report(90)
        self.assertEqual([item['firstExpired'] for item in records],
                         ['2027-01-02', '2027-01-02', '2027-02-03'])
        self.assertEqual(next(item['uses'] for item in records if item['kind'] == 'text'), positions)
        self.assertEqual({item['label'] for item in records if item['kind'] == 'photo'}, set(photos))

    def test_unregistered_new_sources_cannot_ship(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(dates, 'ROOT', Path(folder)), \
                patch.object(dates, 'satellite_records', return_value=[]), \
                patch.object(dates, 'photo_records', return_value=[]):
            for part in ('data', 'src', 'content', 'design/v012', 'docs/audit-west'):
                (dates.ROOT / part).mkdir(parents=True)
            for name in ('routes', 'seasons', 'snow'):
                (dates.ROOT / f'docs/audit-west/{name}.json').write_text('[]')
            link = 'https://example.org/lake'
            manifest = dates.ROOT / 'data/text-sources.json'
            manifest.write_text('{}')
            for part in ('content/extra.js','src/index.html','design/v012/edition.js'):
                (dates.ROOT / part).write_text(f'href="{link}"')
                with self.assertRaisesRegex(ValueError, part):
                    dates.check_materials(TODAY)
            for record in [dict(published='2019', evidence='issue'), dict(published='2023')]:
                manifest.write_text(json.dumps({link:record}))
                with self.assertRaises(ValueError):
                    dates.check_materials(TODAY)


if __name__ == '__main__':
    unittest.main()
