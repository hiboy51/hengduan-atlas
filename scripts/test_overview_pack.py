"""Exercise the lossless path format independently of real map extents."""
import json
import re
import struct
import unittest

if __package__:
    from .overview_pack import pack_header, pack_lines, pack_height_high
else:
    from overview_pack import pack_header, pack_lines, pack_height_high


class HeaderPackTest(unittest.TestCase):
    def test_height_changes_wrap_and_partial_byte(self):
        self.assertEqual(pack_height_high(bytes([0, 255, 0, 128, 130])), bytes([0xe4, 3, 255, 4]))
        self.assertEqual(pack_height_high(bytes(5)), bytes(2))

    def check_header(self, source):
        encoded = pack_header(source)
        *dictionary, payload = encoded.decode().split('\n')
        self.assertEqual(len(set(dictionary)), len(dictionary))
        self.assertTrue(all(isinstance(json.loads(word), str) for word in dictionary))
        decoded = re.sub(r'\0(\d+)\0', lambda found: dictionary[int(found[1])], payload)
        self.assertEqual(json.loads(decoded), source)
        plain = json.dumps(source, ensure_ascii=False, separators=(',', ':')).encode()
        self.assertLessEqual(len(encoded), len(plain))
        return dictionary

    def test_quoted_unicode_and_embedded_separators(self):
        caption = '横断山\n"田间路"\0' + '42\0\\🌄\u2028' + r'"\n\\'
        self.assertTrue(self.check_header([{caption: caption, 'text': 'a\\"b'}] * 9))

    def test_dictionary_savings_count_utf8_bytes_and_reference_width(self):
        self.assertFalse(self.check_header(['x'] * 10))
        self.assertTrue(self.check_header(['滇'] * 10))
        self.assertGreater(len(self.check_header([f'路口编号{n}' for n in range(124)] * 3)), 100)

    def test_omit_dictionary_for_small_headers(self):
        self.assertEqual(self.check_header({'line': ['a', 'a', '🔥', 'b', None, 3]}), [])


class VectorPackTest(unittest.TestCase):
    def test_paths_have_independent_origins_and_offsets(self):
        data = bytearray(b'rasters')
        records = [{'id': 4, 'coords': [[98, 31], [97.67232, 31.32767]]},
                   {'id': 5, 'coords': [[103.07120861, 31.407029], [103, 31.3]]}]
        result = pack_lines(records, data)
        self.assertEqual(result[0], {'id': 4, 'coords': {'$path': [7, 11, 2, 100000, 9800000, 3100000]}})
        self.assertEqual(result[1]['coords']['$path'], [11, 19, 4, 100000000, 10307120861, 3140702900])
        self.assertEqual(struct.unpack('<hhii', data[7:]), (-32768, 32767, -7120861, -10702900))

    def test_disconnected_paths(self):
        data = bytearray()
        result = pack_lines({'10': [[], [[98, 31]], [[99, 29], [99.32768, 29]]]}, data)
        self.assertEqual(result['10'][0], [])
        self.assertEqual(result['10'][1]['$path'][:2], [0, 0])
        self.assertEqual(result['10'][2]['$path'][:3], [0, 8, 4])
        self.assertEqual(struct.unpack('<ii', data), (32768, 0))

    def test_unrepresentable_lines_remain_json(self):
        precise = [[99, 30], [99.0000000001, 29.12345]]
        wide = [[99, 30], [103.000000001, 29.12345]]
        data = bytearray()
        result = pack_lines([precise, wide, [[103, 30], [103.1, 30]]], data)
        self.assertEqual(result[:2], [precise, wide])
        self.assertEqual(result[2]['$path'][:2], [0, 4])


if __name__ == '__main__':
    unittest.main()
