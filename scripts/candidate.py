"""Freeze or verify a local atlas candidate. Never approve, push or deploy."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

if __package__:
    from . import browser_matrix, rc_evidence
else:
    import browser_matrix
    import rc_evidence

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'dist' / 'candidates'
SUITES = {
    'fix': ['exploration'],
    'data': ['trails', 'basin-framing', 'content'],
    'feature': ['exploration', 'trails', 'chapters'],
}
VERSION = re.compile(r'[0-9]+\.[0-9]+\.[0-9]+-rc[1-9][0-9]*')
LEGACY = {'0.23-rc1', '0.24-rc1'}

# Only interchangeable jobs go here. The split content checks now include
# the real terrain edges on both devices and saddle profiles in 3D and 2D.
SPLIT = {
    'content': ('content-photos', 'content-atlas', 'satellite-seams-desktop',
                'satellite-seams-mobile', 'saddles'),
    'satellite-seams': ('satellite-seams-desktop', 'satellite-seams-mobile'),
    'groups-desktop-details': ('groups-desktop-marker', 'groups-desktop-controls'),
    'layout': ('layout-mobile', 'layout-typography', 'layout-geography'),
    'scenic-desktop': ('sightlines', 'scenic-views-desktop'),
    'extents': ('extent-desktop', 'extent-mobile', 'extent-short', 'extent-flat'),
}
# These shortcuts cover only a subset. In particular, the two device
# shortcuts together still lack the 2D run in the full saddles suite.
INCLUDES = {
    'saddles': ('saddles-desktop', 'saddles-mobile'),
    'content-atlas': ('satellite-footprint',),
    'layout-mobile': ('mobile-viewport',),
    'map-labels': ('paper-labels',),
}


def coverage(suites):
    covered = set()
    for name in suites:
        for part in SPLIT.get(name, (name,)):
            covered.add(part)
            covered.update(INCLUDES.get(part, ()))
    return covered


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()


def source():
    if (git('status', '--porcelain', '--untracked-files=no') or
            git('ls-files', '--others', '--exclude-standard', '--', 'src', 'scripts', 'content',
                'data', 'vendor', 'design/v012', '.github/workflows')):
        raise SystemExit('存在尚未提交的改动。日常联调可用 python3 scripts/debug.py')
    return git('branch', '--show-current'), git('rev-parse', 'HEAD')


def digest(path):
    checksum = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            checksum.update(block)
    return checksum.hexdigest()


def digests(folder):
    return {file.relative_to(folder).as_posix(): digest(file)
            for file in sorted(folder.rglob('*')) if file.is_file() and file != folder / 'manifest.json'}


def plan(branch, version, requested, extra, full=False):
    task = re.fullmatch(r'codex/(fix|data|feature)[/-].+', branch)
    if task:
        lanes = [task[1], *requested]
    elif branch == 'codex/release/' + version.split('-rc')[0] and requested:
        lanes = requested
    else:
        raise SystemExit('请从 codex/fix/、codex/data/、codex/feature/ 任务分支出候选，'
                         '或在对应的 codex/release/版本号 分支列出本版类型')
    lanes = list(dict.fromkeys(lanes))
    checks = [suite for lane in lanes for suite in SUITES[lane]]
    if full:
        checks = browser_matrix.SUITES
    required = list(dict.fromkeys(['release-smoke', *checks]))
    optional = list(dict.fromkeys(name for name in extra if name not in required))
    # Keep the mandatory jobs as named. Remove an extra only when every
    # part of it is still covered by jobs that will actually run.
    for name in optional[::-1]:
        remaining = [other for other in optional if other != name]
        if coverage([name]) <= coverage(required + remaining):
            optional = remaining
    return lanes, required + optional


def require_unreleased(version):
    stable = 'v' + version.split('-rc')[0]
    if git('tag', '--list', stable):
        raise SystemExit(f'{stable} 已有正式标签，请用新的版本号')


def tag_checksums(version, sha):
    if not VERSION.fullmatch(version) or not re.fullmatch('[0-9a-f]{40}', sha):
        raise SystemExit('请指定完整候选编号和 40 位提交号')
    ref = 'refs/tags/v' + version
    if (not git('tag', '--list', 'v' + version) or git('cat-file', '-t', ref) != 'tag' or
            git('rev-parse', ref + '^{commit}') != sha):
        raise SystemExit('候选标签缺失、没有注释或对应提交不一致')
    message = git('cat-file', 'tag', ref)
    # Older tags also bind the standalone page. Keep that digest for verify only.
    fields = re.findall(r'^(Manifest|Offline)-SHA256: (.*)$', message, re.M)
    checksums = dict(fields)
    if ('Manifest' not in checksums or len(fields) != len(checksums) or
            any(not re.fullmatch(r'[a-f0-9]{64}', value) for value in checksums.values())):
        raise SystemExit('候选标签校验值缺失、重复或格式错误')
    receipts = re.findall(r'^RC-Plan: (.+)$', message, re.M)
    if len(receipts) == 1:
        checksums['Plan'] = json.loads(receipts[0])
    return checksums


def verify_release(version, sha, checksums, web):
    evidence = checksums.get('Plan')
    if 'Offline' in checksums or (isinstance(evidence, dict) and 'offlineChecks' in evidence):
        raise SystemExit('旧版候选仅供核对文件，正式放行前请重新出网页版候选')
    if not isinstance(evidence, dict) or evidence.get('sha') != sha or evidence.get('version') != version:
        raise SystemExit('缺少匹配当前提交的 RC 浏览器验收记录，请重新出候选')
    if (set(evidence) != {'version', 'sha', 'branch', 'lanes', 'webChecks', 'gzip'} or
            not isinstance(evidence['branch'], str) or not evidence['lanes'] or
            not all(isinstance(evidence.get(k), list) and all(isinstance(v, str) for v in evidence[k])
                    for k in ('lanes', 'webChecks')) or
            any(lane not in SUITES for lane in evidence['lanes'])):
        raise SystemExit('候选检查记录不完整')
    lanes, required = plan(evidence['branch'], version, evidence['lanes'], [])
    if lanes != evidence['lanes']:
        raise SystemExit('候选类型不一致')
    if not coverage(required) <= coverage(evidence['webChecks']):
        raise SystemExit('缺少候选所需的浏览器检查')
    rc_evidence.verify(evidence, web, checksums)


def verify(version, target, preflight):
    manifest = target / 'manifest.json'
    if not manifest.is_file():
        raise SystemExit('本地没有该候选清单')
    record = json.loads(manifest.read_bytes())
    sha = record['sha']
    if version in LEGACY:
        if preflight:
            raise SystemExit('旧版只有文件校验记录，正式放行前请重新出候选')
    else:
        expected = tag_checksums(version, sha)
        if (expected['Manifest'] != digest(manifest) or
                expected.get('Offline') != record['files'].get('index.html')):
            raise SystemExit('候选清单与 Git 标签不一致')
    if record['version'] != version or record['files'] != digests(target):
        raise SystemExit('候选文件已改变，不能沿用验收结果')
    if preflight:
        require_unreleased(version)
        verify_release(version, sha, expected, target / 'web')
        if source() != ('main', sha):
            raise SystemExit('本地 main 必须与验收的候选提交完全相同')
    print(version, sha, len(record['files']), '个文件校验一致',
          '历史候选，仅核对文件' if version in LEGACY else '已核对 Git 标签')
    if preflight:
        print('本地预检通过。人工验收与发布授权另行确认，未推送。')


def freeze(version, target, branch, sha, lanes, suites):
    require_unreleased(version)
    tag = 'v' + version
    if target.exists() or git('tag', '--list', tag):
        raise SystemExit('该编号已有候选或标签，请使用下一个 rc 编号')
    run('node', 'scripts/check-pinyin.cjs')
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT) as tmp:
        stage = Path(tmp) / 'candidate'
        web = stage / 'web'
        run(sys.executable, 'scripts/debug.py', '--destination', str(web), '--check', *suites)
        if set(stage.iterdir()) != {web}:
            raise SystemExit('候选目录中包含网页版以外的文件')
        record = {'version': version, 'sha': sha, 'branch': branch, 'lanes': lanes,
                  'webChecks': suites}
        content, receipt = rc_evidence.prepare(record, web)
        manifest = stage / 'manifest.json'
        manifest.write_bytes(content)
        if source() != (branch, sha):
            raise SystemExit('检查期间分支或版本变更，请重新构建')
        message = (f"Atlas {tag} ({', '.join(lanes)})\n\nManifest-SHA256: {digest(manifest)}\n"
                   f"RC-Plan: {receipt}")
        git('tag', '-a', tag, sha, '-m', message)
        stage.rename(target)
    print(target / 'web/index.html', tag, sha, '待人工验收')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('version', help='e.g. 0.25.0-rc1')
    parser.add_argument('actions', nargs='*', metavar='fix|data|feature|verify|preflight')
    parser.add_argument('--also', nargs='+', action='extend', default=[], help='Additional browser suites')
    parser.add_argument('--full', action='store_true', help='Run all browser groups locally before freezing')
    parser.add_argument('--plan', action='store_true', help='Preview branch and checks without building')
    args = parser.parse_args()
    if not VERSION.fullmatch(args.version) and args.version not in LEGACY:
        parser.error('使用 0.25.0-rc1 这样的候选编号')
    target = OUTPUT / args.version
    if args.actions in (['verify'], ['preflight']) and not (args.also or args.plan or args.full):
        verify(args.version, target, args.actions == ['preflight'])
        return
    if args.version in LEGACY or any(lane not in SUITES for lane in args.actions):
        parser.error('使用三段版本号。类型可组合，verify 或 preflight 需单独执行')
    branch, sha = (git('branch', '--show-current'), None) if args.plan else source()
    lanes, suites = plan(branch, args.version, args.actions, args.also, args.full)
    if args.plan:
        print(branch, '→', ' + '.join(lanes), '→', ' '.join(suites))
        return
    freeze(args.version, target, branch, sha, lanes, suites)


if __name__ == '__main__':
    main()
