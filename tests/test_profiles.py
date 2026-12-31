import unittest

from build import attach_chef_reviews, attach_food_network, attach_profiles, read, validate_dining_groups


class ProfileTests(unittest.TestCase):
    def setUp(self):
        self.chef = dict(id="a", tags=[])
        self.result = dict(chef_id="a", show="24 in 24", season="3", result="winner",
                           source="https://example.org/")
        self.account = dict(chef_id="a", handle="test_chef.2", reviewed_on="2026-12-30")

    def attach(self, results=(), social=()):
        attach_profiles([self.chef], results, social, "2026-12-30")

    def test_both_placements_across_seasons(self):
        self.attach([dict(self.result, season="2", result="runner-up"), self.result])
        self.assertEqual(self.chef["tags"], ["24 in 24 runner-up", "24 in 24 winner"])
        self.assertEqual([r["season"] for r in self.chef["results"]], [2, 3])

    def test_cannot_win_and_place_second_in_same_final(self):
        with self.assertRaises(ValueError):
            self.attach([self.result, dict(self.result, result="runner-up")])

    def test_distinguish_shared_runner_up_from_duplicate_winner(self):
        people = [self.chef, dict(id="b", tags=[])]
        rows = [self.result, dict(self.result, chef_id="b")]
        with self.assertRaises(ValueError):
            attach_profiles(people, rows, [], "2026-12-30")
        for chef in people:
            chef.pop("results", None)
            chef["tags"] = []
        attach_profiles(people, [dict(r, result="runner-up") for r in rows], [], "2026-12-30")
        self.assertTrue(all(c["tags"] == ["24 in 24 runner-up"] for c in people))

    def test_masterchef_champions(self):
        rows = [r for r in read("results") if r["show"] == "MasterChef"]
        for number in range(1, 17):
            final = [r for r in rows if int(r["season"]) == number]
            self.assertEqual(len(final), 2 if number == 15 else 1)
            self.assertTrue(all(r["result"] == "winner" and r["source"] for r in final))
        self.assertEqual({r["chef_id"] for r in rows if r["season"] == "15"},
                         {"jessica-bosworth", "jesse-rosenwald"})

    def test_duo_exception_is_limited_to_masterchef_15(self):
        for show, season, limit in [("MasterChef", "15", 2), ("MasterChef", "14", 1), ("Top Chef", "15", 1)]:
            people = [dict(id=k, tags=[]) for k in "abc"]
            rows = [dict(self.result, chef_id=p["id"], show=show, season=season) for p in people]
            with self.assertRaisesRegex(ValueError, "Multiple winners"):
                attach_profiles(people, rows[:limit + 1], [], "2026-12-31")
        with self.assertRaises(ValueError):
            self.attach([dict(self.result, show="MasterChef", result="runner-up")])

    def test_network_credit_is_separate_from_a_win(self):
        credit = dict(chef_id="a", show="Chopped", source="https://www.foodnetwork.com/shows/chopped")
        attach_food_network([self.chef], [credit])
        self.assertEqual(self.chef["tags"], ["Food Network"])
        self.assertNotIn("results", self.chef)
        for rows in [[credit, credit], [dict(credit, chef_id="missing")],
                     [dict(credit, show="")], [dict(credit, source="https://example.org/")]]:
            with self.assertRaises(ValueError):
                attach_food_network([self.chef], rows)

    def test_24_in_24_final_pairs(self):
        results = {(r["season"], r["result"]): r["chef_id"] for r in read("results")
                   if r["show"] == "24 in 24"}
        for season, winner, second in [("1","marcel","carlos"), ("2","jonathon","bryan"),
                                       ("3","lee-anne","alex-stupak")]:
            self.assertEqual(results[season, "winner"], winner)
            self.assertEqual(results[season, "runner-up"], second)

    def test_champion_seasons(self):
        for show, seasons in [("Hell’s Kitchen", 24), ("Top Chef Masters", 5)]:
            results = [r for r in read("results") if r["show"] == show]
            self.assertTrue(all(r["result"] == "winner" and r["source"] for r in results))
            winners = {int(r["season"]): r["chef_id"] for r in results}
            self.assertTrue(set(range(1, seasons + 1)) <= winners.keys())
            if show == "Top Chef Masters":
                self.assertEqual([winners[n] for n in range(1, 6)],
                                 ["rick-bayless", "marcus", "floyd-cardoz", "chris-cosentino", "douglas-keane"])
            else:
                self.assertEqual(winners[24], "ellie-parker")
            with self.subTest(show=show), self.assertRaises(ValueError):
                self.attach([dict(self.result, show=show, result="runner-up")])

    def test_memorial_history_is_not_a_dining_suggestion(self):
        from datetime import date
        from research import Review

        review = Review(date(2026, 12, 30))
        review.prepare()
        self.assertFalse(any(kind == "Find venue" and name == "Floyd Cardoz"
                             for kind, name, url in review.tasks))
        self.assertEqual([a["status"] for a in read("affiliations") if a["chef_id"] == "floyd-cardoz"],
                         ["former"])

    def test_dining_notes_require_a_source_and_review(self):
        row = dict(chef_id="a", source="https://example.com/menu", reviewed_on="2026-12-30")
        chef = dict(id="a", note="Guest chef only.")
        for change in [dict(source="http://example.com"), dict(chef_id="b"), dict(reviewed_on="2027-01-01")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                attach_chef_reviews([chef], [dict(row, **change)], "2026-12-30")
        with self.assertRaises(ValueError):
            attach_chef_reviews([dict(chef, note="")], [row], "2026-12-30")
        with self.assertRaises(ValueError):
            attach_chef_reviews([chef], [row, row], "2026-12-30")
        attach_chef_reviews([chef], [row], "2026-12-30")
        self.assertEqual(chef["review"]["source"], row["source"])

    def test_dining_actions_require_a_label_and_secure_url(self):
        chef = dict(id="a", note="Private dinners.")
        row = dict(chef_id="a", source="https://example.com/", reviewed_on="2026-12-30",
                   action="Ask about dinners", action_url="https://example.com/contact")
        for change in [dict(action=" "), dict(action_url=""), dict(action_url="javascript:void(0)"),
                       dict(action_url="https://chef@example.com/")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                attach_chef_reviews([chef], [dict(row, **change)], "2026-12-30")
        attach_chef_reviews([chef], [row], "2026-12-30")
        self.assertEqual(chef["review"]["action_url"], row["action_url"])

    def test_dining_groups_only_cover_chefs_without_a_listed_kitchen(self):
        listed = [dict(chef_id="a", status="listed")]
        planned = [dict(chef_id="a", status="planned")]
        chef = dict(id="a", review=dict(dining_group="upcoming"))
        validate_dining_groups([chef], planned)
        validate_dining_groups([dict(id="a")], listed)
        validate_dining_groups([dict(id="a", memorial=True)], [])
        for person, rows in [(chef, listed), (chef, []), (dict(chef, memorial=True), planned),
                             (dict(id="a"), []), (dict(id="a", review=dict(dining_group="typo")), []),
                             (dict(id="a", review=dict(dining_group="private")), planned)]:
            with self.subTest(person=person, rows=rows), self.assertRaises(ValueError):
                validate_dining_groups([person], rows)

    def test_instagram_profiles(self):
        self.attach(social=[self.account])
        self.assertEqual(self.chef["instagram"], "test_chef.2")
        for handle in ("", "x/../", "@chef", "one..two", "a?b", "a" * 31):
            with self.subTest(handle=handle), self.assertRaises(ValueError):
                self.attach(social=[dict(self.account, handle=handle)])
        with self.assertRaises(ValueError):
            self.attach(social=[self.account, self.account])
