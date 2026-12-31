import unittest

from build import validate_additional_portraits, validate_portrait_license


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

    def test_alternate_photo_requires_a_different_original(self):
        first = dict(url="https://img.example/330.jpg", source="https://example.org/photo")
        second = dict(url="https://img.example/500.jpg", source="https://example.org/other")
        validate_additional_portraits({"a": first}, {"a": second})
        for field in ("url", "source"):
            duplicate = {**second, field: first[field]}
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, "Duplicate profile photo"):
                validate_additional_portraits({"a": first}, {"a": duplicate})
        with self.assertRaisesRegex(ValueError, "needs a primary"):
            validate_additional_portraits({}, {"a": second})

    def test_galleries_preserve_order_and_check_all_originals(self):
        first, second, third = [dict(url=f"https://img.example/{i}.jpg", source=f"https://example.org/{i}")
                                for i in range(3)]
        primary = {"a": first}
        self.assertEqual(validate_additional_portraits(primary, {"a": second}), {"a": [second]})
        self.assertEqual(validate_additional_portraits(primary, {"a": [second, third]}), {"a": [second, third]})
        for bad in ([], [second, first], [second, dict(third, source=second["source"])],
                    [second, dict(third, url=second["url"])], [second, None]):
            with self.subTest(gallery=bad), self.assertRaises(ValueError):
                validate_additional_portraits(primary, {"a": bad})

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
