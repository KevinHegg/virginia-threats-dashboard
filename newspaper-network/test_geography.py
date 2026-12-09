"""Run from repository root: python3 -m unittest discover -s newspaper-network -p 'test_geography.py'."""
import json
import unittest
from pathlib import Path
from geography import Geography, audit

HERE = Path(__file__).resolve().parent

class GeographyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.geo = Geography()
        cls.data = json.loads((HERE / "data.json").read_text(encoding="utf-8"))
        cls.articles = {a["id"]: a for a in cls.data["articles"]}

    def resolve(self, pub, link="", date="1908-02-14", aid="test"):
        return self.geo.resolve({"id": aid, "pub": pub, "link": link, "date": date})

    def test_reprint_uses_publishing_town(self):
        a = self.articles["ART-3ac2a2b4b83b22d9"]
        g = self.geo.resolve(a)
        self.assertEqual(g["publication_city"], "Roanoke")
        self.assertEqual(self.geo.papers[g["reprinted_from_id"]]["canonical_title"], "Richmond Planet")
        self.assertEqual(g["geography_method"], "article_override")

    def test_identifier_resolves_unfamiliar_alias(self):
        g = self.resolve("Unknown display label", "https://virginiachronicle.com/?a=d&d=NEL19150626.1.1", "1915-06-26")
        self.assertEqual(g["publication_city"], "Richmond")
        self.assertEqual(g["geography_method"], "catalog_identifier")

    def test_conflicting_title_and_id(self):
        g = self.resolve("Alexandria Gazette", "https://virginiachronicle.com/?a=d&d=NEL19150626.1.1", "1915-06-26")
        self.assertEqual(g["geography_status"], "conflicting")
        self.assertNotIn("pl", g)

    def test_no_substring_fallback(self):
        g = self.resolve("Unidentified publication mentioning Richmond")
        self.assertEqual(g["geography_status"], "unresolved")
        self.assertNotIn("pl", g)

    def test_date_bounds(self):
        g = self.resolve("SNH", "https://virginiachronicle.com/?a=d&d=SNH19201017.1.1", "1920-10-17")
        self.assertEqual(g["geography_status"], "conflicting")
        self.assertNotIn("pl", g)

    def test_strasburg_distinct_from_woodstock(self):
        a = self.resolve("Strasburg News")
        b = self.resolve("Shenandoah Herald")
        self.assertNotEqual(a["pl"], b["pl"])
        self.assertEqual(a["publication_city"], "Strasburg")
        self.assertEqual(b["publication_city"], "Woodstock")

    def test_outside_virginia(self):
        g = self.resolve("Culver City Herald", date="1899-11-24")
        self.assertEqual(g["far"], "Culver, IN")
        self.assertNotIn("pl", g)

    def test_uncertain_candidates_not_mapped(self):
        for label in ("Gazette (GVB)", "WM (Virginia Chronicle pubid WM)", "Virginia Star"):
            with self.subTest(label=label):
                g = self.resolve(label, date="1904-12-01")
                self.assertNotIn("pl", g)
                self.assertNotIn("far", g)

    def test_generated_snapshot_matches_resolver(self):
        self.assertEqual(len(self.articles), len(self.data["articles"]))
        places = {}
        for a in self.data["articles"]:
            with self.subTest(id=a["id"]):
                fresh = {"id": a["id"], "pub": a["pub"], "date": a["date"], "link": a["link"]}
                self.geo.apply(fresh, places)
                for key, value in fresh.items():
                    self.assertEqual(a.get(key), value, key)
                for key in ("pl", "far", "candidate_place_id", "publication_place_id"):
                    self.assertEqual(key in a, key in fresh, key)
        self.assertEqual(self.data["places"], places)
        expected = json.loads((HERE / "geography-audit.json").read_text(encoding="utf-8"))
        self.assertEqual(expected, audit(self.data["articles"], self.data["episodes"], self.geo))

if __name__ == "__main__":
    unittest.main()
