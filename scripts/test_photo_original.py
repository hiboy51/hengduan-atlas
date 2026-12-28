"""Reject an unreviewed online photograph before writing its display copy."""
import hashlib
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import import_landmark_photos as importer


class PhotoOriginal(unittest.TestCase):
    def setUp(self):
        url = "https://upload.wikimedia.org/wikipedia/commons/1/12/Example.jpg"
        self.item = {"original": {"url": url, "integrity": "sha256-" + "A"*43 + "="},
                     "takenOn": "2026-01-01", "dateEvidence": "EXIF"}
        self.info = {"mime": "image/jpeg", "url": url, "thumburl": url + "/thumb",
                     "descriptionurl": "https://commons.wikimedia.org/wiki/File:Example.jpg",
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

    @patch.object(importer, "get")
    def test_crop_keeps_the_reviewed_source_version(self, fetch):
        payload = b"reviewed file"
        digest = hashlib.sha256(payload).hexdigest()
        crop = {**self.item, "sourceSha256": digest, "crop": [0, 0, 200, 200]}
        del crop["original"]
        with TemporaryDirectory() as folder:
            root = Path(folder)
            local = root / (digest + ".jpg")
            local.write_bytes(payload)
            with self.assertRaisesRegex(ValueError, "crop source differs"):
                importer.process("example", crop, self.info | {"sha1": "0"*40}, root)
            local.write_bytes(b"substitute")
            revision = {"sha1": hashlib.sha1(local.read_bytes()).hexdigest()}
            with self.assertRaisesRegex(ValueError, "crop source differs"):
                importer.process("example", crop, self.info | revision, root)
        fetch.assert_not_called()

    @patch.object(importer, "get")
    def test_additional_restrictions_stop_import(self, fetch):
        self.info["extmetadata"]["Restrictions"] = {"value": "personality"}
        with self.assertRaisesRegex(ValueError, "rights restrictions"):
            importer.process("example", self.item, self.info)
        fetch.assert_not_called()

    @patch.object(importer, "get", return_value=b"substituted image")
    def test_replaced_file(self, fetch):
        with self.assertRaisesRegex(ValueError, "differs"):
            importer.process("example", self.item, self.info)
        fetch.assert_called_once_with(self.info["url"])

    @patch.object(importer, "get", return_value=b"substituted image")
    def test_analytics_are_not_part_of_the_original(self, fetch):
        info = self.info | {"url": self.info["url"] + "?utm_source=commons.wikimedia.org"}
        with self.assertRaisesRegex(ValueError, "differs"):
            importer.process("example", self.item, info)
        fetch.assert_called_once_with(self.info["url"])


class GalleryCredit(unittest.TestCase):
    def setUp(self):
        self.source = {"sourceType": "unsplash", "url": "https://unsplash.com/photos/valley-ABCDEFGHIJK",
                       "title": "Valley", "license": "Unsplash License",
                       "licenseUrl": "https://unsplash.com/license", "sha256": "a"*64,
                       "licenseEvidence": "Free to use under the Unsplash License"}
        self.item = {"credit": "Example", "takenOn": "2026-02-20", "dateEvidence": "DateTimeOriginal",
                     "gallery": self.source}

    def test_reject_mismatched_site_or_deed(self):
        flickr = {"sourceType": "flickr", "url": "https://www.flickr.com/photos/example/1234/",
                  "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/"}
        importer.validate_attribution(flickr)
        importer.validate_attribution(self.source)
        for invalid in (self.source | {"url": "https://unsplash.com/plus/photos/valley-ABCDEFGHIJK"},
                        self.source | {"url": "https://images.unsplash.com/photo-12345"},
                        self.source | {"frameAt": "03:15"},
                        self.source | {"original": {"url": self.source["url"]}},
                        self.source | {"licenseUrl": flickr["licenseUrl"]},
                        flickr | {"url": "https://www.flickr.com/photos/example/"},
                        flickr | {"license": "CC BY-SA 4.0"}, flickr | {"license": "All Rights Reserved"},
                        flickr | {"license": "CC BY-NC 4.0"},
                        flickr | {"license": "CC BY 4.9", "licenseUrl": "https://creativecommons.org/licenses/by/4.9/"},
                        flickr | {"licenseUrl": "https://creativecommons.org/licenses/by-nc/4.0/"}):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                importer.validate_attribution(invalid)

    def test_report_frame_requires_exact_credit_and_position(self):
        report = self.source | {
            "sourceType": "peopo", "url": "https://www.peopo.org/news/123456",
            "license": "CC BY 3.0 TW", "licenseUrl": "https://creativecommons.org/licenses/by/3.0/tw/",
            "frameAt": "04:13", "reportDisclosesAI": True
        }
        info = importer.gallery_info("example", self.item | {"gallery": report}, Path("verified"))
        self.assertEqual(info["frameAt"], "04:13")
        self.assertIs(info["reportDisclosesAI"], True)
        importer.validate_attribution(report | {"reportDisclosesAI": False})
        with self.assertRaises(ValueError):
            importer.validate_attribution({k: v for k, v in report.items() if k != "reportDisclosesAI"})
        self.assertEqual(info["title"], report["title"])
        for change in ({"url": "https://www.peopo.org/files/source.mp4"}, {"title": ""},
                       {"reportDisclosesAI": "false"},
                       {"license": "CC BY-NC 3.0 TW"},
                       {"licenseUrl": "https://creativecommons.org/licenses/by/3.0/"},
                       {"frameAt": "01:60"}, {"frameAt": ""}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                importer.validate_attribution(report | change)

    @patch.object(importer, "require_recent")
    @patch.object(importer, "get")
    def test_local_copy_is_versioned_and_never_hotlinked(self, fetch, _clock):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            for field in ("sha256", "licenseEvidence", "title"):
                with self.subTest(field=field), self.assertRaises(ValueError):
                    importer.gallery_info("example", self.item | {"gallery": self.source | {field: ""}}, root)
            info = importer.gallery_info("example", self.item, root)
            (root / "example.jpg").write_bytes(b"\xff\xd8\xffdifferent")
            with self.assertRaisesRegex(ValueError, "differs"):
                importer.process("example", self.item, info)
            with self.assertRaisesRegex(ValueError, "reviewed uncropped"):
                importer.process("example", self.item | {"original": {"url": self.source["url"]}}, info)
        fetch.assert_not_called()
