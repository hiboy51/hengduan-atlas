#!/usr/bin/env python3
"""Sign the stable Android feed for an already signed, single-file APK. Never uploads it."""

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
from urllib.parse import urlsplit


APP = "com.hengduan.atlas"
CERT = "46782459f1a0158f757bd797d3f095818cac1c259709013c7f4be7cd3e74072b"
PUBLIC = Path(__file__).resolve().parents[1] / "android/update-public.der.b64"


def tool(name, path):
    if path:
        return str(path)
    sdk = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
               or Path.home() / "Library/Android/sdk")
    binary = sdk / "build-tools" / "36.0.0" / name
    return str(binary) if binary.is_file() else shutil.which(name) or name


def describe(apk, aapt2, apksigner):
    subprocess.run([apksigner, "verify", str(apk)], check=True)
    badging = subprocess.check_output([aapt2, "dump", "badging", str(apk)], text=True)
    package = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging, re.M)
    sdk = re.search(r"^(?:minSdkVersion|sdkVersion):'(\d+)'", badging, re.M)
    if not package or not sdk or not 0 < int(package[2]) <= 2_147_483_647 or int(sdk[1]) < 1:
        raise ValueError("无法读取 APK 的包名、版本和最低 Android 版本")
    if not re.fullmatch(r"[A-Za-z0-9._+-]{1,64}", package[3]):
        raise ValueError("版本名请使用字母、数字、点、加减号或下划线")
    return dict(applicationId=package[1], versionCode=int(package[2]),
                versionName=package[3], minSdk=int(sdk[1]))


def check_signer(apk, signer):
    signed = subprocess.check_output([signer, "verify", "--verbose", "--print-certs", apk], text=True)
    hashes = re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]+)", signed, re.M)
    if [item.lower() for item in hashes] != [CERT]:
        raise ValueError("签名证书与首次交付不符")
    if not re.search(r"Verified using v[23] scheme .*: true", signed):
        raise ValueError("缺少 APK v2/v3 签名")


def check_url(url):
    parts = urlsplit(url)
    production = (parts.netloc == "github.com" and re.fullmatch(
        r"/hiboy51/hengduan-atlas/releases/download/[A-Za-z0-9_+-][A-Za-z0-9._+-]*/[A-Za-z0-9_+-][A-Za-z0-9._+-]*\.apk",
        parts.path))
    local = (parts.hostname == "localhost" and parts.port and parts.netloc == f"localhost:{parts.port}"
             and re.fullmatch(r"(?:/[A-Za-z0-9_+-][A-Za-z0-9._+-]*)+\.apk", parts.path))
    if url != f"https://{parts.netloc}{parts.path}" or not (production or local):
        raise ValueError("请指定本仓库 GitHub Releases 的 APK 或本机测试用 https://localhost:端口/文件.apk")


def build_feed(apk, info, url, notes, revision, issued, days, key, key_pass_file):
    check_url(url)
    if urlsplit(url).hostname == "github.com":
        if info["applicationId"] != APP:
            raise ValueError("GitHub 正式渠道只接受穿行横断的正式应用 ID")
        command = ["openssl", "pkey", "-in", str(key), "-pubout", "-outform", "DER"]
        if key_pass_file:
            command.extend(["-passin", "file:" + str(key_pass_file)])
        public = subprocess.check_output(command)
        if base64.b64encode(public) != PUBLIC.read_bytes().strip():
            raise ValueError("清单密钥与应用内置校验公钥不匹配")
    if not notes.strip() or len(notes.encode("utf-16-le")) > 1600 or re.search(
            r"[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]", notes):
        raise ValueError("更新说明须为 1–800 字，不含控制字符")
    if not 0 < revision <= 2**63 - 1 or not 1 <= days <= 90:
        raise ValueError("修订号须为正整数，清单有效期为 1–90 天")
    size = apk.stat().st_size
    if not 0 < size <= 512 * 1024 * 1024:
        raise ValueError("APK 为空或超过 512 MiB")
    sha = hashlib.sha256()
    with apk.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            sha.update(block)
    body = dict(schema=1, channel="stable", revision=revision, issuedAt=issued,
                expiresAt=issued + days * 86400, **info, url=url, size=size,
                sha256=sha.hexdigest(), notes=notes.strip())
    payload = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode()
    command = ["openssl", "dgst", "-sha256", "-sign", str(key)]
    if key_pass_file:
        command.extend(["-passin", "file:" + str(key_pass_file)])
    signed = subprocess.check_output(command, input=payload)
    if len(signed) < 256:
        raise ValueError("请使用至少 2048 位的 RSA 清单签名密钥")
    feed = json.dumps({"payload": base64.b64encode(payload).decode("ascii"),
                       "signature": base64.b64encode(signed).decode("ascii")},
                      separators=(",", ":")).encode() + b"\n"
    if len(feed) > 10240:
        raise ValueError("签名后的版本清单超过 10 KiB")
    return feed


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apk", type=Path, required=True)
    parser.add_argument("--url", required=True, help="将提供相同 APK 的 HTTPS 下载地址")
    parser.add_argument("--key", type=Path, required=True, help="独立的 RSA 清单签名私钥 PEM")
    parser.add_argument("--key-pass-file", type=Path, help="加密 PEM 的口令文件，直接交给 OpenSSL")
    parser.add_argument("--notes", required=True, help="本版主要变化")
    parser.add_argument("--out", type=Path, required=True, help="输出到 stable.json")
    parser.add_argument("--revision", type=int, help="递增的清单修订号，默认当前 Unix 毫秒")
    parser.add_argument("--days", type=int, default=30)
    parser.add_argument("--aapt2", type=Path)
    parser.add_argument("--apksigner", type=Path)
    args = parser.parse_args()
    try:
        if any(other and args.out.resolve() == other.resolve()
               for other in (args.apk, args.key, args.key_pass_file)):
            raise ValueError("输出路径不能覆盖输入文件")
        signer = tool("apksigner", args.apksigner)
        info = describe(args.apk, tool("aapt2", args.aapt2), signer)
        if urlsplit(args.url).hostname == "github.com":
            check_signer(args.apk, signer)
        now = time.time_ns() // 1_000_000
        revision = now if args.revision is None else args.revision
        feed = build_feed(args.apk, info, args.url, args.notes, revision, now // 1000,
                          args.days, args.key, args.key_pass_file)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open("xb") as stream:
            stream.write(feed)
    except (OSError, subprocess.CalledProcessError, ValueError) as error:
        parser.error(str(error))
    print(f"{args.out}  {info['applicationId']} {info['versionName']} ({info['versionCode']})"
          f"  revision={revision}  {len(feed)} B")


if __name__ == "__main__":
    main()
