from datetime import date
from unittest import TestCase

from build import attach_reservations
from research import Review


class ReservationTests(TestCase):
    def setUp(self):
        self.venues = [{"id": "jun"}, {"id": "other"}]
        self.rows = [{"venue_id": key, "status": "listed"} for key in ("jun", "other")]
        self.booking = dict(venue_id="jun", provider="OpenTable", reviewed_on="2026-12-30",
                            url="https://www.opentable.com/restaurant/profile/1250380",
                            source="https://www.junbykin.com/")

    def attach(self, *changes):
        attach_reservations(self.venues, self.rows, [dict(self.booking, **r) for r in changes], "2026-12-30")

    def test_optional_branch_record(self):
        self.attach({})
        self.assertEqual(self.venues[0]["reservation"]["url"], self.booking["url"])
        self.assertNotIn("reservation", self.venues[1])

    def test_spoton_uses_only_the_branch_booking_page(self):
        url = "https://reserve.spoton.com/restaurant/76075"
        self.attach(dict(provider="SpotOn", url=url))
        self.assertEqual(self.venues[0]["reservation"]["url"], url)
        for invalid in (url + "/checkout", url + "?source=pop_up", url.replace("76075", "search"),
                        url.replace("reserve.", "www."), url.replace("restaurant/", "")):
            with self.subTest(url=invalid), self.assertRaises(ValueError):
                self.attach(dict(provider="SpotOn", url=invalid))

    def test_toast_tables_requires_a_branch_and_time_picker(self):
        url = "https://tables.toasttab.com/restaurants/27374f46-767b-4591-b7d5-00867fd217e4/findTime"
        self.attach(dict(provider="Toast Tables", url=url))
        self.assertEqual(self.venues[0]["reservation"]["url"], url)
        for invalid in (url.replace("tables.", "order."), url.replace("findTime", "checkout"),
                        url.replace("27374f46", "search"), url + "?partySize=2"):
            with self.subTest(url=invalid), self.assertRaises(ValueError):
                self.attach(dict(provider="Toast Tables", url=invalid))

    def test_invalid_and_personalized_urls(self):
        for row in [dict(venue_id="missing"), dict(provider="Resy"), dict(source="http://example.org/"),
                    dict(reviewed_on="2027-01-01"), dict(url="https://www.opentable.com/"),
                    dict(url="https://www.opentable.com.example.org/r/jun"),
                    dict(url=self.booking["url"] + "?date=2027-01-01&seats=4"),
                    dict(url="https://www.opentable.com/booking/experiences-availability"),
                    dict(provider="Restaurant", url="https://other.example/reservations")]:
            with self.subTest(row=row), self.assertRaises(ValueError):
                self.attach(row)

    def test_reject_duplicate_or_past_affiliations(self):
        with self.assertRaises(ValueError):
            self.attach({}, {})
        with self.assertRaises(ValueError):
            self.attach({}, dict(venue_id="other"))
        for status in ("planned", "review", "former"):
            self.rows[0]["status"] = status
            with self.assertRaises(ValueError):
                self.attach({})

    def test_review_does_not_assume_closure(self):
        review = Review(date(2027, 4, 1))
        review.prepare()
        url = self.booking["url"]
        self.assertIn(url, review.booking_pages)
        review.inspect(url, "This restaurant is not available on OpenTable anymore.")
        kinds = {item["kind"] for item in review.tasks.values() if item["source"] == url}
        self.assertIn("Check reservation link", kinds)
        self.assertNotIn("Possible closure", kinds)
        self.assertTrue(any(t["kind"] == "Reservation link due" and "Jūn" in t["subject"]
                            for t in review.tasks.values()))
