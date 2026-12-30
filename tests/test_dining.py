from datetime import date
from unittest import TestCase

from build import attach_dining
from research import Review


class DiningTests(TestCase):
    def setUp(self):
        self.venues = [{"id": "jun"}, {"id": "old"}]
        self.links = [{"venue_id": "jun", "status": "listed"},
                      {"venue_id": "old", "status": "former"}]
        self.row = dict(venue_id="jun", cuisines="American|Asian", experiences="Small plates",
                        source="https://www.junbykin.com/", price_source="", price="$$$$",
                        reviewed_on="2026-12-30")

    def attach(self, *changes):
        rows = [dict(self.row, **change) for change in changes]
        attach_dining(self.venues, self.links, rows, "2026-12-30")

    def test_tags_and_unlisted_price(self):
        self.attach(dict(price=""))
        details = self.venues[0]["dining"]
        self.assertEqual(details["cuisines"], ["American", "Asian"])
        self.assertEqual(details["experiences"], ["Small plates"])
        self.assertEqual(details["price"], "")
        self.assertNotIn("dining", self.venues[1])

    def test_invalid_dining_details(self):
        for row in [dict(venue_id="missing"), dict(venue_id="old"), dict(cuisines=""),
                    dict(experiences="Brunch|brunch"), dict(cuisines="Italian|"),
                    dict(price="$$-$$$"), dict(price="$$$$$"), dict(source=""),
                    dict(price_source="http://example.org"), dict(reviewed_on="2027-01-01"),
                    dict(price="", price_source="https://example.org")]:
            with self.subTest(row=row), self.assertRaises(ValueError):
                self.attach(row)
        with self.assertRaises(ValueError):
            self.attach({}, {})

    def test_dining_review_due(self):
        review = Review(date(2027, 4, 1))
        review.prepare()
        self.assertTrue(any(t["kind"] == "Dining details due" and "Jūn" in t["subject"]
                            for t in review.tasks.values()))
