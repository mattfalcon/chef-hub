import unittest

from build import attach_profiles, read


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

    def test_24_in_24_final_pairs(self):
        results = {(r["season"], r["result"]): r["chef_id"] for r in read("results")
                   if r["show"] == "24 in 24"}
        for season, winner, second in [("1","marcel","carlos"), ("2","jonathon","bryan"),
                                       ("3","lee-anne","alex-stupak")]:
            self.assertEqual(results[season, "winner"], winner)
            self.assertEqual(results[season, "runner-up"], second)

    def test_instagram_profiles(self):
        self.attach(social=[self.account])
        self.assertEqual(self.chef["instagram"], "test_chef.2")
        for handle in ("", "x/../", "@chef", "one..two", "a?b", "a" * 31):
            with self.subTest(handle=handle), self.assertRaises(ValueError):
                self.attach(social=[dict(self.account, handle=handle)])
        with self.assertRaises(ValueError):
            self.attach(social=[self.account, self.account])
