"""Validate the offline build and the landmark data contracts."""

import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from build import ENTRY, PROJECT, expand


def read_literal(relative_path):
    source = (PROJECT / relative_path).read_text(encoding="utf-8").strip()
    return json.loads(source.split("=", maxsplit=1)[1].removesuffix(";"))


def check_data():
    catalog = (PROJECT / "content/catalog.js").read_text(encoding="utf-8")
    base_places = set(re.findall(r"^\s*(\w+):\['[^']+','(?:site|peak|lake|ice)'", catalog, re.M))
    extra = read_literal("content/extra-landmarks.js")
    assert not base_places.intersection(extra), "A landmark ID occurs in both catalogs."
    places = base_places | set(extra)
    assert places, "The atlas catalog is empty."
    geography = read_literal("content/landmark-geography.js")
    assert places == set(geography), "Every landmark must have geographic context."

    index = read_literal("data/terrain/closeup-index.js")
    assert places == set(index), "Every landmark must have a closeup scene."
    elevations = read_literal("data/terrain/elevation.js")
    imagery = read_literal("data/imagery/satellite.js")
    for area in set(index.values()):
        terrain, photo = elevations[area], imagery[area]
        assert terrain["bounds"] == photo["bounds"], f"Mismatched terrain and imagery extent: {area}"
        assert terrain["w"] > 1 and terrain["h"] > 1 and terrain["height"], f"Empty terrain: {area}"
        assert photo["image"].startswith("data:image/"), f"Missing inline imagery: {area}"
    print(f"Validated {len(places)} landmarks and {len(set(index.values()))} closeup scenes.")


def check_build():
    page = expand(ENTRY)
    assert re.search(r'<script\b[^>]*\bsrc\s*=', page, re.I) is None, "The atlas must open offline."
    assert 'globalThis.Hengduan3D' in page and 'id="ha-scene"' in page
    assert not re.search(r"/\* @include(?:-line)? ", page), "An include marker was not expanded."
    node = shutil.which("node")
    if node:
        with tempfile.TemporaryDirectory() as directory:
            for i, script in enumerate(re.findall(r"<script>(.*?)</script>", page, re.S)):
                target = Path(directory) / f"atlas-{i}.js"
                target.write_text(script, encoding="utf-8")
                subprocess.run([node, "--check", target], check=True)
        print("JavaScript syntax validated with Node.js.")
    else:
        print("Skipped JavaScript syntax validation because Node.js is unavailable.")
    print("Offline HTML build validated.")


if __name__ == "__main__":
    check_data()
    check_build()
