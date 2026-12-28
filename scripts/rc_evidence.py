"""Reconstruct the local RC manifest from the annotated tag and a clean CI build."""
import gzip
import hashlib
import json
import re

PACK = re.compile(rb'"gzip":\["(tiles/overview-([a-f0-9]{12})\.bin)",([0-9]+)\]')


def manifest_bytes(record):
    return (json.dumps(record, indent=2) + '\n').encode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def file_hashes(web):
    files = {'web/' + f.relative_to(web).as_posix(): sha(f.read_bytes())
             for f in sorted(web.rglob('*')) if f.is_file()}
    if 'web/index.html' not in files or any(
            name != 'web/index.html' and not name.startswith('web/tiles/') for name in files):
        raise SystemExit('候选网页应仅包含 index.html 和 tiles 下的文件')
    html = (web / 'index.html').read_bytes()
    matches = list(PACK.finditer(html))
    if len(matches) != 1:
        raise SystemExit('网页缺少唯一的压缩总览引用')
    pack = matches[0]
    name = pack[1].decode()
    packed = (web / name).read_bytes()
    raw = gzip.decompress(packed)
    raw_name = f'tiles/overview-raw-{sha(raw)[:12]}.bin'
    if (len(packed) != int(pack[3]) or not sha(packed).startswith(pack[2].decode()) or
            raw_name.encode() not in html or files.get('web/' + raw_name) != sha(raw)):
        raise SystemExit('压缩总览与兼容地形包不匹配')
    return files, html, pack


def prepare(plan, web):
    # Keep the file list in the manifest and just the plan and gzip variant in Git.
    files, _, pack = file_hashes(web)
    name = 'web/' + pack[1].decode()
    receipt = {**plan, 'gzip': [files[name], int(pack[3])]}
    return manifest_bytes({**plan, 'files': files}), json.dumps(receipt, separators=(',', ':'))


def verify(plan, web, checksums):
    # Python/zlib versions may compress the identical overview differently.
    # Reconstruct ONLY its original hash, URL and byte count after verifying
    # the raw bytes above. Everything else must match the RC byte for byte.
    files, html, pack = file_hashes(web)
    record = dict(plan)
    variant = record.pop('gzip', None)
    if (not isinstance(variant, list) or len(variant) != 2 or
            not isinstance(variant[0], str) or not re.fullmatch('[a-f0-9]{64}', variant[0]) or
            type(variant[1]) is not int or variant[1] <= 0):
        raise SystemExit('候选总览记录无效')
    original, length = variant
    del files['web/' + pack[1].decode()]
    name = f'tiles/overview-{original[:12]}.bin'
    if 'web/' + name in files:
        raise SystemExit('网页包含多余的候选总览文件')
    files['web/' + name] = original
    reference = f'"gzip":["{name}",{length}]'.encode()
    files['web/index.html'] = sha(html[:pack.start()] + reference + html[pack.end():])
    record['files'] = dict(sorted(files.items()))
    if sha(manifest_bytes(record)) != checksums['Manifest']:
        raise SystemExit('重建后的网页或验收计划与 RC 清单不一致')
    print(f"RC 清单一致，已核对 {len(record['files'])} 个文件")
