from pathlib import Path
import unittest
from scripts.privacy.photo_guard import check, check_webp


class PhotoPrivacy(unittest.TestCase):
    def setUp(self):
        self.name = 'assets/images/dance/sumedhaa-bharatanatyam.webp'
        self.photo = Path(self.name).read_bytes()

    def test_site_photo(self):
        check(self.name, self.photo, False)
        self.assertLessEqual(max(check_webp(self.photo)), 1600)

    def test_renamed_original(self):
        with self.assertRaises(ValueError):
            check('notes.txt', b'\xff\xd8\xff\xe1Exif', False)

    def test_unapproved_path(self):
        with self.assertRaises(ValueError):
            check('static/photos/raw.webp', self.photo, False)

    def test_metadata(self):
        for chunk in (b'EXIF', b'XMP ', b'ICCP'):
            data = bytearray(self.photo + chunk + b'\x02\0\0\0xx')
            data[4:8] = (len(data)-8).to_bytes(4, 'little')
            with self.assertRaises(ValueError):
                check_webp(data)

    def test_oversize(self):
        data = bytearray(self.photo)
        offset = data.index(b'VP8 ') + 14
        data[offset:offset+2] = (1800).to_bytes(2, 'little')
        with self.assertRaises(ValueError):
            check_webp(data)

    def test_finder_metadata(self):
        with self.assertRaises(ValueError):
            check('photos/.DS_Store', b'', True)


if __name__ == '__main__':
    unittest.main()
