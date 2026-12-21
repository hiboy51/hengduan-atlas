"""Exercise candidate commands with real local Git refs and a tiny fake atlas."""
import contextlib
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

if __package__:
    from . import candidate, check_dispatch
else:
    import candidate
    import check_dispatch


VERSION = '0.25.0-rc1'
BRANCH = 'codex/release/0.25.0'


class ReleaseAssetTests(unittest.TestCase):
    def test_both_hosts_must_match_the_same_build(self):
        check = runpy.run_path(str(Path(__file__).with_name('check-release.py')))['check_hosts']
        sites = ['https://example.test/a/', 'https://example.test/b/']
        digests = {k: sha256(k.encode()).hexdigest() for k in ['index.html', 'tiles/demo.js']}

        def response(request, timeout):
            path = request.full_url.split('/', 4)[4] or 'index.html'
            return io.BytesIO(path.encode())

        with patch.dict(check.__globals__, urlopen=response), contextlib.redirect_stdout(io.StringIO()):
            check(sites, digests, list(digests))

        def stale(request, timeout):
            if request.full_url == sites[1] + 'tiles/demo.js':
                return io.BytesIO(b'old')
            return response(request, timeout)

        with patch.dict(check.__globals__, urlopen=stale), contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, 'example.test/b/tiles/demo.js'):
                check(sites, digests, list(digests))

    def test_match_exact_key_and_reject_ambiguous_versions(self):
        release = runpy.run_path(str(Path(__file__).with_name('check-release.py')))
        digests = {'index.html': 'home', 'tiles/atlas-012345abcdef.js': 'runtime',
                   'tiles/core-yala-youcuo-27791d7ec79f.json': 'lake',
                   'tiles/core-yala-aa95cf4135b4.json': 'peak'}
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / 'outputs'
            release['write_outputs'](target, digests)
            self.assertEqual(dict(line.split('=', 1) for line in target.read_text().splitlines()), {
                'index_digest': 'home', 'runtime': 'tiles/atlas-012345abcdef.js',
                'runtime_digest': 'runtime', 'tile': 'tiles/core-yala-aa95cf4135b4.json',
                'tile_digest': 'peak'})
            digests['tiles/core-yala-bbbbbbbbbbbb.json'] = 'old'
            with self.assertRaisesRegex(ValueError, 'core-yala'):
                release['write_outputs'](target, digests)
            del digests['tiles/core-yala-bbbbbbbbbbbb.json'], digests['tiles/core-yala-aa95cf4135b4.json']
            with self.assertRaisesRegex(ValueError, 'core-yala'):
                release['write_outputs'](target, digests)


def tiny_web(web, level=6, raw=b'atlas' * 200):
    tiles = web / 'tiles'
    tiles.mkdir(parents=True, exist_ok=True)
    packed = gzip.compress(raw, compresslevel=level, mtime=0)
    pack = {}
    for key, prefix, data in [('gzip', 'overview', packed), ('raw', 'overview-raw', raw)]:
        name = f'tiles/{prefix}-{sha256(data).hexdigest()[:12]}.bin'
        (web / name).write_bytes(data)
        pack[key] = [name, len(data)]
    (web / 'index.html').write_text('const pack=' + json.dumps(pack, separators=(',', ':')) + ';')
    (tiles / 'app.js').write_text('atlas')


class CandidateTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name) / 'repo'
        # Share existing objects read-only. Keep all branches, tags and builds isolated.
        subprocess.run(['git', 'clone', '-q', '--shared', '--sparse', '--no-tags',
                        str(candidate.ROOT), str(root)], check=True)
        hooks = patch.multiple(candidate, ROOT=root, OUTPUT=root / 'dist/candidates', run=self.build)
        hooks.start()
        self.addCleanup(hooks.stop)
        candidate.git('config', 'user.name', 'Candidate test')
        candidate.git('config', 'user.email', 'candidate@example.invalid')
        candidate.git('config', 'tag.gpgSign', 'false')
        # CI may start with detached HEAD and no local main.
        if candidate.git('branch', '--show-current') != 'main':
            candidate.git('switch', '-qc', 'main')
        candidate.git('update-ref', 'refs/remotes/origin/main', 'HEAD')
        candidate.git('switch', '-q' if candidate.git('branch', '--list', BRANCH) else '-qc', BRANCH)
        self.folder = candidate.OUTPUT / VERSION

    def build(self, *args):
        if '--destination' in args:
            self.checks = args[args.index('--check') + 1:]
            web = Path(args[args.index('--destination') + 1])
            web.mkdir(parents=True, exist_ok=True)
            tiny_web(web)
            tiny_web(candidate.ROOT / 'dist/web', level=1)
            (candidate.ROOT / 'dist/index.html').write_text('offline')

    def cli(self, *args, version=VERSION):
        with patch.object(sys, 'argv', ['candidate.py', version, *args]), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            candidate.main()

    def freeze(self):
        self.cli('fix', 'data', 'feature', '--also', 'map-labels', 'exploration')

    def test_task_branch_supplies_its_checks_and_integration_needs_scope(self):
        for lane, suites in candidate.SUITES.items():
            self.assertEqual(candidate.plan('codex/' + lane + '/example', VERSION, [], []),
                             ([lane], ['release-smoke', *suites]))
        with self.assertRaises(SystemExit):
            self.cli('--plan')
        with self.assertRaises(SystemExit):
            self.cli('data', version='0.26.0-rc1')

    def test_failed_checks_leave_no_candidate_or_tag(self):
        with patch.object(candidate, 'run', side_effect=SystemExit(1)), self.assertRaises(SystemExit):
            self.freeze()
        self.assertFalse(self.folder.exists())
        self.assertEqual(candidate.git('tag', '--list'), '')

    def test_mixed_candidate_runs_union_once_and_reserves_annotated_tag(self):
        self.freeze()
        record = json.loads((self.folder / 'manifest.json').read_text())
        self.assertEqual(record['branch'], BRANCH)
        self.assertCountEqual(record['lanes'], ['fix', 'data', 'feature'])
        self.assertCountEqual(self.checks, ['release-smoke', 'exploration', 'trails', 'chapters',
                                           'basin-framing', 'content', 'map-labels'])
        self.assertEqual(record['webChecks'], list(self.checks))
        self.assertEqual(candidate.git('cat-file', '-t', 'v' + VERSION), 'tag')
        self.assertEqual(candidate.git('rev-parse', 'v' + VERSION + '^{commit}'), record['sha'])
        self.folder.rename(self.folder.with_name('archived'))
        with self.assertRaises(SystemExit):
            self.freeze()

    def test_verify_checks_manifest_and_files_independently(self):
        self.freeze()
        manifest = self.folder / 'manifest.json'
        original = manifest.read_bytes()
        record = json.loads(original)
        record['branch'] = 'codex/feature/other'
        manifest.write_text(json.dumps(record))
        with self.assertRaises(SystemExit):
            self.cli('verify')
        manifest.write_bytes(original)
        (self.folder / 'web/index.html').write_text('modified')
        with self.assertRaises(SystemExit):
            self.cli('verify')

    def test_preflight_requires_clean_main_but_verify_allows_other_branches(self):
        self.freeze()
        candidate.git('switch', '-qc', 'codex/fix/other')
        self.cli('verify')
        with self.assertRaises(SystemExit):
            self.cli('preflight')
        candidate.git('switch', '-q', 'main')
        self.cli('preflight')
        (candidate.ROOT / 'README.md').write_text('modified')
        with self.assertRaises(SystemExit):
            self.cli('preflight')

    def test_full_is_explicit_and_covers_all_suites_once(self):
        self.cli('fix', 'data', 'feature', '--full', '--also', 'exploration', 'content')
        self.assertEqual(list(self.checks), ['release-smoke', *candidate.browser_matrix.SUITES])
        candidate.git('switch', '-q', 'main')
        self.cli('preflight')

    def test_failed_browser_check_cannot_create_receipt(self):
        def abort_browser(*args):
            if '--check' in args:
                raise SystemExit(1)
        with patch.object(candidate, 'run', side_effect=abort_browser), self.assertRaises(SystemExit):
            self.freeze()
        self.assertEqual(candidate.git('tag', '--list'), '')
        self.assertFalse(self.folder.exists())

    def test_evidence_requires_real_plan_and_exact_web_even_across_gzip_variants(self):
        self.freeze()
        sha = candidate.git('rev-parse', 'HEAD')
        web = candidate.ROOT / 'dist/web'
        checks = candidate.tag_checksums(VERSION, sha)
        def verify(evidence):
            candidate.verify_release(VERSION, sha, evidence, web)
        self.assertNotEqual((web / 'index.html').read_bytes(), (self.folder / 'web/index.html').read_bytes())
        verify(checks)
        with self.assertRaises(SystemExit):
            verify({**checks, 'Plan': None})
        for edits in [dict(webChecks=['release-smoke']), dict(offlineChecks=[]),
                      dict(sha='0' * 40), dict(webChecks=checks['Plan']['webChecks'] + ['added'])]:
            with self.subTest(edits=edits), self.assertRaises(SystemExit):
                verify({**checks, 'Plan': {**checks['Plan'], **edits}})
        for name in ['index.html', 'tiles/app.js', 'tiles/extra']:
            file = web / name
            before = file.read_bytes() if file.exists() else None
            file.write_bytes((before or b'') + b'different')
            with self.subTest(name=name), self.assertRaises(SystemExit):
                verify(checks)
            if before is None:
                file.unlink()
            else:
                file.write_bytes(before)
        web = web.with_name('other-build')
        tiny_web(web, raw=b'changed terrain')
        with self.assertRaises(SystemExit):
            verify(checks)

    def test_legacy_candidate_can_only_be_verified(self):
        version = '0.24-rc1'
        candidate.git('switch', '-q', 'main')
        folder = candidate.OUTPUT / version
        folder.mkdir(parents=True)
        (folder / 'index.html').write_text('legacy')
        record = dict(version=version, sha=candidate.git('rev-parse', 'HEAD'), lane='feature',
                      files=candidate.digests(folder), webChecks=['trails'], offlineChecks=['trails'])
        (folder / 'manifest.json').write_text(json.dumps(record))
        self.cli('verify', version=version)
        with self.assertRaises(SystemExit):
            self.cli('preflight', version=version)

    def test_dispatch_requires_exact_manual_main_release_and_offline_page(self):
        self.freeze()
        sha = candidate.git('rev-parse', 'HEAD')
        env = dict(GITHUB_EVENT_NAME='workflow_dispatch', GITHUB_REF='refs/heads/main',
                   GITHUB_SHA=sha, ACCEPTED_SHA=sha, RC_VERSION=VERSION)
        check_dispatch.check(env)
        with patch.object(candidate, 'git', side_effect=[sha, 'b' * 40]), self.assertRaises(SystemExit):
            check_dispatch.check(env)
        for change in [dict(GITHUB_EVENT_NAME='push'), dict(GITHUB_EVENT_NAME='pull_request'),
                       dict(GITHUB_REF='refs/heads/other'), dict(ACCEPTED_SHA=''),
                       dict(ACCEPTED_SHA='a' * 40), dict(RC_VERSION=''), dict(RC_VERSION='0.25.0-rc2')]:
            with self.subTest(change=change), self.assertRaises(SystemExit):
                check_dispatch.check({**env, **change})
        (candidate.ROOT / 'dist/index.html').write_text('different build')
        with self.assertRaises(SystemExit):
            check_dispatch.check(env)

    def test_released_number_is_read_only_even_for_later_candidates(self):
        self.freeze()
        candidate.git('tag', 'v0.25.0')
        self.cli('verify')
        with self.assertRaises(SystemExit):
            self.cli('fix', version='0.25.0-rc2')
        candidate.git('switch', '-q', 'main')
        with self.assertRaises(SystemExit):
            self.cli('preflight')
        sha = candidate.git('rev-parse', 'HEAD')
        with self.assertRaises(SystemExit):
            check_dispatch.check(dict(GITHUB_EVENT_NAME='workflow_dispatch', GITHUB_REF='refs/heads/main',
                                      GITHUB_SHA=sha, ACCEPTED_SHA=sha, RC_VERSION=VERSION))

    def test_wrong_sha_or_lightweight_tag_cannot_stand_in_for_candidate(self):
        self.freeze()
        with self.assertRaises(SystemExit):
            candidate.tag_checksums(VERSION, 'a' * 40)
        candidate.git('tag', 'v0.25.0-rc2')
        with self.assertRaises(SystemExit):
            candidate.tag_checksums('0.25.0-rc2', candidate.git('rev-parse', 'HEAD'))


if __name__ == '__main__':
    unittest.main()
