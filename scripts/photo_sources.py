"""Validate the source and licence pair, independently of network access."""
import re


def validate_attribution(photo):
    kind = photo.get("sourceType", "commons")
    page = photo["url"]
    name, deed = photo["license"], photo["licenseUrl"]
    if "original" in photo and (kind != "commons" or photo.get("crop")):
        raise ValueError("online originals require an uncropped Commons photograph")
    if kind == "peopo":
        if not (re.fullmatch(r"https://www\.peopo\.org/news/[0-9]+", page)
                and name == "CC BY 3.0 TW"
                and deed == "https://creativecommons.org/licenses/by/3.0/tw/"
                and photo.get("title", "").strip()
                and type(photo.get("reportDisclosesAI")) is bool
                and re.fullmatch(r"[0-9]{2,}:[0-5][0-9]", photo.get("frameAt", ""))):
            raise ValueError("expected a titled CC BY 3.0 TW PeoPo report, AI disclosure check and frame time")
        return
    if "frameAt" in photo or "reportDisclosesAI" in photo:
        raise ValueError("report metadata without a reviewed video")
    if kind == "unsplash":
        if not (re.fullmatch(r"https://unsplash\.com/photos/(?:[a-z0-9-]+-)?[\w-]{11}", page, re.ASCII)
                and name == "Unsplash License" and deed == "https://unsplash.com/license"):
            raise ValueError("expected a free Unsplash photo page and the Unsplash License")
        return
    if kind == "flickr":
        if not re.fullmatch(r"https://www\.flickr\.com/photos/[\w.@-]+/[0-9]+/", page, re.ASCII):
            raise ValueError("expected a Flickr photo page")
    elif kind == "publication":
        if not re.fullmatch(r"https://www\.mdpi\.com/[\d-]+/\d+/\d+/\d+#fig_body_display_[\w-]+", page):
            raise ValueError("expected a reviewed publication figure page")
        if name != "CC BY 4.0":
            raise ValueError("expected a CC BY 4.0 figure")
    elif kind == "commons":
        if not re.fullmatch(r"https://commons\.wikimedia\.org/wiki/File:[^?#]+", page):
            raise ValueError("expected a Commons file page")
        if name == "公有领域" and deed == "https://creativecommons.org/publicdomain/mark/1.0/":
            return
    else:
        raise ValueError("unrecognized photograph source")
    if name == "CC0 1.0" and deed == "https://creativecommons.org/publicdomain/zero/1.0/":
        return
    license_id = re.fullmatch(r"CC (BY(?:-SA)?) ([1-4]\.0|2\.5)", name)
    if license_id:
        code, version = license_id.groups()
        path = f"https://creativecommons.org/licenses/{code.lower()}/{version}"
        if deed in (path, path + "/"):
            return
    raise ValueError(f"unapproved or inconsistent photo license: {name} {deed}")
