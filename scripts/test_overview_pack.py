"""Exercise the lossless path format independently of real map extents."""
import struct
import unittest

if __package__:
    from .overview_pack import pack_lines
else:
    from overview_pack import pack_lines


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
