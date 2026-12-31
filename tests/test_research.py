from datetime import date
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from research import Review, DINING_TASKS, FEEDS, crawl_host, normalize, public_only
from build import DINING_GROUPS, read


class ResearchTests(unittest.TestCase):
    def setUp(self):
        self.review = Review(date(2026, 12, 29))
        self.url = "https://example.org/"
        self.review.sources[self.url].add("Test kitchen")

    def kinds(self):
        return [row["kind"] for row in self.review.tasks.values()]

    def test_host_watch_checks_full_names_without_promoting_a_venue(self):
        self.review.prepare()
        watched = {r["chef_id"] for r in read("chef_reviews") if r["dining_group"] in {"unresolved", "hiatus"}}
        for row in read("chef_watch"):
            if row["chef_id"] in watched:
                names = self.review.chef_watches[row["source"]][row["chef_id"]]
                self.assertIn(normalize(self.review.chefs[row["chef_id"]]["name"]), names)
                if row["alternate_name"]:
                    self.assertIn(normalize(row["alternate_name"]), names)
        for url, watches in self.review.chef_watches.items():
            self.assertIn(url, self.review.sources)
            for key, names in watches.items():
                for name in names:
                    with self.subTest(url=url, name=name):
                        self.review.tasks.clear()
                        self.review.inspect(url, f"Last day of service for {name.upper().replace(' ', '-')} at an old pop-up.")
                        self.assertIn("Check chef mention", self.kinds())
                        task = self.review.tasks[("Check chef mention", self.review.chefs[key]["name"], url)]
                        self.assertEqual(task["priority"], 2)
                        if url not in self.review.source_venues:
                            self.assertNotIn("Possible closure", self.kinds())

    def test_host_watch_ignores_partial_names_and_hidden_text(self):
        self.review.chef_watches[self.url]["test"] = {"kim ryan"}
        self.review.inspect(self.url, "<script>Kim Ryan</script>Chef Kim Ryans hosts a dinner with chef Ryan.")
        self.assertNotIn("Check chef mention", self.kinds())
        self.review.inspect(self.url, "Performing security verification for Kim Ryan's event.")
        self.assertEqual(self.kinds(), ["Source unavailable"])

    def test_host_watch_stops_when_a_chef_leaves_watched_groups(self):
        rows = read("chef_reviews")
        for row in rows:
            if row["dining_group"] in {"unresolved", "hiatus"}:
                row["dining_group"] = "private"
        with patch("research.read", side_effect=lambda name: rows if name == "chef_reviews" else read(name)):
            self.review.prepare()
        self.assertFalse(self.review.chef_watches)

    def test_closure_but_not_hours(self):
        self.review.inspect(self.url, "<p>Open for dinner on weekdays. Closed for the holidays.</p>")
        self.assertEqual(self.kinds(), [])
        self.review.inspect(self.url, "<p>Our Austin cocktail lounge is now permanently closed.</p>")
        self.assertEqual(self.kinds(), ["Possible closure"])

    def test_blocked_source_does_not_imply_closure(self):
        self.review.inspect(self.url, None, "HTTP Error 403")
        self.review.inspect(self.url, "Just a moment... verify that you are human before proceeding")
        self.assertEqual(self.kinds(), ["Source unavailable"])
        self.assertEqual(self.review.reached, 0)

    def test_new_venue_and_escaped_html(self):
        self.review.directory_pages.add(self.url)
        self.review.inspect(self.url, """
          <h1>Welcome to our restaurants in New Orleans.</h1>
          <script type="application/ld+json">{"@graph":[
            {"@type":"Restaurant","name":"Jūn"},
            {"@type":"Restaurant","name":"The <script> Kitchen"}
          ]}</script>""")
        self.assertEqual(self.kinds(), ["Possible new venue"])
        with tempfile.TemporaryDirectory() as folder:
            self.review.write(Path(folder))
            self.assertIn("&lt;script&gt;", (Path(folder)/"review.html").read_text())

    def test_atom_and_rss(self):
        self.review.news(FEEDS["Houston"], """
          <feed xmlns="http://www.w3.org/2005/Atom">
          <entry><title>A new restaurant opens</title><link href="/opening"/></entry>
          <entry><title>Chef news</title><link href="/kim"/><summary>Beverly Kim joins the team</summary></entry>
          <entry><title>Hugo Ortega opens a cafe</title><link href="javascript:alert(1)"/></entry>
          </feed>""")
        self.review.news(FEEDS["National"], """
          <rss><channel><item><title>Matt Peters returns to Austin</title>
          <link>https://example.org/matt</link></item></channel></rss>""")
        self.assertEqual({r["subject"] for r in self.review.tasks.values()},
                         {"Houston", "Beverly Kim", "Matt Peters"})

    def test_branch_names_and_address_changes(self):
        self.review.source_venues[self.url].add("arlo")
        item = {"name": "Arlo Grey by Kristen Kish", "address": {"streetAddress": "111 E Cesar Chavez"}}
        self.review.candidate(item, self.url, "Austin")
        self.review.candidate({"name": "Los Angeles"}, self.url, "Austin")
        self.assertEqual(self.kinds(), [])
        item["address"]["streetAddress"] = "321 Other St"
        self.review.candidate(item, self.url, "Austin")
        self.assertEqual(self.kinds(), ["Check branch or move"])

    def test_event_leads_are_separate_from_restaurants(self):
        self.review.inspect(self.url, """
          <p>Join us for upcoming special events at this test kitchen.</p>
          <script type="application/ld+json">{"@graph":[
            {"@type":"Event","name":"Old dinner","startDate":"2026-10-15"},
            {"@type":"Event","name":"Dinner","startDate":"2027-01-15","eventStatus":"EventCancelled"},
            {"@type":"FoodEvent","name":"Pop-up","startDate":"2027-01-15T19:00:00-06:00"}
          ]}</script>""")
        self.assertEqual(self.kinds(), ["Event lead"])
        self.review.news(FEEDS["Houston"], """
          <rss><channel><item><title>Henry Lu hosts a pop-up</title>
          <link>https://example.org/pop</link></item></channel></rss>""")
        self.assertEqual(self.kinds(), ["Event lead", "Event lead"])

    def test_event_warning_requires_review(self):
        self.review.events[self.url] = [{"date": "2027-01-15", "title": title}
                                        for title in ("Lunch", "Dinner")]
        self.review.inspect(self.url, "Our January dinner has been rescheduled. Please check back soon.")
        self.assertEqual(self.kinds(), ["Check event change"] * 2)
        self.assertEqual({t["subject"] for t in self.review.tasks.values()}, {"Lunch", "Dinner"})

    def test_conflicting_sources_stay_separate(self):
        self.review.prepare()
        self.review.inspect("https://chefmattpeters.com/", "Prélude is a cocktail lounge in Austin.")
        self.review.inspect("https://austin.eater.com/venue/104834/prelude-austin",
                            "Prélude in Austin. This restaurant is permanently closed.")
        self.assertIn("Possible closure", self.kinds())
        self.assertTrue(any(row["subject"] == "Matt Peters" and row["kind"] == "Check appearances"
                            and "Bocuse" in row["detail"] for row in self.review.tasks.values()))

    def test_follow_up_keeps_source_and_context(self):
        self.review = Review(date(2026, 12, 30))
        self.review.prepare()
        self.assertEqual(DINING_TASKS.keys(), DINING_GROUPS.keys())
        kinds = {kind for kind, _ in DINING_TASKS.values()}
        tasks = [r for r in self.review.tasks.values() if r["kind"] in kinds]
        queue = {r["subject"]: r for r in tasks}
        self.assertEqual(len(tasks), len(queue))
        expected = {self.review.chefs[r["chef_id"]]["name"]: DINING_TASKS[r["dining_group"]][0]
                    for r in read("chef_reviews") if r["dining_group"]}
        self.assertEqual({name: item["kind"] for name, item in queue.items()}, expected)
        self.assertNotIn("Paul Niedermann", queue)
        self.assertNotIn("Ariel Contreras-Fox", queue)
        self.assertIn("Central Hotel", queue["Geoffrey Zakarian"]["detail"])
        self.assertIn("tampamagazines.com", queue["Geoffrey Zakarian"]["source"])
        self.assertEqual(queue["Christina Machamer"]["kind"], "Check private dining")
        self.assertEqual(queue["Tristen Epps"]["kind"], "Check opening")
        self.assertEqual(queue["Cara Stadler"]["kind"], "Check for return")
        self.assertEqual(queue["Mei Lin"]["kind"], "Check appearances")
        self.assertIn("Christina Machamer", self.review.sources["https://clandestinetable.com/contact"])

    def test_roundup_does_not_transfer_unrelated_closure_or_ownership(self):
        url = "https://nola.eater.com/maps/restaurant-roundup"
        self.review.sources[url].add("Emeril Lagasse / The Café by Emeril")
        self.review.inspect(url, """
            <p>The Café by Emeril opens. Elsewhere, Upperline closed for good in 2021.</p>
            <script type="application/ld+json">[{"@type":"Restaurant","name":"Upperline"},
            {"@type":"Restaurant","name":"Another Business"}]</script>""")
        self.assertEqual(self.kinds(), [])
        self.assertEqual(self.review.reached, 1)

    def test_shared_site_does_not_flag_an_existing_sibling_branch(self):
        self.review.source_venues[self.url].add("barbuto")
        self.review.candidate({"name":"Barbuto Brooklyn", "address":{
            "streetAddress":"60 Furman", "addressLocality":"Brooklyn"}}, self.url, "Barbuto")
        self.assertEqual(self.kinds(), [])

    def test_staleness(self):
        self.review.age({"reviewed_on":"2026-10-01", "source":self.url}, "Fresh", "Address")
        self.review.age({"reviewed_on":"2026-09-30", "source":self.url}, "Due", "Address")
        self.review.age({"reviewed_on":"", "source":self.url}, "Missing", "Address")
        self.assertEqual([r["subject"] for r in self.review.tasks.values()], ["Due", "Missing"])

    def test_robots_and_public_sources(self):
        with patch("research.fetch", return_value="User-agent: *\nDisallow: /") as fetch:
            self.assertIsNone(list(crawl_host([self.url]))[0][1])
            self.assertEqual(fetch.call_count, 1)
        for url in ("http://example.org", "file:///etc/hosts", "https://127.0.0.1/"):
            with self.assertRaises(ValueError):
                public_only(url)
