"""Sign or verify a local release APK. Does not create a key, a tag or a remote release."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from zipfile import ZipFile

from android_update import APP, CERT, PUBLIC, check_signer, tool
from build_mobile import PROJECT, verify as verify_atlas

BUILD = PROJECT / "android/app/build"
STAGE = BUILD / "generated/mobile"
UNSIGNED = BUILD / "outputs/apk/release/app-release-unsigned.apk"
KEYS = Path.home() / ".android/hengduan-atlas"
LEGACY_FEED = b"https://github.com/hiboy51/hengduan-atlas/releases/download/android-updates/stable.json"
MIRROR = b"https://github.com/hiboy51/hengduan-atlas/releases/download/android-updates-v2/stable.json"
PERMISSIONS = sorted(["android.permission.INTERNET", "android.permission.REQUEST_INSTALL_PACKAGES"])


def read(*command):
    return subprocess.check_output(list(map(str, command)), cwd=PROJECT, text=True)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def release_feeds(version_code):
    if version_code <= 6:
        return [LEGACY_FEED]
    host = os.environ.get("ATLAS_DROP_HOST")
    settings = PROJECT / "android/local.properties"
    if host is None and settings.exists():
        entries = (line.split("=", 1) for line in settings.read_text().splitlines()
                   if line.strip() and not line.lstrip().startswith(("#", "!")) and "=" in line)
        host = {k.strip(): v.strip() for k, v in entries}.get("atlasDropHost")
    require(host and re.fullmatch(r"[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.gicp\.fun", host),
            "未配置 Android 下载专站，请设置 atlasDropHost 或 ATLAS_DROP_HOST")
    return [f"https://{host}/android/stable.json".encode(), MIRROR]


def inspect(apk):
    report = read(tool("aapt2", None), "dump", "badging", apk)
    version = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", report, re.M)
    require(version and version[1] == APP and int(version[2]) > 0, "应用 ID 或版本号不符")
    require(re.fullmatch(r"\d+\.\d+\.\d+", version[3]), "版本名应为三段数字")
    required = ["application-label:'穿行横断'", "launchable-activity: name='atlas.mobile.AtlasActivity'",
                "targetSdkVersion:'36'"]
    require(all(item in report for item in required) and re.search(r"^(?:minSdkVersion|sdkVersion):'29'", report, re.M),
            "应用名、入口或 SDK 范围发生变化，请复核")
    permissions = sorted(re.findall(r"^uses-permission[^:]*: name='([^']+)'", report, re.M))
    require(permissions == PERMISSIONS and "application-debuggable" not in report, "权限超出首版范围或可调试")
    with ZipFile(apk) as z:
        names = z.namelist()
        require(len(set(names)) == len(names), "APK 中有重名文件")
        require(not any(name.startswith("lib/") or "fixture" in name or
                        name.endswith((".pass", ".p12", ".jks", ".keystore", ".pem")) for name in names),
                "检测到意外的原生依赖、密钥或测试资源")
        code = b"".join(z.read(name) for name in names if re.fullmatch(r"classes\d*\.dex", name))
        public = PUBLIC.read_bytes().strip()
        require(public and public in code and all(address in code for address in release_feeds(int(version[2]))),
                "更新清单校验密钥或正式渠道不符")
        require(not re.search(rb"https://localhost:[0-9]+/", code) and (APP+".debug").encode() not in code,
                "检测到调试配置")
    return {"applicationId": APP, "versionCode": int(version[2]), "versionName": version[3],
            "permissions": permissions, "minSdk": 29, "targetSdk": 36}


def verify(apk):
    info = inspect(apk)
    check_signer(apk, tool("apksigner", None))
    subprocess.run([tool("zipalign", None), "-c", "-P", "16", "4", str(apk)], check=True)
    manifest = STAGE / "atlas-manifest.json"
    verify_atlas(STAGE / "atlas/index.html", manifest, apk, check_sources=True)
    record = json.loads(manifest.read_text())
    digest = hashlib.sha256()
    with apk.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return dict(info, bytes=apk.stat().st_size, sha256=digest.hexdigest(), certificateSha256=CERT,
                contentId=record["contentId"], assetCount=len(record["files"]), firstExpiry=record["firstExpired"],
                source=record["source"])


def sign(destination, keys):
    require(not destination.exists(), "请为新候选使用独立的输出目录")
    require(not keys.resolve().is_relative_to(PROJECT), "签名目录必须在工作树以外")
    for name in ("release.p12", "store.pass"):
        secret = keys / name
        require(secret.is_file() and not secret.is_symlink() and not secret.stat().st_mode & 0o077,
                f"请核对 {name} 是否存在且仅当前用户可读")
    info = inspect(UNSIGNED)
    output_name = f"Hengduan-Atlas-{info['versionName']}-{info['versionCode']}.apk"
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent, prefix=".atlas-sign-") as temp:
        stage = Path(temp) / "release"
        stage.mkdir()
        apk = stage / output_name
        subprocess.run([tool("apksigner", None), "sign", "--ks", keys / "release.p12", "--ks-key-alias", "atlas",
                        "--ks-pass", "file:" + str(keys / "store.pass"), "--v4-signing-enabled", "false",
                        "--out", apk, UNSIGNED], check=True, stdin=subprocess.DEVNULL)
        result = verify(apk)
        (stage / "SHA256SUMS").write_text(f"{result['sha256']}  {output_name}\n")
        (stage / "build.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
        stage.rename(destination)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--sign-to", type=Path, help="给刚构建的 release 签名并核对，输出目录须为新目录")
    mode.add_argument("--verify", type=Path, help="用本次生成的资源清单核验已签名 APK")
    parser.add_argument("--keys", type=Path, default=KEYS, help="仅签名时使用的本机密钥目录")
    args = parser.parse_args()
    try:
        result = sign(args.sign_to, args.keys) if args.sign_to else verify(args.verify)
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
