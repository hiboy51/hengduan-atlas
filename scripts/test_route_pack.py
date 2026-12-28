"""Check route metadata against a real shared tile without opening a browser."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).resolve().parent), *sys.path]):
    import verify_route_pack as verifier


class RouteMetadataTest(unittest.TestCase):
    def test_shared_core_and_view(self):
        key = "diexi-songping"
        pack = verifier.pack
        plans = json.loads(subprocess.check_output(["node", str(pack.ROOT / "scripts/route-pack-data.cjs")]))
        plan = next(item for item in plans if item["key"] == key)
        resources = pack.Resources()
        raw, original = resources.render(plan)
        original.update(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest(), inputSha256="test", withLinks=False)
        self.assertEqual(resources.dem["core-diexi"]["parent"], resources.dem["core-diexi-upper"]["parent"])
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / (key + ".html")).write_bytes(raw)

            def check(record):
                (folder / (key + ".json")).write_text(json.dumps(record))
                verifier.verify(key, plan, folder, resources, "test", False)

            check(original)
            member = "groups.diexi-banks.members.diexi-town"
            for field, wrong in (
                (member + ".core", None), (member + ".core", "core-diexi-upper"),
                ("targets.diexi.date", "2000-01-01"), ("targets.diexi.terrainStep", -1),
                ("targets.diexi-lookout.view", None), ("targets.diexi-lookout.view.imageStep", -1),
                ("rimImages", []), ("rimHeights", []), ("ordinary", False),
            ):
                with self.subTest(field=field, value=wrong):
                    changed = copy.deepcopy(original)
                    item = changed
                    *path, name = field.split(".")
                    for step in path:
                        item = item[step]
                    self.assertNotEqual(item[name], wrong)
                    item[name] = wrong
                    with self.assertRaises(ValueError):
                        check(changed)


if __name__ == "__main__":
    unittest.main()
