"""Inspect the delivered satellite pixels, not only the declared grid spacing.

Run with NumPy and Pillow in the optional tile-building environment. The HTML
references unchanged local WebP assets and does not fetch third-party imagery.
"""
from base64 import b64decode
from collections import Counter
from html import escape
from io import BytesIO
from pathlib import Path
import argparse
import json
import math
import os

import numpy as np
from PIL import Image

from build import EXTRA_SPATIAL_LAYERS
from material_dates import require_recent
from build_landmark_elevations import waypoint_positions, group_only_positions, literal

LAYERS = (
    ("detail-satellite.js", "detail-elevation.js"),
    ("gongga-group-satellite.js", "gongga-group-elevation.js"),
    ("travel-group-satellite.js", "travel-group-elevation.js"),
    *((name, name) for name in ("jiuzhai-detail.js", "genie-south.js", *EXTRA_SPATIAL_LAYERS)),
)


def cores():
    seen = set()
    for source, terrain in LAYERS:
        grids = literal("data/terrain/" + terrain)
        for key, photo in literal("data/imagery/" + source).items():
            if key.startswith("core-"):
                if key in seen:
                    raise ValueError("Repeated satellite crop " + key)
                seen.add(key)
                yield key[5:], photo, grids[key], source


def inspect(photo, point):
    raw = b64decode(photo["image"].split(",", 1)[1], validate=True)
    with Image.open(BytesIO(raw)) as im:
        if im.size != (photo["w"], photo["h"]) or im.format != "WEBP":
            raise ValueError("Image header does not match metadata")
        rgb = np.asarray(im.convert("RGB"), dtype=np.float32)
    h, w = rgb.shape[:2]
    west, south, east, north = photo["bounds"]
    x = (point[0] - west) / (east - west)
    y = (north - point[1]) / (north - south)
    dx = (east - west) * 111320 * math.cos(math.radians(point[1])) / w
    dy = (north - south) * 111320 / h
    if not (0 <= x <= 1 and 0 <= y <= 1 and 9.8 < dx < 10.2 and 9.8 < dy < 10.2):
        raise ValueError((point, x, y, dx, dy))
    gray = rgb @ np.array([.2126, .7152, .0722], dtype=np.float32)
    # Centre the 1 km sample on the actual marker, including off-centre crops.
    site = gray[max(0, round(y*h)-50):round(y*h)+50, max(0, round(x*w)-50):round(x*w)+50]
    pct = lambda mask: round(float(mask.mean()) * 100, 2)
    gradients = np.hypot(*np.gradient(gray))
    return dict(size=[w, h], step=[round(dx, 2), round(dy, 2)], kb=round(len(raw)/1024, 1),
                x=round(x, 4), y=round(y, 4), year=photo.get("acquired", photo.get("mosaic")),
                bright=pct(gray >= 248), black=pct(gray <= 5),
                targetBright=pct(site >= 248), targetBlack=pct(site <= 5),
                gradient=round(float(np.percentile(gradients, 90)), 1))


def review(row):
    signals = []
    if row["targetBright"] >= 5 or row["bright"] >= 8:
        signals.append("亮部")
    if row["targetBlack"] >= 3 or row["black"] >= 5:
        signals.append("暗部")
    if row["gradient"] < 12:
        signals.append("细节对比")
    try:
        require_recent(row["year"], "satellite")
    except ValueError:
        signals.append("日期待核")
    return "、".join(signals)


def audit(output, previous=None):
    if previous and previous.resolve() == output.resolve():
        raise ValueError("The baseline and the current edition need separate folders.")
    output.mkdir(exist_ok=True, parents=True)
    points = waypoint_positions() | group_only_positions()
    old = {r["id"]: r for r in json.loads((previous/"inventory.json").read_text())} if previous else {}
    rows = []
    for key, photo, grid, source in cores():
        metrics = inspect(photo, points[key])
        item = dict(id=key, label=grid["label"], parent=grid["parent"], file=source,
                    origin=photo["source"], **metrics)
        item["check"] = review(item)
        rows.append(item)
        (output/(key+".webp")).write_bytes(b64decode(photo["image"].split(",", 1)[1]))
    rows.sort(key=lambda r: (r["id"]!="hailuo", not r["check"], r["gradient"]))
    (output/"inventory.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1)+"\n")
    ref = next(row for row in rows if row["id"] == "hailuo")
    cards = []
    for row in rows:
        key = row["id"]
        before = old.get(key)
        pair = before and (previous/(key+".webp")).read_bytes() != (output/(key+".webp")).read_bytes()
        status = "替换" if pair else "新增" if previous and not before else "沿用" if previous else "在用"
        left = os.path.relpath(previous, output) if pair else "."
        prior = before if pair else ref
        def panel(item, folder, label):
            url = f'{escape(folder)}/{item["id"]}.webp'
            return (f'<figure><a class="plate" href="{url}" target="_blank" rel="noopener">'
                    f'<img loading="lazy" width="{item["size"][0]}" height="{item["size"][1]}" '
                    f'src="{url}" alt="{escape(item["label"])}">'
                    f'<i style="left:{item["x"]*100:.2f}%;top:{item["y"]*100:.2f}%"></i></a>'
                    f'<figcaption>{label} · {escape(item["label"])} · {item["year"]} · 亮部 {item["bright"]}% · 暗部 {item["black"]}%</figcaption></figure>')
        cards.append(f'<article id="{key}" data-status="{status}"><h2>{escape(row["label"])}</h2>'
                     f'<small>{key} · {row["size"][0]} × {row["size"][1]} · {row["check"] or "常规复核"}</small>'
                     f'<div>{panel(prior, left, "原图" if pair else "参照")}{panel(row, ".", status)}</div>'
                     f'<a href="{escape(row["origin"])}">查看影像来源</a></article>')
    html = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>穿行横断 · 卫星图版校读</title><style>
body{background:#f8f4e9;color:#193b35;font:16px/1.55 system-ui;margin:4% auto;width:94%;max-width:1240px}
h1,h2{font-family:serif;margin:.3em 0}article{border-top:1px solid #bcbaa9;padding:1.3em 0}
div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1em}figure{margin:12px 0}
img{display:block;width:100%;height:auto;background:#152923}a,button{color:#963e1c}
.plate{display:block;position:relative}.pins i{position:absolute;transform:translate(-50%,-50%);width:18px;height:18px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #111,inset 0 0 0 1px #111}
nav{position:sticky;top:0;background:#f8f4e9;z-index:1;display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:12px 0}
select,input{font:inherit;padding:.35em;background:#fffef9;color:inherit;border:1px solid #99998a;max-width:45%}article{scroll-margin-top:94px}
small,figcaption{font-size:14px}@media(max-width:580px){div{display:block}}</style>
<h1>卫星图版校读</h1><p>逐点对照海螺沟。已更换的图幅显示同一地点的前后影像。亮部和暗部是接近纯白、纯黑的像素比例，雪面、水面和山影也会影响读数。各图幅覆盖范围不同，可打开原图对比同一尺度的纹理。</p>
<nav>
<input type="search" aria-label="查找图幅" placeholder="地标名或编号">
<select aria-label="图幅变动"><option value="">全部图幅</option></select>
<label><input type="checkbox">标出位置</label><output></output>
</nav>
"""
    controls = """<script>
const entries=[...document.querySelectorAll('article')],filter=document.querySelector('select'),query=document.querySelector('input');
for(const label of new Set(entries.map(row=>row.dataset.status))) filter.add(new Option(label,label));
function update(){
  let count=0;
  for(const row of entries){
    row.hidden=!!((filter.value&&row.dataset.status!==filter.value)||
      !(row.id+row.querySelector('h2').textContent).includes(query.value.toLowerCase().trim()));
    if(!row.hidden)count++;
  }
  document.querySelector('output').textContent=count+' 幅';
}
filter.onchange=query.oninput=update;
document.querySelector('input[type=checkbox]').onchange=e=>document.body.classList.toggle('pins',e.target.checked);
update();
</script>"""
    (output/"index.html").write_text(html+"\n".join(cards)+controls, encoding="utf-8")
    print(len(rows), "crops", Counter(r["check"] for r in rows))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--output", type=Path, default=Path("dist/imagery-audit"))
    cli.add_argument("--previous", type=Path)
    args = cli.parse_args()
    audit(args.output, args.previous)
