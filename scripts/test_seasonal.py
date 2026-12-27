"""Check that a time pair still shows the same ground after a material update."""
from copy import deepcopy
from datetime import date
import unittest

if __package__:
    from . import material_dates as dates
    from .seasonal import check_pair, crop_bytes
else:
    import material_dates as dates
    from seasonal import check_pair, crop_bytes


class SeasonalCrops(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.crops = {key: row for key, row in
                     dates.read_literal(dates.ROOT / "content/satellite-plates.js").items() if "file" in row}
        cls.first, cls.last = "napa-winter", "napa-spring"

    def test_crop_pixels_and_provenance(self):
        for key, crop in self.crops.items():
            with self.subTest(key=key):
                self.assertTrue(crop_bytes(dates.IMAGERY, crop))
                scene = crop["scene"]
                dates.image_period(scene, key, date.fromisoformat(scene["acquired"]))

    def test_reversed_dates_or_different_ground(self):
        check_pair(self.crops, self.first, self.last)
        for pair in [(self.last, self.first), (self.first, self.first),
                     (self.first, "caohai-august"), (None, self.last)]:
            with self.assertRaises(ValueError):
                check_pair(self.crops, *pair)
        for key, value in (("extent", [562210, 3083780, 565410, 3086180]), ("orbit", "R104"),
                           ("source", self.crops[self.last]["scene"]["source"].replace("S2C", "S2B"))):
            other = deepcopy(self.crops)
            other[self.last]["scene"][key] = value
            with self.assertRaises(ValueError):
                check_pair(other, self.first, self.last)

    def test_do_not_accept_a_picture_relabelled_as_another_year(self):
        crop = self.crops[self.first]
        for invalid in [{"file": "../" + crop["file"]}, {"tile": "core-napa"},
                        {"sha256": "0" * 64},
                        {"scene": crop["scene"] | {"w": 321}},
                        {"scene": crop["scene"] | {"acquired": "2025-01-16"}}]:
            with self.assertRaises(ValueError):
                crop_bytes(dates.IMAGERY, crop | invalid)

    def test_every_frame_keeps_its_article_and_section(self):
        photos = dict(dates.photo_records())
        tiles = {key.split("/")[1]: key for key, _ in dates.satellite_records() if not key.startswith("rim/")}
        uses = [(scope, label) for scope, label in dates.media_uses(photos, tiles) if label.startswith("seasonal/")]
        for number, keys in enumerate([(self.first, self.last), ("caohai-may", "caohai-august")], 1):
            self.assertEqual([key for scope, key in uses
                              if scope.startswith(f"article/wetland-seasons/{number}/satellite/")],
                             ["seasonal/" + key for key in keys])
        self.assertEqual({key for _, key in uses}, {"seasonal/" + key for key in self.crops})


if __name__ == "__main__":
    unittest.main()
