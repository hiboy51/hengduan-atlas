#!/usr/bin/env python3
r"""Manage local RC device digests and prepare a single signed v2 feed for both sites.

    python3 scripts/android_channels.py add
    python3 scripts/android_channels.py list
    python3 scripts/android_channels.py remove
    python3 scripts/android_channels.py sign --channel rc --rc-number 1 --apk app.apk \
        --notes "更新说明" --key /private/path/key.pem --out dist/rc-1
    python3 scripts/android_channels.py withdraw --channel rc --through-version-code 8 \
        --key /private/path/key.pem --out dist/withdraw-8

Read one installation code from the terminal (hidden) or stdin. Keep the same private
directory between runs. History checks cover local signatures only. Never uploads.
"""

import argparse
import base64
from contextlib import contextmanager
import fcntl
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
from zipfile import BadZipFile

from android_update import APP, PUBLIC, check_signer, describe, tool


PROJECT = Path(__file__).resolve().parents[1]
PRIVATE = Path.home() / ".config/hengduan-atlas/android-channels"
GITHUB = "https://github.com/hiboy51/hengduan-atlas/releases/download/"
LOCAL = "https://localhost:18443"
CHANNELS = ("stable", "rc")
VERSION = r"[0-9]+\.[0-9]+\.[0-9]+"
INT_MAX = 2**31 - 1
LONG_MAX = 2**63 - 1


def require(condition, message):
    if not condition:
        raise ValueError(message)


@contextmanager
def private_lock(directory):
    """Serialize list changes and signing, including the revision reservation."""
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    require(not directory.is_symlink() and directory.stat().st_uid == os.getuid()
            and not directory.stat().st_mode & 0o077, "请使用仅当前用户可读写的私有目录（0700）")
    fd = os.open(directory / ".lock", os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def read_private(path, default):
    require(not path.is_symlink(), "私有文件不能是符号链接")
    if not path.exists():
        return default
    require(path.is_file() and not path.stat().st_mode & 0o077, "请限制私有文件权限（0600）")
    return json.loads(path.read_bytes())


def save_private(path, data):
    with tempfile.TemporaryDirectory(dir=path.parent) as temp:
        staged = Path(temp) / path.name
        with staged.open("x", encoding="utf-8") as stream:
            os.fchmod(stream.fileno(), 0o600)
            json.dump(data, stream, indent=2)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        staged.replace(path)


def digest_code(code):
    require(re.fullmatch(r"[a-fA-F0-9]{32}", code), "请输入 32 位十六进制设备码")
    return hashlib.sha256((APP + "/rc/v1:" + code.lower()).encode("utf-8")).hexdigest()


def read_allowlist(directory):
    values = read_private(directory / "allowlist.json", [])
    require(isinstance(values, list) and len(values) <= 64
            and all(isinstance(item, str) and re.fullmatch(r"[0-9a-f]{64}", item) for item in values)
            and values == sorted(set(values)), "本机 RC 名单损坏，请检查摘要、顺序及数量")
    return values


def add_list_commands(commands):
    commands.add_parser("add", help="从终端或标准输入读取一个设备码，添加摘要")
    remove = commands.add_parser("remove", help="按设备码或完整摘要移除")
    remove.add_argument("--digest", help="指定 list 输出的完整摘要，无需原设备码")
    commands.add_parser("list", help="逐行列出 RC 名单中的 SHA-256 摘要")


def manage_list(args, directory):
    digest = getattr(args, "digest", None)
    if digest is not None:
        require(re.fullmatch(r"[0-9a-f]{64}", digest), "请提供 list 输出的完整小写摘要")
    elif args.cmd != "list":
        code = getpass.getpass("设备码（隐藏输入） ") if sys.stdin.isatty() else sys.stdin.readline().rstrip("\r\n")
        digest = digest_code(code)
    with private_lock(directory):
        entries = read_allowlist(directory)
        if args.cmd == "list":
            for item in entries:
                print(item)
            return
        if args.cmd == "add":
            if digest not in entries:
                require(len(entries) < 64, "RC 名单已满（64 台）")
                entries.append(digest)
        else:
            require(digest in entries, "设备不在 RC 名单中")
            entries.remove(digest)
        save_private(directory / "allowlist.json", sorted(entries))
        print(f"本机 RC 名单共 {len(entries)} 台。重新签发并同步 rc.json 后生效。")


def stage_apk(source, stage, debug):
    require(source.is_file() and 0 < source.stat().st_size < 200_000_000, "APK 须小于 200 MB 且非空")
    apk = stage / "candidate.apk"
    shutil.copyfile(source, apk)
    signer = tool("apksigner", None)
    info = describe(apk, tool("aapt2", None), signer)
    expected = APP + (".debug" if debug else "")
    require(info["applicationId"] == expected, f"只接受应用 ID {expected}")
    require(re.fullmatch(VERSION, info["versionName"]), "版本名须为三段数字")
    require(info["minSdk"] <= INT_MAX, "最低 SDK 超出范围")
    if debug:
        certs = subprocess.check_output([signer, "verify", "--print-certs", apk], text=True)
        names = re.findall(r"^Signer #\d+ certificate DN: (.+)$", certs, re.M)
        require(len(names) == 1 and re.search(r"(?:^|,\s*)CN=Android Debug(?:,|$)", names[0]),
                "只接受 Android Debug 证书签名的调试包")
    else:
        from android_apk import inspect

        require(info["versionCode"] >= 7, "双源渠道只接受构建号 7 及以上的 APK")
        check_signer(apk, signer)
        inspect(apk)
    info["size"] = apk.stat().st_size
    require(0 < info["size"] < 200_000_000, "暂存 APK 大小超限")
    sha = hashlib.sha256()
    with apk.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            sha.update(block)
    info["sha256"] = sha.hexdigest()
    name = f"Hengduan-Atlas-{info['versionName']}-{info['versionCode']}.apk"
    apk.rename(stage / name)
    return info, name


def make_body(args, stage, private, revision, issued, *, debug=False):
    require(0 < revision <= LONG_MAX and 0 < issued <= LONG_MAX, "修订号和签发时间须为正整数")
    body = dict(schema=2, channel=args.channel, applicationId=APP + (".debug" if debug else ""),
                revision=revision, issuedAt=issued)
    if args.cmd == "withdraw":
        require(0 < args.through_version_code <= INT_MAX, "撤回上限须为有效的正构建号")
        return dict(body, state="withdrawn", throughVersionCode=args.through_version_code)
    require(args.notes.strip() and len(args.notes.encode("utf-16-le")) <= 1600 and not re.search(
        r"[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]", args.notes),
        "更新说明须为 1–800 字，不含控制字符")
    require(not re.search(r"(?i)(?<![a-f0-9])[a-f0-9]{32}(?![a-f0-9])", args.notes),
            "更新说明会公开，请移除疑似设备码的 32 位十六进制串")
    suffix = ""
    if args.channel == "rc":
        require(args.rc_number is not None and 1 <= args.rc_number <= 999999, "RC 需要 --rc-number 1..999999")
        body.update(rcNumber=args.rc_number, allowlist=read_allowlist(private))
        suffix = f"-rc{args.rc_number}"
    else:
        require(args.rc_number is None, "正式版不能指定 --rc-number")
    info, name = stage_apk(args.apk, stage, debug)
    base = LOCAL + "/mirror/" if debug else GITHUB + f"android-v{info['versionName']}{suffix}/"
    return dict(body, state="release", notes=args.notes.strip(), url=base + name, **info)


def sign_feed(body, key, public, pass_file=None):
    """Sign the raw UTF-8 bytes once. Verify them against the pinned public key."""
    password = ["-passin", "file:" + str(pass_file) if pass_file else "pass:"]
    der = subprocess.check_output(["openssl", "pkey", "-in", key, *password, "-pubout", "-outform", "DER"],
                                  stdin=subprocess.DEVNULL)
    require(base64.b64encode(der) == public.read_bytes().strip(), "清单密钥与客户端公钥不匹配")
    payload = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    signature = subprocess.check_output(["openssl", "dgst", "-sha256", "-sign", key, *password,
                                         "-sigopt", "rsa_padding_mode:pkcs1"], input=payload)
    require(len(signature) >= 256, "清单签名须使用至少 2048 位的 RSA 密钥")
    with tempfile.TemporaryDirectory() as scratch:
        pub, sig = Path(scratch) / "public.der", Path(scratch) / "signature.bin"
        pub.write_bytes(der)
        sig.write_bytes(signature)
        subprocess.run(["openssl", "dgst", "-sha256", "-keyform", "DER", "-verify", pub,
                        "-signature", sig], input=payload, stdout=subprocess.PIPE, check=True)
    envelope = dict(payload=base64.b64encode(payload).decode("ascii"),
                    signature=base64.b64encode(signature).decode("ascii"))
    feed = json.dumps(envelope, separators=(",", ":")).encode("ascii") + b"\n"
    require(len(feed) <= 10240, "签名清单超过 10 KiB，请缩短更新说明")
    return feed


def read_history(private):
    history = read_private(private / "history.json", {})
    error = "本机签发记录损坏，请先核实两渠道的签发历史"
    require(isinstance(history, dict) and history.keys() <= set(CHANNELS), error)
    for channel, item in history.items():
        require(isinstance(item, dict) and type(item.get("revision")) is int
                and 0 < item["revision"] <= LONG_MAX, error)
        for name in ("versionCode", "throughVersionCode"):
            if name in item:
                require(type(item[name]) is int and 0 < item[name] <= INT_MAX, error)
        require("throughVersionCode" in item or "versionCode" in item, error)
        if "versionCode" in item:
            require(isinstance(item.get("versionName"), str) and len(item["versionName"]) <= 64
                    and re.fullmatch(VERSION, item["versionName"]) and isinstance(item.get("sha256"), str)
                    and re.fullmatch("[0-9a-f]{64}", item["sha256"]), error)
            if channel == "rc":
                require(type(item.get("rcNumber")) is int and 1 <= item["rcNumber"] <= 999999, error)
    return history


def version_parts(name):
    return tuple(map(int, name.split(".")))


def next_record(history, body):
    """Track the last package even across withdrawals, independently for each channel."""
    channel = body["channel"]
    last = history.get(channel, {})
    require(body["revision"] > last.get("revision", 0), "清单修订号须高于本机该渠道的已签修订")
    record = dict(last, revision=body["revision"])
    previous = last.get("versionCode", 0)
    withdrawn = last.get("throughVersionCode", 0)
    if body["state"] == "withdrawn":
        through = body["throughVersionCode"]
        require(through >= max(withdrawn, previous), "撤回上限须覆盖该渠道已签构建和历次撤回上限")
        return dict(record, throughVersionCode=through)

    code = body["versionCode"]
    require(code > withdrawn and code >= previous, "构建号倒退或位于该渠道撤回范围内")
    other = history.get("stable" if channel == "rc" else "rc", {})
    for item in (last, other):
        if code == item.get("versionCode"):
            require(body["sha256"] == item["sha256"], "同一构建号不能换包")
    if code != previous:
        # A new build must advance both channels. Promoting the *same* RC is the exception.
        require(code > other.get("throughVersionCode", 0), "新构建号须高于已知撤回上限")
        other_code = other.get("versionCode", 0)
        require(code > other_code or (channel == "stable" and code == other_code),
                "新构建号须高于已签构建，只有同一 RC 原包可按原号转正")
    if channel == "rc":
        require(code > other.get("versionCode", 0), "RC 的构建号须高于已签正式版")
        if "versionName" in other:
            require(version_parts(body["versionName"]) > version_parts(other["versionName"]),
                    "RC 的目标版本须高于已签正式版")
        if code == previous:
            require(body["rcNumber"] == last["rcNumber"], "同一构建号不能更改 RC 序号")
        elif previous and version_parts(body["versionName"]) == version_parts(last["versionName"]):
            require(body["rcNumber"] > last["rcNumber"], "同一目标版本的新构建须提高 RC 序号")
        record["rcNumber"] = body["rcNumber"]
    return dict(record, versionCode=code, versionName=body["versionName"], sha256=body["sha256"])


def repository_marker(parent):
    marker = parent / ".git"
    try:
        marker.lstat()
    except (FileNotFoundError, NotADirectoryError):
        return False
    # A worktree uses a gitfile. A GUI may also create ~/.git/gk without
    # initializing a repository. Reject even partial Git metadata, and fail
    # closed on symlinks or unreadable directories.
    if marker.is_symlink() or not marker.is_dir():
        return True
    metadata = {"HEAD", "objects", "refs", "config", "config.worktree",
                "commondir", "index", "packed-refs", "worktrees", "reftable"}
    return any(entry.name in metadata for entry in marker.iterdir())


def outside_repository(path):
    resolved = path.resolve()
    require(not resolved.is_relative_to(PROJECT) and ".git" not in resolved.parts and
            not any(repository_marker(parent) for parent in (resolved, *resolved.parents)),
            "请将名单、签发记录、私钥和口令文件保存在仓库外")


def prepare(args, private):
    for secret in (args.key, args.key_pass_file):
        if secret is not None:
            outside_repository(secret)
            require(secret.is_file() and not secret.is_symlink() and not secret.stat().st_mode & 0o077,
                    "请核对密钥及口令文件是否存在且仅当前用户可读（0600）")
    out = args.out
    require(not out.resolve().is_relative_to(private.resolve()), "请将输出目录与本机名单、签发记录分开")
    with private_lock(private):
        require(not out.exists() and not out.is_symlink(), "请指定未使用的新输出目录")
        history = read_history(private)
        now = time.time_ns() // 1_000_000
        revision = args.revision
        if revision is None:
            revision = max(now, history.get(args.channel, {}).get("revision", 0) + 1)
        out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=out.parent, prefix=".atlas-feed-") as temp:
            stage = Path(temp) / "bundle"
            stage.mkdir()
            body = make_body(args, stage, private, revision, now // 1000)
            history[args.channel] = next_record(history, body)
            feed = sign_feed(body, args.key, PUBLIC, args.key_pass_file)
            index = stage / f"{args.channel}.json"
            index.write_bytes(feed)
            # Reserve this revision before exposing any bytes, even if the final rename fails.
            save_private(private / "history.json", history)
            stage.rename(out)
    print(f"已在本机生成 {out / index.name}  revision={revision}  SHA-256={hashlib.sha256(feed).hexdigest()}")
    if body["state"] == "release":
        print(f"{body['url']}  {body['size']} B  SHA-256={body['sha256']}")


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--private-dir", default=PRIVATE, type=Path,
                        help="名单和两渠道签发记录的仓库外私有目录（默认 %(default)s）")
    commands = parser.add_subparsers(dest="cmd", required=True)
    add_list_commands(commands)
    release = commands.add_parser("sign", help="验包并生成两站共用的 APK 和清单")
    release.add_argument("--apk", type=Path, required=True)
    release.add_argument("--notes", required=True)
    release.add_argument("--rc-number", type=int, help="仅 RC 必填，范围 1..999999")
    withdraw = commands.add_parser("withdraw", help="生成撤回清单")
    withdraw.add_argument("--through-version-code", type=int, required=True)
    for cmd in (release, withdraw):
        cmd.add_argument("--channel", choices=CHANNELS, required=True)
        cmd.add_argument("--key", type=Path, required=True, help="清单签名私钥 PEM")
        cmd.add_argument("--key-pass-file", type=Path, help="加密 PEM 的口令文件")
        cmd.add_argument("--out", type=Path, required=True, help="新的输出目录")
        cmd.add_argument("--revision", type=int, help="高于历史记录的修订号，默认当前 Unix 毫秒并递增")
    args = parser.parse_args()
    try:
        private = args.private_dir.expanduser()
        outside_repository(private)
        if args.cmd in ("sign", "withdraw"):
            prepare(args, private)
        else:
            manage_list(args, private)
    except (BadZipFile, EOFError, OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
