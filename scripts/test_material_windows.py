"""Offline checks for the three non-overlapping material review windows."""
from contextlib import redirect_stdout
from datetime import date, timedelta
import io
import json
import unittest
from unittest.mock import patch

if __package__:
    from . import material_dates as dates
else:
    import material_dates as dates


class MaterialWindows(unittest.TestCase):
    def test_each_edge_is_listed_once(self):
        today = date(2027, 1, 1)
        sources = {str(n): dict(published=(date(2022, 1, 1) + timedelta(days=n-1)).isoformat())
                   for n in (1, 45, 46, 90, 91, 180, 181)}
        with patch.object(dates, 'media_uses', return_value=[]):
            rows = dates.expiring_materials(today, 365, sources, {}, {}, [])
        groups = dates.expiry_windows(today, rows)
        self.assertEqual([(g['fromDays'], g['toDays']) for g in groups], [(1, 45), (46, 90), (91, 180)])
        self.assertEqual([[r['daysUntilExpiry'] for r in g['deadlines']] for g in groups],
                         [[1, 45], [46, 90], [91, 180]])
        self.assertEqual(groups[0]['deadlines'][0]['lastUsable'], today.isoformat())
        self.assertEqual([g['deadlines'] for g in dates.expiry_windows(today, [])], [[], [], []])

    def test_date_precision_and_inclusive_calendar_cutoff(self):
        for value, start, end, last in (
            ('2022', '2022-01-01', '2022-12-31', '2027-01-01'),
            ('2024-02', '2024-02-01', '2024-02-29', '2029-02-01'),
            ('2023-02-28', '2023-02-28', '2023-02-28', '2028-02-29'),
            ('2024-02-29', '2024-02-29', '2024-02-29', '2029-02-28'),
        ):
            with self.subTest(value=value), patch.object(dates, 'media_uses', return_value=[]):
                today = date.fromisoformat(last)
                sources = {'url': dict(published=value)}
                rows = dates.expiring_materials(today, 180, sources, {}, {}, [])
                row, = dates.expiry_windows(today, rows)[0]['deadlines']
                self.assertEqual((row['date'], row['dateFrom'], row['dateTo']), (value, start, end))
                self.assertEqual((row['lastUsable'], row['firstExpired']),
                                 (last, (today + timedelta(days=1)).isoformat()))
                dates.require_recent(value, 'url', today)
                with self.assertRaisesRegex(ValueError, 'outside'):
                    dates.require_recent(value, 'url', date.fromisoformat(row['firstExpired']))

    def test_same_page_and_multiple_products_are_independent(self):
        today = date(2027, 1, 1)
        url = 'https://example.org/post'
        photos = {'external/peak/1': dict(url=url, role='place', title='山坡（第 2 图）',
                                         takenOn='2022-01-01/2022-01-12'),
                  'external/peak/2': dict(url=url, role='place', title='山顶（第 3 图）', takenOn='2022-03-01')}
        scenes = {'map.js/bay': ('2022-05-01', ['first', 'other']), 'rim/bay': ('2022-05-01', ['other'])}
        slot = 'article/water/1/satellite/bay/bay'
        with patch.object(dates, 'media_uses', return_value=[(slot, 'map.js/bay')]):
            rows = dates.expiring_materials(today, 180, {url: dict(published='2022-05')}, photos, scenes, [])
        a, b, c = [g['deadlines'] for g in dates.expiry_windows(today, rows)]
        self.assertEqual((a[0]['dateField'], a[0]['dateTo']), ('takenOn', '2022-01-12'))
        self.assertEqual([r['uses'][0]['scope'] for r in (a[0], b[0])],
                         ['use/external/peak/place@第 2 图', 'use/external/peak/place@第 3 图'])
        self.assertCountEqual([r['dateField'] for r in c], ['published', 'acquired', 'acquired'])
        for row in (r for r in c if r['kind'] == 'satellite'):
            scopes = [use['scope'] for use in row['uses']]
            self.assertEqual(scopes.count('use/' + slot), 1)
            self.assertEqual('satellite/rim/bay' in scopes, row['url'] == 'other')

    def test_report_checks_dates_before_partitioning(self):
        url = 'https://example.org/pass'
        with patch.object(dates, 'photo_records', return_value=[]), \
                patch.object(dates, 'satellite_records', return_value=[]), \
                patch.object(dates, 'citation_locations', return_value=[(url, dict(file='test'))]), \
                patch.object(dates, 'media_uses', return_value=[]), \
                patch.object(dates.Path, 'read_text', return_value=json.dumps({
                    url: dict(published='2022-01-01', evidence='first issue')})):
            out = io.StringIO()
            with redirect_stdout(out):
                dates.check_materials(date(2027, 1, 1), windows=True, as_json=True)
            result = json.loads(out.getvalue())
            self.assertEqual(result['days'], 180)
            self.assertEqual([len(g['deadlines']) for g in result['windows']], [1, 0, 0])
            with self.assertRaisesRegex(ValueError, 'outside'):
                dates.check_materials(date(2027, 1, 2), windows=True, as_json=True)

    def test_actual_column_frames_and_chart_references(self):
        scenes = {key: (p['acquired'], p.get('sources', [p['source']])) for key, p in dates.satellite_records()}
        locations = list(dates.citation_locations(detailed=True))
        rows = dates.expiring_materials(date(2026, 12, 27), 3650, {}, dict(dates.photo_records()),
                                        scenes, locations, detailed=True)
        scopes = {use['scope']: row for row in rows for use in row['uses'] if 'scope' in use}
        for section, keys in enumerate([('napa-winter', 'napa-spring'), ('caohai-may', 'caohai-august')], 1):
            for key in keys:
                row = scopes[f'use/article/wetland-seasons/{section}/satellite/{key}/{key}']
                self.assertEqual((row['date'], [row['url']]), scenes['seasonal/' + key])
        self.assertTrue(any(scope.startswith('explore/') for scope in scopes))
        visits = {(use['scope'], use['file']) for row in rows for use in row['uses']
                  if use.get('scope', '').startswith('use/chapter/rivers/visit/')}
        self.assertEqual(visits, {
            ('use/chapter/rivers/visit/' + scope, 'src/map/chapter.js') for scope in (
                'bing/satellite/bing/core-bing',
                'salt/story/lancang',
                'yangtze-first-bend/satellite/yangtze-first-bend/core-yangtze-first-bend',
            )
        })
        self.assertTrue(any('article/benzilan-flood-silt/2/chart' in use.get('references', [])
                            for _, use in locations))


if __name__ == '__main__':
    unittest.main()
