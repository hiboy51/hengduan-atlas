"""Build and verify the offline atlas assets independently of the web output."""

import argparse
from base64 import b64encode
from collections import defaultdict
from functools import cache
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from build import PROJECT, check_materials, check_replacements, expand, streaming_page
from check import check_streaming_build
from material_dates import (citation_locations, expiring_materials, photo_records, satellite_records,
                            today_in_china)
from photo_sources import validate_attribution

MOBILE = PROJECT / "src/mobile"
OUTPUT = PROJECT / "dist/mobile/index.html"
TYPES = {".html": "text/html", ".js": "text/javascript", ".json": "application/json",
         ".bin": "application/octet-stream", ".webp": "image/webp",
         ".svg": "image/svg+xml", ".png": "image/png"}
ASSET = re.compile(r"tiles/[a-z0-9-]+-([a-f0-9]{12})\.(?:json|js|bin|webp|svg|png)")
EXTERNAL = ("external/", "illustration/")


def material_inventory():
    """Keep each use and its original clock, even when several uses share a URL."""
    sources = json.loads((PROJECT / "data/text-sources.json").read_text())
    photos = dict(photo_records())
    excluded = []
    for label, photo in photos.items():
        if label.startswith(EXTERNAL):
            excluded.append(label)
            continue
        # Check both sets of distributable pictures *before* writing any assets.
        validate_attribution(photo)
        if "original" in photo:
            excluded.append(label + "/original")
    scenes = {label: (record["acquired"], record.get("sources") or [record["source"]])
              for label, record in satellite_records()}
    records = expiring_materials(today_in_china(), 6 * 366, sources, photos, scenes,
                                 citation_locations(detailed=True), detailed=True)
    materials = []
    for row in records:
        if row.get("label", "").startswith(EXTERNAL):
            # Observation directions can cite a photo whose pixels stay off-device.
            uses = [use for use in row["uses"] if use["file"] == "content/viewpoint-relations.js"]
            if not uses:
                continue
            row = dict(row, kind="observation", uses=uses)
        if row["kind"] == "photo":
            photo = photos[row["label"]]
            row = dict(row, **{key: photo[key] for key in ("author", "license", "licenseUrl")})
        materials.append(row)
    return materials, excluded


def expiry_rules(materials):
    """Group the deadlines by Beijing day, preserving distinct roles and routes."""
    rules = defaultdict(set)
    for row in materials:
        tokens = rules[row["firstExpired"]]
        if row["kind"] == "photo":
            tokens.add(row["label"])
        elif row["kind"] in ("satellite", "text"):
            tokens.add(row["url"])
        for use in row["uses"]:
            source = use["file"]
            if source == "content/viewpoint-relations.js":
                tokens.add("view/" + use["key"].split("/")[0])
            elif source == "content/column-library.js":
                for ref in use.get("references", []):
                    tokens.add("/".join(ref.split("/")[:2]))
            elif source == "docs/audit-west/guide.json":
                tokens.add("guide/" + use["id"])
            elif source.startswith("docs/audit-west/"):
                for category in use["categories"]:
                    key = "lixiao" if category == "lixiao-route" else category
                    tokens.add(f"stop/{key}/{use['id']}")
            elif use.get("scope", "").startswith("satellite/"):
                prefix = "rim/" if source.endswith("/satellite-rims.json") else "tile/"
                tokens.add(prefix + use["key"])
    return {day: sorted(tokens) for day, tokens in sorted(rules.items())}


@cache
def mobile_music():
    # Ship one frozen conversion of the atlas's existing score. No browser
    # or encoder is needed at APK build time, nor on the reader's device.
    music = PROJECT / "src/music"
    reference = json.loads((music / "river.flac.json").read_text())
    track = (music / "river.flac").read_bytes()
    digest = sha256(track).hexdigest()
    if (reference["sourceSha256"] != sha256((music / "river.js").read_bytes()).hexdigest()
            or digest != reference["flacSha256"] or not track.startswith(b"fLaC")):
        raise ValueError("Re-export and verify the mobile loop with scripts/render-mobile-audio.cjs")
    return f"tiles/river-{digest[:12]}.bin", track


class OfflineAtlas:
    def __init__(self, materials):
        self.materials = materials

    def section(self, code):
        if code == "deadlines":
            rules = json.dumps(expiry_rules(self.materials), ensure_ascii=False, separators=(",", ":"))
            return "const firstExpired=" + rules + ";\n"
        if code.startswith("include "):
            path = (MOBILE / code.removeprefix("include ")).resolve()
            if not path.is_relative_to(MOBILE):
                raise ValueError(f"Include outside src/mobile: {path}")
            return expand(path, mobile=self) + "\n"
        return code + "\n"

    @staticmethod
    def prepare_photo(photo):
        photo.pop("original", None)

    @staticmethod
    def overrides():
        track, _ = mobile_music()
        return {
            PROJECT / "src/music/river.js":
                (MOBILE / "track.js").read_text().replace("ATLAS_TRACK", json.dumps(track)),
            PROJECT / "content/external-landmark-photos.js": "const landmarkExternalPhotos={};",
            PROJECT / "content/column-photo-links.js": "const columnPhotoLinks={};",
            PROJECT / "src/source-reader.js":
                "const sourceReader={open:false,snapshot:()=>({}),reopen:()=>false};",
        }

    @staticmethod
    def shell(page):
        page = page.replace('<html lang="zh-CN">', f'<html lang="zh-CN" data-atlas-app="offline" data-atlas-content="{content_id()}">')
        page = page.replace(' target="_blank" rel="noopener noreferrer"', '')
        page = re.sub(r' href="(https?://[^"]+)"', r' data-credit="\1"', page)
        # The three inline boot scripts and the hashed local runtime are the
        # only executable inputs. No origin, redirect or bridge is trusted for
        # online imagery. Keep data/blob URLs only for the startup preview.
        hashes = ["'sha256-" + b64encode(sha256(script.encode()).digest()).decode() + "'"
                  for script in re.findall(r"<script>(.*?)</script>", page, re.S)]
        policy = ("default-src 'none'; script-src 'self' " + " ".join(hashes)
                  + "; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; "
                    "base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'")
        return page.replace('<meta charset="utf-8">', '<meta charset="utf-8">'
                            f'<meta http-equiv="Content-Security-Policy" content="{policy}">', 1)


@cache
def content_id():
    """Identify input data independently of the host, Git commit or output folder."""
    result = sha256()
    paths = [path for name in ("content", "data", "docs/audit-west")
             for path in (PROJECT / name).rglob("*") if path.is_file() and not path.name.startswith(".")]
    paths += [PROJECT / "scripts" / name for name in ("material_dates.py", "photo_sources.py")]
    for path in sorted(paths):
        result.update(path.relative_to(PROJECT).as_posix().encode() + b"\0")
        result.update(sha256(path.read_bytes()).digest())
    return result.hexdigest()


def entry(name, data):
    digest = sha256(data).hexdigest()
    if name != "index.html":
        match = ASSET.fullmatch(name)
        if not match or match[1] != digest[:12]:
            raise ValueError(f"Unexpected or corrupt atlas asset: {name}")
    return dict(path=name, bytes=len(data), type=TYPES[Path(name).suffix], sha256=digest)


def inventory(directory):
    files = []
    for path in sorted(directory.rglob("*")):
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink: {path}")
        if path.is_file():
            files.append(entry(path.relative_to(directory).as_posix(), path.read_bytes()))
    return files


def compare(expected, actual):
    by_path = {row["path"]: row for row in expected}
    if len(by_path) != len(expected):
        raise ValueError("Duplicate atlas manifest paths")
    seen = set()
    for row in actual:
        name = row["path"]
        if name in seen or row != by_path.get(name):
            raise ValueError(f"Duplicate, unexpected or modified atlas asset: {name}")
        seen.add(name)
    if missing := by_path.keys() - seen:
        raise ValueError(f"Missing atlas assets: {sorted(missing)}")


def check_offline(output, files, materials):
    check_streaming_build(output, mobile=OfflineAtlas(materials))
    page = output.read_text()
    runtime, = re.findall(r'<script defer src="([^"]+)">', page)
    script = (output.parent / runtime).read_text()
    actual = {row["path"] for row in files} - {"index.html"}
    track, data = mobile_music()
    if (output.parent / track).read_bytes() != data:
        raise ValueError("Wrong offline music asset")
    references = {m[0] for m in ASSET.finditer(page + script)}
    if actual != references:
        raise ValueError(f"Unresolved or unreferenced offline assets: {actual ^ references}")
    if not all(token in page for token in ('data-atlas-app="offline"', f'data-atlas-content="{content_id()}"', "frame-src 'none'", "connect-src 'self'")):
        raise ValueError("Missing offline restrictions")
    for token in ("data-saved-export", "data-saved-import", "data-original-photo", "data-reader=",
                  '"original":', "loadOriginal(", "createElement('iframe')", "target='_blank'", 'target="_blank"',
                  'href="http', 'src="http', '导入清单', '导出', '在线原片', '原站照片', '仅外链', '/* @mobile'):
        if token in page or token in script:
            raise ValueError(f"Online or file feature in the offline bundle: {token}")
    if "fetch(" in script or page.count("fetch(") != 1 or "mode:'same-origin',redirect:'error'" not in page:
        raise ValueError("Unexpected offline network path")
    if "(pointer:coarse) and (max-height:530px)" in script:
        raise ValueError("Compact phone controls must work with an attached mouse")
    rules, = re.findall(r"const firstExpired=(.+?);\n", script)
    if json.loads(rules) != expiry_rules(materials):
        raise ValueError("Incomplete offline expiry data")


def verify(output, manifest, apk=None, *, check_sources=False):
    record = json.loads(manifest.read_text())
    files = record["files"]
    if (record["version"] != 1 or record["entry"] != "index.html"
            or record["bytes"] != sum(file["bytes"] for file in files)
            or record["firstExpired"] != record["materials"][0]["firstExpired"]):
        raise ValueError("Invalid offline asset manifest")
    compare(files, inventory(output.parent))
    if check_sources:
        check_materials()
        check_replacements()
        materials, excluded = material_inventory()
        if (record["materials"] != materials or record["excluded"] != excluded
                or record["contentId"] != content_id()):
            raise ValueError("Stale offline content manifest")
        check_offline(output, files, materials)
    if apk:
        prefix = "assets/atlas/"
        with ZipFile(apk) as package:
            compare(files, (entry(item.filename.removeprefix(prefix), package.read(item))
                            for item in package.infolist()
                            if item.filename.startswith(prefix) and not item.is_dir()))
    print(f"Verified {len(files)} assets, {record['bytes']:,} bytes, content {record['contentId'][:16]}"
          + (f" in {apk}" if apk else ""))


def build(output, manifest):
    check_materials()
    check_replacements()
    materials, excluded = material_inventory()
    directory = output.parent
    directory.parent.mkdir(parents=True, exist_ok=True)
    # Build in a fresh sibling, never in dist/web or on top of old hashed tiles.
    # Only replace an empty directory or our own last verified output.
    if directory.exists() and any(directory.iterdir()):
        if not manifest.is_file():
            raise ValueError(f"Not a managed offline atlas output: {directory}")
        compare(json.loads(manifest.read_text())["files"], inventory(directory))
    with TemporaryDirectory(dir=directory.parent, prefix=".atlas-mobile-") as work:
        stage = Path(work) / "new"
        stage.mkdir()
        page = streaming_page(stage, mobile=OfflineAtlas(materials))
        track, data = mobile_music()
        (stage / track).write_bytes(data)
        (stage / output.name).write_text(page, encoding="utf-8")
        files = inventory(stage)
        check_offline(stage / output.name, files, materials)
        revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=PROJECT, text=True).strip()
        record = dict(version=1, source=revision, contentId=content_id(), entry=output.name,
                      files=files, bytes=sum(row["bytes"] for row in files),
                      firstExpired=materials[0]["firstExpired"], materials=materials, excluded=excluded)
        temporary = Path(work) / "manifest.json"
        temporary.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
        previous = Path(work) / "previous"
        if directory.exists():
            directory.rename(previous)
        try:
            stage.rename(directory)
            temporary.replace(manifest)
        except OSError:
            if not stage.exists():
                directory.rename(stage)
            if previous.exists():
                previous.rename(directory)
            raise
    print(output, manifest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--check", action="store_true", help="Verify an existing build without writing")
    parser.add_argument("--apk", type=Path, help="Compare assets/atlas/ in this APK to the existing build")
    args = parser.parse_args()
    output = args.output.absolute()
    directory = output.parent
    if output.name != "index.html" or directory.is_symlink() or directory.resolve() == PROJECT / "dist/web":
        parser.error("Choose an independent mobile output directory ending in /index.html")
    manifest = directory.with_name(directory.name + "-manifest.json")
    if not args.check and not args.apk:
        build(output, manifest)
    verify(output, manifest, args.apk, check_sources=args.check)


if __name__ == "__main__":
    main()
