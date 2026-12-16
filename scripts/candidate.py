"""Freeze a checked, local-only test edition. Never upload or approve a build."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'dist' / 'candidates'
SUITES = {'feature': ['exploration', 'trails', 'chapters'], 'data': ['trails', 'basin-framing']}


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()


def source():
    if (git('status', '--porcelain', '--untracked-files=no') or
            git('ls-files', '--others', '--exclude-standard', '--', 'src', 'scripts', 'content', 'data', 'vendor')):
        raise SystemExit('存在尚未提交的改动。日常联调可用 python3 scripts/debug.py')
    return git('rev-parse', 'HEAD')


def digests(folder):
    return {file.relative_to(folder).as_posix(): hashlib.sha256(file.read_bytes()).hexdigest()
            for file in sorted(folder.rglob('*')) if file.is_file() and file != folder / 'manifest.json'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('version', help='e.g. 0.24-rc1')
    parser.add_argument('lane', choices=[*SUITES, 'verify'])
    parser.add_argument('--also', nargs='+', default=[], help='Additional browser suites')
    args = parser.parse_args()
    if not re.fullmatch(r'[0-9]+(?:\.[0-9]+)+-rc[1-9][0-9]*', args.version):
        parser.error('使用 0.24-rc1 这样的候选编号')
    target = OUTPUT / args.version
    if args.lane == 'verify':
        record = json.loads((target / 'manifest.json').read_text())
        if record['version'] != args.version or record['files'] != digests(target):
            raise SystemExit('候选文件已改变，不能沿用验收结果')
        print(record['version'], record['sha'], len(record['files']), '个文件校验一致')
        return
    if target.exists():
        parser.error('保留原候选，请使用下一个 rc 编号')
    sha = source()
    suites = list(dict.fromkeys(SUITES[args.lane] + args.also))
    run('node', 'scripts/check-pinyin.cjs')
    # Use a fresh directory even when dist/debug contains tiles from previous builds.
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT) as tmp:
        stage = Path(tmp) / 'candidate'
        web = stage / 'web'
        run(sys.executable, 'scripts/debug.py', '--destination', str(web), '--check', *suites)
        shutil.copyfile(ROOT / 'dist' / 'index.html', stage / 'index.html')
        offline_checks = ['trails', 'chapters'] if 'chapters' in suites else ['trails']
        for check in offline_checks:
            run('node', f'scripts/smoke-{check}.cjs', (stage / 'index.html').as_uri())
        if source() != sha:
            raise SystemExit('检查期间版本变更，请重新构建')
        record = {'version': args.version, 'sha': sha, 'lane': args.lane, 'webChecks': suites,
                  'offlineChecks': offline_checks, 'files': digests(stage)}
        (stage / 'manifest.json').write_text(json.dumps(record, indent=2) + '\n')
        stage.rename(target)
    print(target / 'index.html', sha, '待人工验收')


if __name__ == '__main__':
    main()
