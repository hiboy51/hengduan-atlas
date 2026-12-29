"""Import individually reviewed photos as small checked-in display copies.

Usage: python3 scripts/import_landmark_photos.py reviewed.json
Input: {id: {"file": "Commons filename.ext", "caption": "...", "alt": "...",
             "takenOn": "YYYY-MM-DD", "dateEvidence": "Commons EXIF DateTimeOriginal",
             "credit": "optional exact author credit from file page",
             "crop": [x, y, width, height]}}  # optional, in oriented original pixels
For a second picture at the same place, use <id>--second and provide pair,
the two short subject labels in reading order. For a supplementary landscape, set context to true. Only include original
{url, integrity} after checking the full Commons file and its permission.
Use a -view key for a verified observation photograph; the base key depicts the
landmark itself. Editorial verification is required before adding each file.
Use a verified capture date (year or month allowed if wholly within the window),
never an upload date or a publication date. Cite the evidence for the date.
For a reviewed photograph inside a CC BY 4.0 MDPI figure, supply
publication={page, image, title}, a manual credit and crop when needed.
Confirm the license covers the photo itself, not just the surrounding text.
For manually acquired gallery photos use --local-dir and a gallery record
with sourceType, url, title, license, licenseUrl, licenseEvidence and sha256.
Place each reviewed JPEG in that directory under its landmark key. The public
source link is a citation, never a download URL or an online viewer input.
For a PeoPo frame, include the source report's full title, frameAt
(minutes:seconds) and reportDisclosesAI (boolean, applies to the report)
in gallery. Its sha256 refers to the reviewed still JPEG.
For a Commons crop, sourceSha256 pins the exact full file used to measure
the crop. --local-dir may contain its JPEG named <sourceSha256>.jpg. A local
copy must still match the file version returned by Commons.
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
from material_dates import landmark_photo_role, require_recent
from photo_sources import validate_attribution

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
                      iiextmetadatafilter="DateTimeOriginal|LicenseShortName|LicenseUrl|Artist|Attribution|ImageDescription|ObjectName|UsageTerms|Restrictions",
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


def gallery_info(id, item, directory):
    source = item["gallery"]
    if (not directory or source.get("sourceType") not in ("unsplash", "flickr", "peopo")
            or not item.get("credit", "").strip() or not source.get("title", "").strip()
            or not source.get("licenseEvidence", "").strip()
            or not re.fullmatch(r"[a-f0-9]{64}", source.get("sha256", ""))):
        raise ValueError("missing reviewed gallery source, credit, or license evidence")
    validate_attribution(source)
    return {**{k: source[k] for k in ("frameAt", "reportDisclosesAI") if k in source},
            "descriptionurl": source["url"], "title": source["title"],
            "sourceType": source["sourceType"], "mime": "image/jpeg",
            "local": directory / (id + ".jpg"), "sha256": source["sha256"],
            "extmetadata": {"LicenseShortName": {"value": source["license"]},
                            "LicenseUrl": {"value": source["licenseUrl"]}}}


def original_url(info):
    # The Commons API can append analytics parameters to the same image.
    # The reviewed, stable URL has no query string.
    return info["url"].split("?", 1)[0]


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


def process(id, item, info, directory=None):
    check_capture_date(id, item, info)
    if info["mime"] not in {"image/jpeg","image/png","image/webp","image/tiff"}:
        raise ValueError(f"not a still photo: {info['mime']}")
    attrs = info["extmetadata"]
    meta = lambda name: plain(attrs.get(name, {}).get("value", ""))
    if meta("Restrictions"):
        raise ValueError("additional rights restrictions require separate review")
    license_name, deed = meta("LicenseShortName"), meta("LicenseUrl")
    if license_name in {"Public domain","PD"}:
        license_name, deed = "公有领域", "https://creativecommons.org/publicdomain/mark/1.0/"
    elif license_name in {"CC0", "CC0 1.0"}:
        license_name, deed = "CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"
    elif not (info.get("sourceType") == "unsplash" or
              re.fullmatch(r"CC BY(?:-SA)? [1-4]\.\d(?: [^\n]+)?", license_name)):
        raise ValueError(f"license not approved for redistribution: {license_name} {deed}")
    author = item.get("credit") or meta("Attribution") or meta("Artist")
    if deed.startswith("http://creativecommons.org/"):
        deed = deed.replace("http://", "https://", 1)
    attribution = {"url": info["descriptionurl"], "license": license_name, "licenseUrl": deed}
    if info.get("sourceType"):
        attribution["sourceType"] = info["sourceType"]
    if "frameAt" in info:
        attribution.update(frameAt=info["frameAt"], title=info["title"],
                           reportDisclosesAI=info["reportDisclosesAI"])
    validate_attribution(attribution)
    if not author or len(author)>170 or "@" in author or re.search(r"\b(?:phone|tel|e-mail)\s*:", author, re.I):
        raise ValueError("author needs manual verification")
    crop = item.get("crop")
    if crop is not None and (not isinstance(crop, list) or len(crop) != 4
                             or any(type(n) is not int or n < 0 for n in crop)):
        raise ValueError("crop must be [x, y, width, height] in oriented original pixels")
    original = item.get("original")
    if "original" in item and (not isinstance(original, dict) or crop or info.get("sourceType")
                               or not info["url"].startswith("https://upload.wikimedia.org/wikipedia/commons/")
                               or original.get("url") != original_url(info)):
        raise ValueError("online original must match the reviewed uncropped Commons file")
    if item.get("context") and (landmark_photo_role(id)[1] == "observation" or item.get("alsoObservation")):
        raise ValueError("supplementary landscape cannot replace a viewpoint photograph")
    pinned = item.get("sourceSha256")
    if "sourceSha256" in item and (not crop or info.get("sourceType") or not isinstance(pinned, str)
                                   or not re.fullmatch(r"[a-f0-9]{64}", pinned)):
        raise ValueError("sourceSha256 expects a reviewed Commons crop")
    with tempfile.TemporaryDirectory() as stage:
        source, image = Path(stage)/"source", Path(stage)/"photo.webp"
        if "local" in info:
            payload = info["local"].read_bytes()
            if not payload.startswith(b"\xff\xd8\xff") or hashlib.sha256(payload).hexdigest() != info["sha256"]:
                raise ValueError("local JPEG differs from the reviewed version")
        else:
            media_url = original_url(info) if original or (crop and not info.get("sourceType")) else (
                info["url"] if crop else info.get("thumburl") or info["url"])
            allowed_hosts = ({"mdpi-res.com"} if info.get("sourceType") == "publication"
                             else {"upload.wikimedia.org", "thumb.wikimedia.org"})
            if urlparse(media_url).hostname not in allowed_hosts:
                raise ValueError("unrecognized photo asset host")
            local = directory / (pinned + ".jpg") if directory and pinned and info["mime"] == "image/jpeg" else None
            payload = local.read_bytes() if local and local.is_file() else get(media_url)
            if pinned and (hashlib.sha256(payload).hexdigest() != pinned or
                           hashlib.sha1(payload).hexdigest() != info.get("sha1")):
                raise ValueError("crop source differs from the reviewed or current Commons file")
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
    if "pair" in item:
        extra["pair"] = item["pair"]
    if original:
        extra["original"] = original
    return extra | attribution | {
            "title":info["title"],"author":author,"caption":item["caption"],"alt":item["alt"],
            "takenOn":item["takenOn"],"dateEvidence":item["dateEvidence"].strip(),
            "width":width,"height":height} | ({"crop":crop} if crop else {})


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("review",type=Path)
    parser.add_argument("--local-dir", type=Path, help="Directory containing reviewed <key>.jpg files")
    args=parser.parse_args()
    approved=json.loads(args.review.read_text(encoding="utf-8"))
    photos=json.loads(PHOTO_MANIFEST.read_text(encoding="utf-8"))
    assert all(re.fullmatch(r"[a-z0-9-]+",id) for id in approved), "invalid landmark ID"
    for id, item in approved.items():
        if sum(key in item for key in ("file", "publication", "gallery")) != 1:
            raise ValueError(f"{id}: choose one reviewed source")
        check_capture_date(id, item)
    commons_names = list(dict.fromkeys(data["file"] for data in approved.values() if "file" in data))
    files = lookup(commons_names) if commons_names else {}
    DIR.mkdir(exist_ok=True)
    def apply(entry):
        id,item=entry
        try:
            if "gallery" in item:
                info = gallery_info(id, item, args.local_dir)
            elif "publication" in item:
                info = publication_info(item)
            else:
                info = files[item["file"]]
            return id,process(id,item,info,args.local_dir),None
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
    if okay != len(approved):
        raise SystemExit(1)


if __name__=="__main__":
    main()
