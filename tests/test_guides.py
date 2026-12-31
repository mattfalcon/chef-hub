from datetime import date
from unittest import TestCase

from build import attach_guide_notes, attach_profiles, read
from research import Review


class GuideTests(TestCase):
    def test_only_reviewed_notes_for_listed_branches(self):
        venues = [{"id": "jun"}, {"id": "other"}]
        links = [{"venue_id": "jun", "status": "listed"}, {"venue_id": "other", "status": "former"}]
        note = dict(venue_id="jun", note="Share the oysters.", source="https://www.junbykin.com/menu",
                    reviewed_on="2026-12-30")
        for change in [dict(note=" "), dict(venue_id="other"), dict(venue_id="missing"),
                       dict(source="http://example.org"), dict(reviewed_on="2027-01-01")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                attach_guide_notes(venues, links, [dict(note, **change)], "2026-12-30")
        with self.assertRaises(ValueError):
            attach_guide_notes(venues, links, [note, note], "2026-12-30")
        attach_guide_notes(venues, links, [note], "2026-12-30")
        self.assertEqual(venues[0]["guide_note"]["note"], note["note"])

    def test_guide_review_due(self):
        review = Review(date(2027, 4, 1))
        review.prepare()
        self.assertTrue(any(t["kind"] == "Guide note due" and "Jūn" in t["subject"]
                            for t in review.tasks.values()))

    def test_guide_sources_join_monthly_checks(self):
        review = Review(date(2026, 12, 31))
        review.prepare()
        for row in read("guide_notes"):
            with self.subTest(venue=row["venue_id"]):
                self.assertIn(row["source"], review.sources)
                self.assertTrue(any(subject.endswith(" / Guide note")
                                    for subject in review.sources[row["source"]]))

    def test_championships_only(self):
        records = read("results")
        for show, chef, season in [("Chopped Champions", "madison", "2"),
                                   ("Chopped Champions", "adam-greenberg", "5"),
                                   ("The Final Table", "timothy", "1")]:
            self.assertTrue(any((r["show"], r["chef_id"], r["season"], r["result"]) ==
                                (show, chef, season, "winner") for r in records))
        for show, result in [("Chopped", "winner"), ("Chopped Champions", "runner-up"),
                             ("The Final Table", "runner-up")]:
            bad = dict(chef_id="a", show=show, season="1", result=result, source="https://example.org/")
            with self.subTest(row=bad), self.assertRaises(ValueError):
                attach_profiles([dict(id="a", tags=[])], [bad], [], "2026-12-30")
