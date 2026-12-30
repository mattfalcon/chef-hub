import unittest

from build import validate_portrait_license


class PortraitLicenseTests(unittest.TestCase):
    def check_photo(self, label, path):
        validate_portrait_license({
            "source": "https://example.org/photo",
            "license": label,
            "license_url": "https://creativecommons.org/licenses/" + path,
        })

    def test_commercial_licenses(self):
        self.check_photo("CC BY-SA 2.0", "by-sa/2.0/")
        self.check_photo("CC BY-ND 2.0", "by-nd/2.0")

    def test_reject_noncommercial_unknown_and_mismatched(self):
        for label, path in [
            ("CC BY-NC 2.0", "by-nc/2.0/"),
            ("CC BY 2.0", "by-nc/2.0/"),
            ("CC BY 2.0", "by-sa/2.0/"),
            ("CC BY 2.0", "by/4.0/"),
            ("Unknown", "by/2.0/"),
        ]:
            with self.subTest(label=label, path=path), self.assertRaises(ValueError):
                self.check_photo(label, path)
