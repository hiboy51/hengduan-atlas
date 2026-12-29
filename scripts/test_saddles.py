"""Failure cases for the pass inventory and section fit."""
from base64 import b64encode
import math
import struct
import unittest

from build_saddles import LAT_M, LON_M, fit, pass_entries, sampler


class SaddleTests(unittest.TestCase):
    def test_inventory(self):
        catalog = {"road": {"type": "pass", "name": "山口"},
                   "view": {"type": "viewpoint", "name": "双用垭口"},
                   "platform": {"type": "viewpoint", "name": "山口观景平台", "aliases": ["山口"]}}
        groups = [{"members": [{"place": "road"}, {"place": "view", "kind": "pass"},
                               {"id": "trail", "kind": "pass", "label": "小垭口"},
                               {"id": "second", "kind": "site", "categories": ["pass"], "label": "古道"}]}]
        self.assertEqual(set(pass_entries(catalog, {"view": ["pass"]}, groups)), {"road", "view", "trail", "second"})
        with self.assertRaisesRegex(ValueError, "view"):
            pass_entries(catalog, {}, groups)
        with self.assertRaisesRegex(ValueError, "view"):
            pass_entries(catalog, {}, [])

    def test_rejects_missing_values_and_out_of_bounds(self):
        grid = {"bounds": [0, 0, 1, 1], "w": 2, "h": 2,
                "height": b64encode(struct.pack("<4h", -32768, 100, 100, 100))}
        with self.assertRaisesRegex(ValueError, "Missing"):
            sampler(grid)((.5, .5))
        with self.assertRaisesRegex(ValueError, "outside"):
            sampler(grid)((-1, 0))

    def test_all_samples_must_support_saddle(self):
        def saddle(point):
            x, y = point[0] * LON_M, point[1] * LAT_M
            return 4200 + (y*y - x*x) / 10000

        def reversed_ring(point):
            radius = math.hypot(point[0] * LON_M, point[1] * LAT_M)
            return 8400 - saddle(point) if 350 < radius < 500 else saddle(point)

        pin = (0, 0)
        window = (pin, 600)
        self.assertEqual(fit(pin, saddle)["offset"], 0)
        self.assertIsNone(fit(pin, lambda p: 4200, window))
        self.assertIsNone(fit(pin, lambda p: 4200 + p[1] * LAT_M, window))
        # All four endpoints and the four midpoints still pass.
        self.assertIsNone(fit(pin, reversed_ring, window))
