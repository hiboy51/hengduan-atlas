"""Exercise candidate commands with real local Git refs and a tiny fake atlas."""
import contextlib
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
            (web / 'index.html').write_text('web')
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
                             ([lane], suites))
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
        self.assertCountEqual(self.checks, ['exploration', 'trails', 'chapters',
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
