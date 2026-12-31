from unittest import TestCase
from unittest.mock import patch

from build import updates


class CalendarTests(TestCase):
    def build(self, *rows):
        source = dict(title="Lunch", chef_ids="chef", date="2027-01-28", timezone="America/Boise",
                      location="Ketchum, ID", destination="Sun Valley area, ID", kind="Lunch",
                      start_time="11:30", source="https://example.org/", access="")
        with patch("build.read", return_value=[{"id": str(i), **source, **row} for i, row in enumerate(rows)]):
            return updates("events", {"chef"}, "2026-12-30")

    def test_local_times_and_unknown_times(self):
        entries = self.build(dict(title="Dinner", start_time="18:30"),
                             dict(title="Tasting", start_time=""), {})
        self.assertEqual([e["title"] for e in entries], ["Lunch", "Dinner", "Tasting"])

    def test_trip_identity_and_calendar_time(self):
        winter, summer = self.build(dict(date="2027-01-03"), dict(date="2027-07-03"))
        self.assertEqual(winter["start_utc"], "20270103T183000Z")
        self.assertEqual(summer["start_utc"], "20270703T173000Z")
        for bad in ("", "invalid.id", "invalid,id"):
            with self.assertRaises(ValueError):
                self.build(dict(id=bad))
        with self.assertRaises(ValueError):
            self.build(dict(id="one"), dict(id="one", title="Another event"))

    def test_incomplete_schedule(self):
        for row in [dict(date=""), dict(date="2027-01"), dict(start_time="24:01"),
                    dict(start_time="7 pm"), dict(destination="  "), dict(kind="")]:
            with self.subTest(row=row), self.assertRaises(ValueError):
                self.build(row)
        for date in ("", "2027-01"):
            self.assertEqual(self.build(dict(date=date, start_time=""))[0]["date"], date)

    def test_past_appearances_are_dated_and_sorted_newest_first(self):
        rows = [
            dict(title="Demo", chef_ids="chef", date="2025-02-01", end_date="", location="London"),
            dict(title="Dinners", chef_ids="chef", date="2026-08-27", end_date="2026-08-28", location="Northport"),
        ]
        with patch("build.read", return_value=rows):
            history = updates("past_events", {"chef"}, "2026-12-31")
        self.assertEqual([e["title"] for e in history], ["Dinners", "Demo"])

    def test_past_appearances_exclude_live_or_uncertain_dates(self):
        for start, end in [("", ""), ("2026-08", ""), ("2026-12-31", ""),
                           ("2026-12-29", "2026-12-31"), ("2026-08-01", "2026-07-30")]:
            row = dict(title="Dinner", chef_ids="chef", date=start, end_date=end, location="London")
            with self.subTest(start=start, end=end), patch("build.read", return_value=[row]):
                with self.assertRaises(ValueError):
                    updates("past_events", {"chef"}, "2026-12-31")
