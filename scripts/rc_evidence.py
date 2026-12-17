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


def receipt(record, web):
    # Git tag stores only the plan and the gzip variant, not 395 file hashes.
    files, _, pack = file_hashes(web)
    name = 'web/' + pack[1].decode()
    plan = {k: v for k, v in record.items() if k != 'files'}
    plan['gzip'] = [files[name], int(pack[3])]
    return json.dumps(plan, separators=(',', ':'))


def verify(plan, web, checksums):
    # Python/zlib versions may compress the identical overview differently.
    # Reconstruct ONLY its original hash, URL and byte count after verifying
    # the raw bytes above. Everything else must match the RC byte for byte.
    files, html, pack = file_hashes(web)
    record = dict(plan)
    original, length = record.pop('gzip')
    if not re.fullmatch('[a-f0-9]{64}', original) or type(length) is not int or length <= 0:
        raise SystemExit('候选总览记录无效')
    del files['web/' + pack[1].decode()]
    name = f'tiles/overview-{original[:12]}.bin'
    if 'web/' + name in files:
        raise SystemExit('网页包含多余的候选总览文件')
    files['web/' + name] = original
    reference = f'"gzip":["{name}",{length}]'.encode()
    files['web/index.html'] = sha(html[:pack.start()] + reference + html[pack.end():])
    record['files'] = {'index.html': checksums['Offline'], **dict(sorted(files.items()))}
    if sha(manifest_bytes(record)) != checksums['Manifest']:
        raise SystemExit('重建后的网页或验收计划与 RC 清单不一致')
    print(f"RC 清单一致，已核对 {len(record['files'])} 个文件")
