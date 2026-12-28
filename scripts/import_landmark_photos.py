"""Import reviewed Wikimedia Commons files as small checked-in display copies.

Usage: python3 scripts/import_landmark_photos.py reviewed.json
Input: {id: {"file": "Commons filename.ext", "caption": "...", "alt": "...",
             "takenOn": "YYYY-MM-DD", "dateEvidence": "Commons EXIF DateTimeOriginal",
             "credit": "optional exact author credit from file page",
             "crop": [x, y, width, height]}}  # optional, in oriented original pixels
For a supplementary landscape, set context to true. Only include original
{url, integrity} after checking the full Commons file and its permission.
Use a -view key for a verified observation photograph; the base key depicts the
landmark itself. Editorial verification is required before adding each file.
Use a verified capture date (year or month allowed if wholly within the window),
never an upload date or a publication date. Cite the evidence for the date.
For a reviewed photograph inside a CC BY 4.0 MDPI figure, supply
publication={page, image, title}, a manual credit and crop when needed.
Confirm the license covers the photo itself, not just the surrounding text.
This imports assets but does not discover, select, or publish them.
"""
import argparse
from base64 import b64encode
import hashlib
from concurrent.futures import ThreadPoolExecutor
import html
import json
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

from build import PHOTO_MANIFEST
from material_dates import require_recent

AGENT = "HengduanAtlas/1.0 (https://github.com/hiboy51/hengduan-atlas; licensed photo thumbnails)"
API = "https://commons.wikimedia.org/w/api.php"
DIR = PHOTO_MANIFEST.parent / "landmark-photos"


def get(url):
    with urlopen(Request(url, headers={"User-Agent": AGENT}), timeout=30) as response:
        return response.read()


def plain(text):
    return " ".join(html.unescape(re.sub("<[^>]+>", " ", text)).split())


def lookup(names):
    result = {}
    for i in range(0, len(names), 20):
        batch = names[i:i+20]
        params = dict(action="query", titles="|".join("File:" + name for name in batch), redirects=1,
                      prop="imageinfo", iiprop="url|extmetadata|metadata|mime|sha1", iiurlwidth=960,
                      iiextmetadatafilter="DateTimeOriginal|LicenseShortName|LicenseUrl|Artist|Attribution|ImageDescription|ObjectName|UsageTerms",
                      format="json", formatversion=2)
        query = json.loads(get(API + "?" + urlencode(params)))["query"]
        mapped = {x["from"]:x["to"] for key in ("normalized", "redirects") for x in query.get(key, [])}
        pages = {page["title"]:page for page in query["pages"]}
        for n in batch:
            key = "File:" + n
            for _ in range(4):
                if key not in mapped:
                    break
                key = mapped[key]
            page = pages.get(key)
            if page and page.get("imageinfo"):
                result[n] = page["imageinfo"][0] | {"title":key.removeprefix("File:")}
    return result


def publication_info(item):
    source = item["publication"]
    page = urlparse(source["page"])
    asset = urlparse(source["image"])
    if (page.scheme != "https" or page.netloc != "www.mdpi.com"
            or not re.fullmatch(r"/[0-9]{4}-[0-9]{4}/[0-9]+/[0-9]+/[0-9]+", page.path)
            or not page.fragment.startswith("fig_body_display_")
            or asset.scheme != "https" or asset.netloc != "mdpi-res.com"
            or not asset.path.endswith(".png") or not item.get("credit") or not source.get("title")):
        raise ValueError("unsupported source for a reviewed publication figure")
    return {"url": source["image"], "descriptionurl": source["page"],
            "title": source["title"], "mime": "image/png", "sourceType": "publication",
            "extmetadata": {"LicenseShortName": {"value": "CC BY 4.0"},
                            "LicenseUrl": {"value": "https://creativecommons.org/licenses/by/4.0/"}}}


def check_capture_date(id, item, info=None):
    taken = item.get("takenOn", "")
    require_recent(taken, id)
    if not isinstance(item.get("dateEvidence"), str) or not item["dateEvidence"].strip():
        raise ValueError(f"{id}: missing capture-date evidence")
    if info is None or info.get("sourceType") == "publication":
        return
    # MediaWiki's DateTime is the upload timestamp. Only compare capture fields.
    original = info["extmetadata"].get("DateTimeOriginal", {}).get("value", "")
    fields = [plain(original)] + [m["value"] for m in info.get("metadata", [])
                                  if m["name"] == "DateTimeOriginal"]
    for value in fields:
        match = re.match(r"^(\d{4})[:-](\d{2})[:-](\d{2})\b", str(value))
        if match and not "-".join(match.groups()).startswith(taken):
            raise ValueError(f"{id}: reviewed date {taken} conflicts with DateTimeOriginal {value}")


def process(id, item, info):
    check_capture_date(id, item, info)
    if info["mime"] not in {"image/jpeg","image/png","image/webp","image/tiff"}:
        raise ValueError(f"not a still photo: {info['mime']}")
    attrs = info["extmetadata"]
    meta = lambda name: plain(attrs.get(name, {}).get("value", ""))
    license_name, deed = meta("LicenseShortName"), meta("LicenseUrl")
    if license_name in {"Public domain","PD"}:
        license_name, deed = "公有领域", "https://creativecommons.org/publicdomain/mark/1.0/"
    elif license_name == "CC0":
        license_name, deed = "CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"
    elif not (re.fullmatch(r"CC BY(?:-SA)? [1-4]\.\d(?: [^\n]+)?", license_name)
              and urlparse(deed).hostname == "creativecommons.org"):
        raise ValueError(f"license not approved for redistribution: {license_name} {deed}")
    author = item.get("credit") or meta("Attribution") or meta("Artist")
    if deed.startswith("http://creativecommons.org/"):
        deed = deed.replace("http://", "https://", 1)
    if not author or len(author)>170 or "@" in author or re.search(r"\b(?:phone|tel|e-mail)\s*:", author, re.I):
        raise ValueError("author needs manual verification")
    crop = item.get("crop")
    if crop is not None and (not isinstance(crop, list) or len(crop) != 4
                             or any(type(n) is not int or n < 0 for n in crop)):
        raise ValueError("crop must be [x, y, width, height] in oriented original pixels")
    original = item.get("original")
    if "original" in item and (not isinstance(original, dict) or crop or info.get("sourceType")
                               or not info["url"].startswith("https://upload.wikimedia.org/wikipedia/commons/")
                               or original.get("url") != info["url"]):
        raise ValueError("online original must match the reviewed uncropped Commons file")
    if item.get("context") and (id.endswith("-view") or item.get("alsoObservation")):
        raise ValueError("supplementary landscape cannot replace a viewpoint photograph")
    with tempfile.TemporaryDirectory() as directory:
        source, image = Path(directory)/"source", Path(directory)/"photo.webp"
        media_url = info["url"] if crop or original else (info.get("thumburl") or info["url"])
        allowed_hosts = ({"mdpi-res.com"} if info.get("sourceType") == "publication"
                         else {"upload.wikimedia.org", "thumb.wikimedia.org"})
        if urlparse(media_url).hostname not in allowed_hosts:
            raise ValueError("unrecognized photo asset host")
        payload = get(media_url)
        if original:
            digest = "sha256-" + b64encode(hashlib.sha256(payload).digest()).decode()
            if digest != original.get("integrity"):
                raise ValueError("online original differs from the reviewed version")
        source.write_bytes(payload)
        command = ["magick", str(source)+"[0]", "-auto-orient"]
        if crop:
            x, y, w, h = crop
            original_w, original_h = map(int, subprocess.check_output(
                command + ["-format", "%w %h", "info:"], text=True).split())
            if min(w, h) < 100 or x+w > original_w or y+h > original_h:
                raise ValueError("crop extends past the original photograph or is too small")
            command += ["-crop", f"{w}x{h}+{x}+{y}", "+repage"]
        subprocess.run(command + ["-resize", "900x760>", "-strip", "-quality", "79", str(image)],
                       check=True, capture_output=True)
        width,height = map(int,subprocess.check_output(["magick","identify","-format","%w %h",str(image)],text=True).split())
        if min(width,height)<100:
            raise ValueError("preview too small")
        (DIR/(id+".webp")).write_bytes(image.read_bytes())
    extra = {key: True for key in ("alsoObservation", "context") if item.get(key)}
    if original:
        extra["original"] = original
    return extra | {
            "url":info["descriptionurl"],"title":info["title"],"author":author,
            "license":license_name,"licenseUrl":deed,"caption":item["caption"],"alt":item["alt"],
            "takenOn":item["takenOn"],"dateEvidence":item["dateEvidence"].strip(),
            "width":width,"height":height} | ({"crop":crop} if crop else {}) | (
            {"sourceType": "publication"} if info.get("sourceType") == "publication" else {})


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("review",type=Path)
    args=parser.parse_args()
    approved=json.loads(args.review.read_text(encoding="utf-8"))
    photos=json.loads(PHOTO_MANIFEST.read_text(encoding="utf-8"))
    assert all(re.fullmatch(r"[a-z0-9-]+",id) for id in approved), "invalid landmark ID"
    for id, item in approved.items():
        check_capture_date(id, item)
    commons_names = list(dict.fromkeys(data["file"] for data in approved.values() if "publication" not in data))
    files = lookup(commons_names) if commons_names else {}
    DIR.mkdir(exist_ok=True)
    def apply(entry):
        id,item=entry
        try:
            info = publication_info(item) if "publication" in item else files[item["file"]]
            return id,process(id,item,info),None
        except (KeyError,ValueError,OSError,subprocess.CalledProcessError) as error:
            return id,None,str(error)
    okay=0
    with ThreadPoolExecutor(max_workers=3) as e:
        for id,record,error in e.map(apply,approved.items()):
            if record:
                photos[id]=record
                print(f"OK {id}: {record['license']} / {record['author']}",flush=True)
                okay+=1
            else:
                print(f"SKIP {id}: {error}",flush=True)
    PHOTO_MANIFEST.write_text(json.dumps(photos,ensure_ascii=False,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    print(f"{okay}/{len(approved)} imported; {len(photos)} in manifest")


if __name__=="__main__":
    main()
