"""Compare the optional full RC plan with the browser coverage in v0.28.1."""
from collections import Counter
from pathlib import Path
import re
import subprocess
import unittest

if __package__:
    from .browser_matrix import SUITES
else:
    from browser_matrix import SUITES

ROOT = Path(__file__).resolve().parents[1]

# Independent inventory of the 30 old jobs, expanded to fresh-page boundaries.
# Keep normal and delayed mobile returns separate, even though each opens Yaha.
REQUIRED = """groups desktop links
groups desktop marker
groups desktop controls
groups mobile links
groups mobile controls
groups mobile marker-normal
groups mobile marker
check-map-motion-clock
reduced-motion
lake-entry
map-transitions mobile
map-transitions desktop
map-transitions history
web desktop
web mobile
web reference-startup
web reference-views
web reference-directory
landmark-elevations
landmark-photos
source-reader
added-atlas-landmarks
genie-south
mobile-canvas
mobile-viewport
typography
geography-index
basin-framing
check-sightline
sightline
map-framing scenic-desktop
map-framing scenic-mobile
map-framing extent-desktop
map-framing extent-mobile
map-framing extent-short
map-framing extent-flat
saddles mobile
saddles desktop
check-pinyin
exploration
navigation
appearance
trails
road-imagery
scenic-roads
scenic-roads --2d
chapters
chapter-touch
west-sichuan
loading
map-labels
paper-labels
dense-groups
satellite-seams --desktop
satellite-seams --mobile""".splitlines()


def commands(suite):
    lines = subprocess.check_output(
        ['bash', 'scripts/run-browser-checks.sh', '--list', suite, 'WEB'],
        cwd=ROOT, text=True).splitlines()
    for line in lines:
        if line.startswith('scripts/'):
            script, *args = line.split()
            if not (ROOT / script).is_file():
                raise ValueError(script)
            if script.startswith('scripts/smoke-') and args.pop(0) != 'WEB':
                raise ValueError(line)
            yield ' '.join([Path(script).stem.removeprefix('smoke-'), *args])


class BrowserMatrix(unittest.TestCase):
    def test_smoke_is_one_script(self):
        self.assertEqual(list(commands('release-smoke')), ['release'])

    def test_all_paths_once(self):
        self.assertEqual(len(set(SUITES)), len(SUITES))
        checks = []
        shards = {'desktop': [], 'mobile': []}
        for suite in SUITES:
            jobs = list(commands(suite))
            self.assertTrue(jobs, suite)
            for job in jobs:
                match = re.fullmatch(r'group-motion (\d+)/(\d+) (desktop|mobile)', job)
                if match:
                    n, total, device = match.groups()
                    shards[device].append((int(n), int(total)))
                else:
                    checks.append(job)
                    if job in ('landmark-photos', 'source-reader'):
                        self.assertEqual(suite, 'content-photos', 'Keep photo coverage in its own suite')
        self.assertEqual(Counter(checks), Counter(REQUIRED))
        for device, parts in shards.items():
            self.assertTrue(parts, device)
            count = len(parts)
            self.assertEqual(sorted(parts), [(i, count) for i in range(1, count + 1)], device)


if __name__ == '__main__':
    unittest.main()
