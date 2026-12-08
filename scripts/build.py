"""Build the offline atlas from the HTML, data, CSS, and JavaScript sources."""

import argparse
import re
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = PROJECT / "src/index.html"
OUTPUT = PROJECT / "dist/index.html"
INCLUDE = re.compile(r"/\* @include(-line)? ([^*\s]+) \*/")


def expand(path, stack=()):
    if path in stack:
        chain = " → ".join(item.relative_to(PROJECT).as_posix() for item in (*stack, path))
        raise ValueError(f"Recursive include: {chain}")

    def insert(match):
        included = (PROJECT / match[2]).resolve()
        if not included.is_relative_to(PROJECT):
            raise ValueError(f"Include outside the project: {match[2]}")
        result = expand(included, (*stack, path))
        return result.removesuffix("\n") if match[1] else result

    return INCLUDE.sub(insert, path.read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    result = expand(ENTRY)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(result.encode("utf-8"))
    print(args.output)


if __name__ == "__main__":
    main()
