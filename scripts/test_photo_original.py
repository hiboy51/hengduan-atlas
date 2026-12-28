"""Reject an unreviewed online photograph before writing its display copy."""
import unittest
from unittest.mock import patch

import import_landmark_photos as importer


class PhotoOriginal(unittest.TestCase):
    def setUp(self):
        url = "https://upload.wikimedia.org/wikipedia/commons/1/12/Example.jpg"
        self.item = {"original": {"url": url, "integrity": "sha256-" + "A"*43 + "="},
                     "takenOn": "2026-01-01", "dateEvidence": "EXIF"}
        self.info = {"mime": "image/jpeg", "url": url, "thumburl": url + "/thumb",
                     "extmetadata": {"LicenseShortName": {"value": "CC BY-SA 4.0"},
                                     "LicenseUrl": {"value": "https://creativecommons.org/licenses/by-sa/4.0/"},
                                     "Artist": {"value": "Example"}}}
        clock = patch.object(importer, "require_recent")
        clock.start()
        self.addCleanup(clock.stop)

    @patch.object(importer, "get")
    def test_not_approved(self, fetch):
        self.info["extmetadata"]["LicenseShortName"]["value"] = "All Rights Reserved"
        with self.assertRaisesRegex(ValueError, "license"):
            importer.process("example", self.item, self.info)
        fetch.assert_not_called()

    @patch.object(importer, "get")
    def test_wrong_original(self, fetch):
        for change in ({"crop": [0, 0, 200, 200]}, {"original": {"url": self.info["thumburl"]}}):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "reviewed uncropped"):
                importer.process("example", self.item | change, self.info)
        fetch.assert_not_called()

    @patch.object(importer, "get", return_value=b"substituted image")
    def test_replaced_file(self, fetch):
        with self.assertRaisesRegex(ValueError, "differs"):
            importer.process("example", self.item, self.info)
        fetch.assert_called_once_with(self.info["url"])
