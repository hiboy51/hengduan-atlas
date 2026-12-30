"""Indentation savings must not change a multi-line JavaScript literal."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import build


class ScriptPackaging(unittest.TestCase):
    def test_column_indentation(self):
        library = build.PROJECT / 'content/column-library.js'
        original = library.read_text(encoding='utf-8')
        packed = build.expand(library)
        self.assertLess(len(packed.encode()), len(original.encode()))
        self.assertEqual(packed, ''.join(line.lstrip(' \t') for line in original.splitlines(True)))

    def test_only_plain_atlas_indentation_is_trimmed(self):
        with TemporaryDirectory() as tmp, patch.object(build, 'PROJECT', Path(tmp).resolve()):
            home = build.PROJECT
            src = home / 'src'
            src.mkdir()
            shell, included = src / 'atlas.js', home / 'vendor.js'
            included.write_text("    const message = '  preserved  ';\n")
            shell.write_text("  // heading\n\t/* @include vendor.js */\n  boot();\n")
            self.assertEqual(build.expand(shell), "// heading\n" + included.read_text() + "\nboot();\n")
            self.assertEqual(build.expand(shell, overrides={shell: '  keep'}), '  keep')

    def test_multiline_strings(self):
        with TemporaryDirectory() as tmp, patch.object(build, 'PROJECT', Path(tmp).resolve()):
            f = build.PROJECT / 'src/example.js'
            f.parent.mkdir()
            for body in ("const a = `one\n    two`;\n", "const a = 'one" + chr(92) + "\n    two';\n"):
                with self.subTest(body=body):
                    f.write_text(body)
                    self.assertEqual(build.expand(f), body)
