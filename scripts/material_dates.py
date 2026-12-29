"""Validate the atlas's rolling five-calendar-year publication and capture window."""
import argparse
import ast
from calendar import monthrange
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
import json
from pathlib import Path
import re

if __package__:
    from .seasonal import check_pair
else:
    from seasonal import check_pair

ROOT = Path(__file__).resolve().parents[1]
IMAGERY = ROOT / "data/imagery"
WINDOWS = (45, 90, 180)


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


@lru_cache(maxsize=1)
def viewpoint_ids():
    return frozenset(read_literal(ROOT / "content/viewpoint-relations.js"))


def landmark_photo_role(key):
    """An actual viewpoint ID takes precedence over the observation suffix."""
    key = key.removesuffix("--second")
    if key.endswith("-view") and key not in viewpoint_ids():
        return key.removesuffix("-view"), "observation"
    return key, "place"


def photo_date(photo, label, today):
    if not isinstance(photo.get("dateEvidence"), str) or not photo["dateEvidence"].strip():
        raise ValueError(f"{label}: missing capture date evidence")
    taken = photo.get("takenOn")
    if label.startswith(("external/", "illustration/")) and isinstance(taken, str) and "/" in taken:
        # A linked original may date a whole trip or event, including a numbered figure.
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
    for key, plate in read_literal(ROOT / "content/satellite-plates.js").items():
        if "file" in plate:
            yield "seasonal/" + key, plate["scene"]
    rims = json.loads((IMAGERY / "satellite-rims.json").read_text())["tiles"]
    if rims.keys() != read_literal(IMAGERY / "satellite-rims.js").keys():
        raise ValueError("Satellite surround image and provenance lists differ")
    for key, record in rims.items():
        yield "rim/" + key, record


def photo_scope(label, photo):
    if label.startswith("external/"):
        # Gallery order in the atlas can change whenever a second photo is added.
        return label.rsplit("/", 1)[0] + "/" + photo["role"]
    return label


def photo_locator(photo):
    """Keep the original post's section as well as its picture number."""
    title = photo.get("title", "")
    # Two sections of a travelogue can both contain a "第 2 图".
    locator = re.search(r"（(.*图.*)）$|((?:第\s*[\d、\s]+|首|末)图)$", title)
    return "@" + (locator[1] or locator[2]) if locator else ""


def static_object(text):
    """Read only literal JS data, without running the atlas or requiring Node."""
    # Leave strings (including colons in a caption) intact. Turn bare object
    # keys and references such as columnSources.roadValleys into string keys.
    tokens = r"""("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|columnSources\.(\w+)|(\w+)(?=\s*:)|\b(null|true|false)\b"""

    def replace(match):
        if match[4]:
            return {"null": "None", "true": "True", "false": "False"}[match[4]]
        return match[1] or repr(match[2] or match[3])

    try:
        return ast.literal_eval(re.sub(tokens, replace, text))
    except (ValueError, SyntaxError) as error:
        raise ValueError("Expected a static image or chapter declaration") from error


def chapter_articles():
    body = (ROOT / "content/articles.js").read_text(encoding="utf-8")
    return static_object(body.split("=", 1)[1].split(";\n", 1)[0].removesuffix(";"))


def column_library():
    body = (ROOT / "content/column-library.js").read_text(encoding="utf-8")
    match = re.search(r"\bconst\s+columnLibrary\s*=\s*", body)
    if not match:
        raise ValueError("Missing column library")
    return static_object(body[match.end():].strip().removesuffix(";"))


def column_articles():
    for topic in column_library().values():
        yield from topic["articles"]


def media_uses(photos, tiles, *, include_explore=False):
    """Yield each display position and the photo or satellite record it uses."""
    external = defaultdict(list)
    galleries = defaultdict(set)
    illustrations = set()
    for label, photo in photos.items():
        if label.startswith(("external/", "illustration/")):
            scope = photo_scope(label, photo)
            locator = photo_locator(photo)
            previous = galleries[scope, photo["url"]]
            if previous and (not locator or "" in previous or locator in previous):
                raise ValueError(f"Identify each original picture for {scope}: {photo['url']}")
            previous.add(locator)
            if locator:
                yield scope + locator, label
            if label.startswith("external/"):
                external[scope].append(label)
            else:
                illustrations.add(scope)

    plates = read_literal(ROOT / "content/satellite-plates.js")

    def picture(slot, key, kinds=("story", "landmark", "satellite")):
        # Match imageFigure in src/atlas.js. A field plate has an explicit type.
        for kind in kinds:
            label = f"{kind}/{key}"
            if label in photos:
                return f"{slot}/{label}", label
            if kind == "satellite" and key in plates:
                tile = plates[key].get("tile", key)
                if tile in tiles:
                    return f"{slot}/{label}/{tile}", tiles[tile]
        raise ValueError(f"Missing image for {slot}: {key}")

    for article in column_articles():
        slug = article["id"]
        if article.get("image"):
            yield picture("cover/" + slug, article["image"])
        sections = {str(index + 1) for index in range(len(article["sections"]))}
        illustrations.difference_update(f"illustration/{slug}/{number}" for number in sections)
        for name in ("fieldPhotos", "fieldReferences"):
            if not article.get(name, {}).keys() <= sections:
                raise ValueError(f"Missing section for {name} in {slug}")
        for section, plate in article.get("fieldPhotos", {}).items():
            slot = f"article/{slug}/{section}"
            if "earlier" in plate:
                early, late = plate["earlier"], plate.get("key")
                if "satellite" in plate or not late or early == late:
                    raise ValueError(f"Expected two different field photographs for {slot}")
                yield picture(slot, early, ("landmark",))
            if "compare" in plate:
                check_pair(plates, plate.get("satellite"), plate["compare"])
            if "satellite" in plate:
                yield picture(slot, plate["satellite"], ("satellite",))
                if "compare" in plate:
                    yield picture(slot, plate["compare"], ("satellite",))
            else:
                yield picture(slot, plate.get("key"), ("landmark",))
        for section, (place, role) in article.get("fieldReferences", {}).items():
            slot = f"article/{slug}/{section}"
            source = f"external/{place}/{role}"
            if not external[source]:
                raise ValueError(f"Missing {source} photo for {slot}")
            for label in external[source]:
                yield f"{slot}/{source}" + photo_locator(photos[label]), label
    if illustrations:
        raise ValueError(f"Missing sections for illustrations: {sorted(illustrations)}")

    atlas = (ROOT / "src/atlas.js").read_text(encoding="utf-8")
    covers = re.search(r"\bconst\s+chapterCovers\s*=\s*(\{[^{}]*\})", atlas)
    if not covers:
        raise ValueError("Missing chapter covers")
    covers = static_object(covers[1])
    for chapter, key in covers.items():
        if key:
            yield picture(f"chapter/{chapter}/cover", key)
    # Overview renders its own plate and returns before the regular article loop.
    overview_body = atlas.partition("function updateOverviewPlate(")[2].partition("\nfunction ")[0]
    overview = re.search(r"""\bconst id\s*=\s*['"]([a-z0-9-]+)['"]""", overview_body)
    if not overview:
        raise ValueError("Missing overview plate")
    yield picture("chapter/overview/plate", overview[1], ("landmark", "satellite"))
    for reach in read_literal(ROOT / "content/river-reaches.js"):
        yield picture(f"chapter/overview/reach/{reach['from']}", reach['to'], ("landmark", "satellite"))
    # Match updateRiverReading: the destination may use a different river photo.
    chapter_js = (ROOT / "src/map/chapter.js").read_text()
    visits = re.search(r"\bconst\s+riverVisits\s*=\s*(\[.*?\])\s*;", chapter_js, re.S)
    if not visits:
        raise ValueError("Missing river chapter visits")
    for visit in static_object(visits[1]):
        if len(visit) not in (4, 5):
            raise ValueError(f"Unexpected river chapter visit: {visit}")
        destination = visit[0]
        yield picture(f"chapter/rivers/visit/{destination}", visit[4] if len(visit) == 5 else destination)
    for chapter, article in chapter_articles().items():
        key = article.get("image")
        if chapter != "overview" and key and key != covers.get(chapter):
            yield picture(f"chapter/{chapter}/{article['imageAfter'] + 1}", key)
    if include_explore:
        # The category thumbnails reuse existing records without their own
        # entries in the replacement register.
        explore = (ROOT / "src/explore.js").read_text(encoding="utf-8")
        covers = re.search(r"\bconst\s+exploreCovers\s*=\s*(\{[^{}]*\})", explore)
        if not covers:
            raise ValueError("Missing explore covers")
        for category, key in static_object(covers[1]).items():
            if key:
                yield picture(f"explore/{category}/cover", key, ("landmark", "satellite"))


# These are links to geometry and attribution, never editorial sources.
MAP_OBJECT = re.compile(r"https://www\.openstreetmap\.org/(?:(?:node|way|relation)/\d+|copyright|\?mlat=[\d.]+&mlon=[\d.]+#map=[\d./]+)")
URL = re.compile(r"""https?://[^\s"'<>\x60]+""")


def nested_urls(data, key=""):
    """Keep the object path for each occurrence, including repeated links."""
    if isinstance(data, (dict, list)):
        for field, child in (data.items() if isinstance(data, dict) else enumerate(data)):
            yield from nested_urls(child, f"{key}/{field}")
    elif isinstance(data, str) and data.startswith(("https://", "http://")):
        yield data, key.lstrip("/")


SELECTION_TABLES = ("routes", "seasons", "snow", "guide")


def citation_locations(*, detailed=False):
    # The trail labels appear in the atlas. Their selection evidence stays in the audit.
    for name in SELECTION_TABLES:
        path = ROOT / f"docs/audit-west/{name}.json"
        for item in json.loads(path.read_text(encoding="utf-8")):
            if not item.get("basis", "").strip() or not item.get("source"):
                raise ValueError(f"{path}: missing evidence for {item['id']}")
            yield item["source"], dict(file=str(path.relative_to(ROOT)), id=item["id"],
                                       categories=item.get("categories", []))
    files = [p for directory in ("content", "src", "design/v012")
             for p in (ROOT / directory).rglob("*") if p.suffix in {".js", ".html", ".css"}]
    for path in sorted(files):
        if path.name in {"external-landmark-photos.js", "column-photo-links.js"}:
            continue  # Checked individually, including role-specific references.
        body = path.read_text(encoding="utf-8")
        if path == ROOT / "src/index.html":
            # The attribution dialog lists legal notices and map datasets.
            body = re.sub(r'<dialog [^>]*id="ha-attribution".*?</dialog>', "", body, flags=re.S)
        captures = {entry["scene"]["source"] for entry in read_literal(path).values()
                    if "file" in entry} if path.name == "satellite-plates.js" else set()
        paths = defaultdict(list)
        if path.name in {"extra-landmarks.js", "travel-groups.js", "gongga-group.js",
                         "other-peak-groups.js", "published-landmark-elevations.js",
                         "peak-elevations.js", "viewpoint-relations.js", "mountain-ranges.js"}:
            for url, key in nested_urls(read_literal(path)):
                paths[url].append(key)
        aliases = defaultdict(list)
        if path.name == "column-library.js":
            for article in column_articles():
                for key in article.get("sources", []):
                    aliases[key].append("article/" + article["id"])
                if detailed and (chart := article.get("fieldChart")):
                    aliases[chart["source"]].append(f"article/{article['id']}/{chart['section']}/chart")
        elif path.name == "sources.js":
            for chapter, article in chapter_articles().items():
                for key in article.get("references", []):
                    aliases[key].append("chapter/" + chapter)
        for match in URL.finditer(body):
            url = match[0]
            if url in captures or url == "http://www.w3.org/2000/svg":
                continue
            if path.name in {"travel-groups.js", "extra-landmarks.js", "other-peak-groups.js",
                             "gongga-group.js"} and MAP_OBJECT.fullmatch(url):
                continue
            if path.name == "atlas.js" and url == "https://dataspace.copernicus.eu/terms-and-conditions":
                continue
            if (path.name == "column-library.js" and url in {
                    "https://creativecommons.org/licenses/by/3.0/", "https://creativecommons.org/licenses/by/4.0/"}
                    and re.search(r'\blicenseUrl:\s*["\x27]$', body[max(0, match.start()-40):match.start()])):
                continue  # Chart licence only. The data source is still checked.
            if path.name in {"elevations.js", "saddle.js"} and url in {
                "https://registry.opendata.aws/terrain-tiles/",
                "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM",
            }:
                continue
            use = dict(file=str(path.relative_to(ROOT)), line=body.count("\n", 0, match.start()) + 1)
            if paths[url]:
                use["key"] = paths[url].pop(0)
            if aliases:
                line = body[body.rfind("\n", 0, match.start()) + 1:match.start()]
                alias = re.match(r"\s*(\w+)\s*:", line)
                if alias:
                    use.update(key=alias[1], references=aliases[alias[1]])
            yield url, use


def cited_urls():
    for url, use in citation_locations():
        yield url, use["file"]


def first_expired(first):
    # On Feb 29 the inclusive calendar boundary clamps to Feb 28.
    year = first.year + 5
    last = date(year, first.month, min(first.day, monthrange(year, first.month)[1]))
    while cutoff(last + timedelta(days=1)) <= first:
        last += timedelta(days=1)
    return last + timedelta(days=1)


PHOTO_FILES = {
    "landmark": "data/imagery/landmark-photos.json",
    "story": "data/imagery/photographs.js",
    "external": "content/external-landmark-photos.js",
    "illustration": "content/column-photo-links.js",
}


def expiring_materials(today, days, sources, photos, scenes, citations, *, detailed=False):
    """Report one deadline per publication, original photo or satellite product."""
    locations = defaultdict(list)
    for url, use in citations:
        locations[url].append(use)
    tiles = {key.split("/")[1]: key for key in scenes if not key.startswith("rim/")}
    uses = defaultdict(list)
    for scope, label in media_uses(photos, tiles, include_explore=detailed):
        if scope.startswith(("external/", "illustration/")):
            continue  # Recorded with the photo's own file and locator below.
        if scope.startswith("explore/"):
            uses[label].append(dict(file="src/explore.js", scope=scope))
            continue
        path = "content/column-library.js"
        if scope.startswith("chapter/rivers/visit/"):
            path = "src/map/chapter.js"
        elif scope.startswith("chapter/"):
            path = "content/articles.js" if scope.split("/")[2].isdigit() else "src/atlas.js"
        uses[label].append(dict(file=path, scope="use/" + scope))

    deadlines = []

    def add(kind, url, value, positions, **metadata):
        first = period(value.split("/")[0])[0]
        day = first_expired(first)
        if (day - today).days <= days:
            deadlines.append(dict(kind=kind, url=url, date=value, firstExpired=day.isoformat(),
                                  uses=positions, **metadata))

    for url, item in sources.items():
        add("text", url, item["published"], locations[url])
    for label, photo in photos.items():
        scope = photo_scope(label, photo)
        if label.startswith(("external/", "illustration/")) and photo_locator(photo):
            scope = "use/" + scope + photo_locator(photo)
        position = dict(file=PHOTO_FILES[label.split("/")[0]], key=label, scope=scope)
        positions = [position] + uses[label]
        if detailed and label.startswith("landmark/") and photo.get("alsoObservation"):
            positions.append(dict(file=position["file"], key=label, scope=label + "-view"))
        positions.extend(use for use in locations[photo["url"]] if use["file"] == "content/viewpoint-relations.js")
        add("photo", photo["url"], photo["takenOn"], positions, label=label, title=photo.get("title", ""))
    # An adjacent input may never be the first product on any tile.
    products = defaultdict(list)
    for label, (acquired, urls) in scenes.items():
        name, tile = label.split("/")
        path = ("content/satellite-plates.js" if name == "seasonal" else
                "data/imagery/" + ("satellite-rims.json" if name == "rim" else name))
        for url in urls:
            products[(url, acquired)].append(dict(file=path, key=tile, scope="satellite/" + label))
            products[(url, acquired)].extend(uses[label])
    for (url, acquired), positions in products.items():
        add("satellite", url, acquired, positions + locations[url])
    return sorted(deadlines, key=lambda item: (item["firstExpired"], item.get("label", item["url"])))


def expiry_windows(today, deadlines):
    """Partition by first unusable day. The date on record may be imprecise."""
    windows = []
    start = 1
    for end in WINDOWS:
        rows = []
        for item in deadlines:
            expired = date.fromisoformat(item["firstExpired"])
            remaining = (expired - today).days
            if start <= remaining <= end:
                parts = item["date"].split("/")
                field = {"text": "published", "photo": "takenOn", "satellite": "acquired"}[item["kind"]]
                rows.append(dict(item, dateField=field, dateFrom=period(parts[0])[0].isoformat(),
                                 dateTo=period(parts[-1])[1].isoformat(), daysUntilExpiry=remaining,
                                 lastUsable=(expired - timedelta(days=1)).isoformat()))
        windows.append(dict(fromDays=start, toDays=end, deadlines=rows))
        start = end + 1
    return windows


def print_windows(windows):
    for window in windows:
        print(f"{window['fromDays']}–{window['toDays']} days until expiry ({len(window['deadlines'])})")
        for row in window["deadlines"]:
            print(f"  Last usable {row['lastUsable']} · expired from {row['firstExpired']} · "
                  f"{row['dateField']} {row['date']} · {row['url']}")
            for use in row["uses"]:
                location = use["file"] + (f":{use['line']}" if "line" in use else "")
                targets = [use.get("scope") or use.get("key") or use.get("id")]
                targets.extend(use.get("categories", []))
                targets.extend(use.get("references", []))
                print("    " + " · ".join(filter(None, [location] + targets)))


def check_materials(today=None, report=False, days=30, as_json=False, *, windows=False):
    today = today or today_in_china()
    if windows:
        days = WINDOWS[-1]
    issues = []

    def verify(fn, *args):
        try:
            fn(*args, today)
        except ValueError as error:
            issues.append(str(error))

    imagery, scenes = set(), {}
    for label, record in satellite_records():
        verify(image_period, record, label)
        links = record.get("sources") or [record.get("source")]
        imagery.update(link for link in links if isinstance(link, str))
        scenes[label] = (record.get("acquired"), links)
    photos = dict(photo_records())
    photo_urls = set()
    for label, photo in photos.items():
        verify(photo_date, photo, label)
        if not isinstance(photo.get("url"), str) or not photo["url"].startswith("https://"):
            issues.append(f"{label}: missing source URL")
        else:
            photo_urls.add(photo["url"])
    locations = list(citation_locations(detailed=windows))
    citations = {(url, use["file"]) for url, use in locations}
    sources = json.loads((ROOT / "data/text-sources.json").read_text())
    referenced = {url for url, _ in citations}
    for link, item in sources.items():
        if link not in referenced:
            issues.append(f"Unused citation {link}")
        if not isinstance(item.get("evidence"), str) or not item["evidence"].strip():
            issues.append(f"Missing publication evidence {link}")
        verify(require_recent, item.get("published"), link)
    for url, path in sorted(citations):
        if path == "content/viewpoint-relations.js" and url in photo_urls:
            continue  # A verified photo may also document the view direction.
        if url not in sources and url not in imagery:
            issues.append(f"{path}: missing source record for {url}")
    if issues:
        raise ValueError("Material review failed:\n" + "\n".join(issues))
    deadlines = []
    if report or as_json or windows:
        deadlines = expiring_materials(today, days, sources, photos, scenes, locations, detailed=windows)
    groups = expiry_windows(today, deadlines) if windows else []
    if as_json:
        counts = dict(text=len(sources), photo=len(photos), satellite=len(imagery))
        details = dict(windows=groups) if windows else dict(deadlines=deadlines)
        print(json.dumps(dict(today=today.isoformat(), cutoff=cutoff(today).isoformat(), days=days,
                              counts=counts, **details), ensure_ascii=False, indent=2))
        return
    print(f"Verified {cutoff(today)} … {today}: {len(sources)} dated references, "
          f"{len(photos)} photo entries and {len(imagery)} satellite product URLs.")
    if windows:
        print_windows(groups)
        return
    for item in deadlines:
        label = item.get("label", item["url"])
        if item["kind"] == "satellite":
            label += " · " + ", ".join(use["scope"] for use in item["uses"] if "scope" in use)
        print(f"Replace before {item['firstExpired']}: {label}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    horizon = parser.add_mutually_exclusive_group()
    horizon.add_argument("--days", type=int, default=30, help="days of advance warning (default: 30)")
    horizon.add_argument("--windows", action="store_true", help="group by first expired day: 1–45, 46–90, 91–180")
    parser.add_argument("--json", action="store_true", help="list dates and affected records in JSON")
    args = parser.parse_args()
    if args.days < 0:
        parser.error("--days must be non-negative")
    check_materials(report=True, days=args.days, as_json=args.json, windows=args.windows)
