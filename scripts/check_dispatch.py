"""Check a manual release against the checked-out main and its annotated RC tag."""
import os

if __package__:
    from . import candidate
else:
    import candidate


def check(env):
    sha = env.get('ACCEPTED_SHA', '')
    if (env.get('GITHUB_EVENT_NAME') != 'workflow_dispatch' or
            env.get('GITHUB_REF') != 'refs/heads/main' or
            not sha or sha != env.get('GITHUB_SHA') or
            sha != candidate.git('rev-parse', 'HEAD') or
            sha != candidate.git('rev-parse', 'refs/remotes/origin/main')):
        raise SystemExit('正式发布须在 main 手动指定已验收的当前提交')
    version = env.get('RC_VERSION', '')
    checksums = candidate.tag_checksums(version, sha)
    candidate.require_unreleased(version)
    # The web overview uses platform-dependent gzip. Compare the uncompressed
    # offline build here and verify both hosts against the same CI web build.
    if checksums['Offline'] != candidate.digest(candidate.ROOT / 'dist/index.html'):
        raise SystemExit('离线页与已验收的候选不一致，停止发布')


if __name__ == '__main__':
    check(os.environ)
