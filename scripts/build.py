"""Build the offline atlas from the HTML, data, CSS, and JavaScript sources."""

import argparse
import hashlib
import json
import re
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = PROJECT / "src/index.html"
OUTPUT = PROJECT / "dist/index.html"
INCLUDE = re.compile(r"/\* @include(-line)? ([^*\s]+) \*/")


def expand(path, stack=(), overrides=None):
    if path in stack:
        chain = " → ".join(item.relative_to(PROJECT).as_posix() for item in (*stack, path))
        raise ValueError(f"Recursive include: {chain}")

    def insert(match):
        included = (PROJECT / match[2]).resolve()
        if not included.is_relative_to(PROJECT):
            raise ValueError(f"Include outside the project: {match[2]}")
        result = expand(included, (*stack, path), overrides)
        return result.removesuffix("\n") if match[1] else result

    if overrides and path in overrides:
        return overrides[path]
    return INCLUDE.sub(insert, path.read_text(encoding="utf-8"))


def streaming_assets(destination):
    """Keep overview rasters inline and package local layers for on-demand delivery."""
    specifications = (
        ("data/terrain", ("elevation.js", "expanded-elevation.js", "detail-elevation.js"), "height"),
        ("data/imagery", ("satellite.js", "expanded-satellite.js", "detail-satellite.js"), "image"),
    )
    files, bundles = {}, {}
    for directory, filenames, field in specifications:
        for filename in filenames:
            path = PROJECT / directory / filename
            declaration, expression = path.read_text(encoding="utf-8").split("=", maxsplit=1)
            entries = json.loads(expression.strip().removesuffix(";"))
            files[path] = (declaration, entries)
            for name, entry in entries.items():
                if name.startswith(("close-", "core-")) or (field == "image" and name in {"overview-context", "regional"}):
                    bundles.setdefault(name, {})[field] = entry.pop(field)

    assets = destination / "tiles"
    assets.mkdir(parents=True, exist_ok=True)
    locations = {}
    for name, fields in bundles.items():
        required = {"image"} if name in {"overview-context", "regional"} else {"height", "image"}
        if set(fields) != required:
            raise ValueError(f"Incomplete streaming bundle: {name}")
        payload = json.dumps(fields, separators=(",", ":")).encode()
        version = hashlib.sha256(payload).hexdigest()[:12]
        filename = f"{name}-{version}.json"
        (assets / filename).write_bytes(payload)
        locations[name] = "tiles/" + filename

    overrides = {}
    for path, (declaration, entries) in files.items():
        for name, entry in entries.items():
            photo_basemap = name in {"overview-context", "regional"}
            if name in locations and (path.parent.name == "imagery") == photo_basemap:
                entry["bundle"] = locations[name]
        overrides[path] = declaration + "=" + json.dumps(entries, ensure_ascii=False, separators=(",", ":")) + ";\n"
    return overrides


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--streaming", action="store_true", help="Build a web version with load-on-demand local layers.")
    args = parser.parse_args()
    output = args.output or (PROJECT / "dist/web/index.html" if args.streaming else OUTPUT)
    output.parent.mkdir(parents=True, exist_ok=True)
    overrides = streaming_assets(output.parent) if args.streaming else None
    result = expand(ENTRY, overrides=overrides)
    output.write_bytes(result.encode("utf-8"))
    print(output)


if __name__ == "__main__":
    main()
