"""Validate the atlas's rolling five-calendar-year publication and capture window."""
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
IMAGERY = ROOT / "data/imagery"


def today_in_china():
    return datetime.now(timezone(timedelta(hours=8))).date()


def cutoff(today):
    year = today.year - 5
    return date(year, today.month, min(today.day, monthrange(year, today.month)[1]))


def period(value):
    """An imprecise date is usable only when all its possible days qualify."""
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}(?:-[0-9]{2}(?:-[0-9]{2})?)?", value):
        raise ValueError("expected YYYY, YYYY-MM or YYYY-MM-DD")
    if len(value) == 4:
        return date(int(value), 1, 1), date(int(value), 12, 31)
    first = date.fromisoformat(value + "-01" if len(value) == 7 else value)
    last = first.replace(day=monthrange(first.year, first.month)[1]) if len(value) == 7 else first
    return first, last


def require_recent(value, label, today=None):
    today = today or today_in_china()
    try:
        first, last = period(value)
    except ValueError as error:
        raise ValueError(f"{label}: invalid date {value!r} ({error})") from error
    if first < cutoff(today) or last > today:
        raise ValueError(f"{label}: {value} outside {cutoff(today)} … {today}")
    return first, last


def image_period(record, label, today):
    acquired = record.get("acquired")
    parts = acquired.split("/") if isinstance(acquired, str) else []
    if len(parts) not in (1, 2) or any(len(p) != 10 for p in parts):
        raise ValueError(f"{label}: missing or invalid acquisition date {acquired!r}")
    for value in parts:
        require_recent(value, label, today)
    if parts[0] > parts[-1]:
        raise ValueError(f"{label}: reversed acquisition interval")
    source = record.get("source", "")
    links = record.get("sources", [source])
    if not isinstance(source, str) or not isinstance(links, list) or not links or links[0] != source:
        raise ValueError(f"{label}: no product source")
    if record.get("mosaic"):
        if (record["mosaic"] != "modis-terra-truecolor" or links != [source] or len(parts) != 2
                or not source.startswith("https://worldview.earthdata.nasa.gov/?v=")
                or not source.endswith("&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=" + parts[0])):
            raise ValueError(f"{label}: invalid mosaic source or acquisition interval")
    else:
        for link in links:
            scene = re.fullmatch(r"https://earth-search\.aws\.element84\.com/v1/collections/"
                                 r"sentinel-2-l2a/items/S2[A-Z]_\w{5}_(\d{8})_\d+_L2A", str(link))
            if not scene or scene[1] != acquired.replace("-", ""):
                raise ValueError(f"{label}: product URL disagrees with {acquired}: {link}")
    return parts[0]


def read_literal(path):
    return json.loads(path.read_text(encoding="utf-8").split("=", 1)[1].strip().removesuffix(";"))


def photo_date(photo, label, today):
    if not isinstance(photo.get("dateEvidence"), str) or not photo["dateEvidence"].strip():
        raise ValueError(f"{label}: missing capture date evidence")
    taken = photo.get("takenOn")
    if label.startswith("external/") and isinstance(taken, str) and "/" in taken:
        # An original travel account can establish the trip dates without a day for this shot.
        dates = taken.split("/")
        if len(dates) != 2 or any(len(d) != 10 for d in dates) or dates[0] >= dates[1]:
            raise ValueError(f"{label}: invalid capture interval {taken}")
        first, _ = require_recent(dates[0], label, today)
        _, last = require_recent(dates[1], label, today)
        return first, last
    return require_recent(taken, label, today)


def photo_records():
    for key, photo in json.loads((IMAGERY / "landmark-photos.json").read_text()).items():
        yield "landmark/" + key, photo
    for key, photo in read_literal(IMAGERY / "photographs.js").items():
        yield "story/" + key, photo
    for key, photos in read_literal(ROOT / "content/external-landmark-photos.js").items():
        for index, photo in enumerate(photos, 1):
            yield f"external/{key}/{index}", photo
    # An illustration may point to one numbered picture in a larger report.
    # The report's publication date cannot stand in for the photographer's date.
    for article, sections in read_literal(ROOT / "content/column-photo-links.js").items():
        for section, photo in sections.items():
            yield f"illustration/{article}/{section}", photo


def satellite_records():
    for path in sorted(IMAGERY.glob("*.js")):
        if path.name in {"photographs.js", "landmark-photo-runtime.js", "satellite-rims.js"}:
            continue
        for key, record in read_literal(path).items():
            yield path.name + "/" + key, record
    rims = json.loads((IMAGERY / "satellite-rims.json").read_text())["tiles"]
    if rims.keys() != read_literal(IMAGERY / "satellite-rims.js").keys():
        raise ValueError("Satellite surround image and provenance lists differ")
    for key, record in rims.items():
        yield "rim/" + key, record


# These are links to geometry and attribution, never editorial sources.
MAP_OBJECT = re.compile(r"https://www\.openstreetmap\.org/(?:(?:node|way|relation)/\d+|copyright|\?mlat=[\d.]+&mlon=[\d.]+#map=[\d./]+)")
URL = re.compile(r"""https?://[^\s"'<>\x60]+""")


def cited_urls():
    # The trail labels appear in the atlas. Their selection evidence stays in the audit.
    for name in ("routes", "seasons", "snow"):
        path = ROOT / f"docs/audit-west/{name}.json"
        for item in json.loads(path.read_text(encoding="utf-8")):
            if not item.get("basis", "").strip() or not item.get("source"):
                raise ValueError(f"{path}: missing evidence for {item['id']}")
            yield item["source"], str(path.relative_to(ROOT))
    files = [p for directory in ("content", "src", "design/v012")
             for p in (ROOT / directory).rglob("*") if p.suffix in {".js", ".html", ".css"}]
    for path in files:
        if path.name in {"external-landmark-photos.js", "column-photo-links.js"}:
            continue  # Checked individually, including role-specific references.
        body = path.read_text(encoding="utf-8")
        if path == ROOT / "src/index.html":
            # The attribution dialog lists legal notices and map datasets.
            body = re.sub(r'<dialog [^>]*id="ha-attribution".*?</dialog>', "", body, flags=re.S)
        for match in URL.finditer(body):
            url = match[0]
            if url == "http://www.w3.org/2000/svg":
                continue
            if path.name in {"travel-groups.js", "extra-landmarks.js", "other-peak-groups.js",
                             "gongga-group.js"} and MAP_OBJECT.fullmatch(url):
                continue
            if path.name == "atlas.js" and url == "https://dataspace.copernicus.eu/terms-and-conditions":
                continue
            if path.name in {"elevations.js", "saddle.js"} and url in {
                "https://registry.opendata.aws/terrain-tiles/",
                "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM",
            }:
                continue
            yield url, str(path.relative_to(ROOT))


def first_expired(first):
    # On Feb 29 the inclusive calendar boundary clamps to Feb 28.
    year = first.year + 5
    last = date(year, first.month, min(first.day, monthrange(year, first.month)[1]))
    while cutoff(last + timedelta(days=1)) <= first:
        last += timedelta(days=1)
    return last + timedelta(days=1)


def check_materials(today=None, report=False):
    today = today or today_in_china()
    issues, deadlines = [], set()

    def verify(fn, *args):
        try:
            result = fn(*args, today)
            if report:
                if fn == image_period:
                    first, label = date.fromisoformat(result), args[0]["source"]
                else:
                    first, label = result[0], args[1]
                deadlines.add((first_expired(first), label))
        except ValueError as error:
            issues.append(str(error))

    imagery = {}
    for label, record in satellite_records():
        verify(image_period, record, label)
        for link in record.get("sources") or [record.get("source")]:
            if isinstance(link, str):
                imagery[link] = record.get("acquired")
    photos = {}
    for label, photo in photo_records():
        verify(photo_date, photo, label)
        if not isinstance(photo.get("url"), str) or not photo["url"].startswith("https://"):
            issues.append(f"{label}: missing source URL")
        photos[label] = photo.get("url")
    citations = set(cited_urls())
    sources = json.loads((ROOT / "data/text-sources.json").read_text())
    referenced = {url for url, _ in citations}
    for link, item in sources.items():
        if link not in referenced:
            issues.append(f"Unused citation {link}")
        if not isinstance(item.get("evidence"), str) or not item["evidence"].strip():
            issues.append(f"Missing publication evidence {link}")
        verify(require_recent, item.get("published"), link)
    for url, path in sorted(citations):
        if path == "content/viewpoint-relations.js" and url in photos.values():
            continue  # A verified photo may also document the view direction.
        if url not in sources and url not in imagery:
            issues.append(f"{path}: missing source record for {url}")
    if issues:
        raise ValueError("Material review failed:\n" + "\n".join(issues))
    print(f"Verified {cutoff(today)} … {today}: {len(sources)} dated references, "
          f"{len(photos)} photo entries and {len(imagery)} satellite product URLs.")

    for day, label in sorted(deadlines):
        if day <= today + timedelta(days=30):
            print(f"Replace before {day}: {label}")


if __name__ == "__main__":
    check_materials(report=True)
