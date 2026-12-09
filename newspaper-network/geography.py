"""Deterministic newspaper geography. Never infer location from a title substring."""
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

HERE = Path(__file__).resolve().parent

def normalize(value):
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())

def identifiers(url):
    try:
        u = urlsplit(url or "")
        host = u.hostname or ""
        if host == "virginiachronicle.com" or host.endswith(".virginiachronicle.com"):
            value = parse_qs(u.query).get("d", [""])[0]
            match = re.match(r"^([A-Za-z]+)\d{8}", value)
            if match:
                yield ("vc", match.group(1).upper())
        match = re.search(r"/(?:resource|item|lccn)/(sn\d{8})(?:/|$)", u.path, re.I)
        if match and (host == "loc.gov" or host.endswith(".loc.gov") or host.endswith(".sc.edu")):
            yield ("lccn", match.group(1).lower())
    except ValueError:
        return

class Geography:
    def __init__(self, directory=HERE):
        directory = Path(directory)
        def read(name):
            return json.loads((directory / name).read_text(encoding="utf-8"))
        self.papers = {}
        self.aliases = defaultdict(set)
        self.catalog = defaultdict(set)
        self.places = read("publication-places.json")["places"]
        self.overrides = read("article-geography-overrides.json")
        for p in read("newspaper-authority.json")["publications"]:
            pid = p["id"]
            if pid in self.papers:
                raise ValueError("Duplicate publication ID: " + pid)
            self.papers[pid] = p
            if p["place_id"] is not None and p["place_id"] not in self.places:
                raise ValueError("Unknown place: " + p["place_id"])
            for alias in p["aliases"] + [p["canonical_title"]]:
                self.aliases[normalize(alias)].add(pid)
            for field, kind in (("virginia_chronicle_ids", "vc"), ("lccn", "lccn")):
                for value in p[field]:
                    self.catalog[(kind, value)].add(pid)

    def resolve(self, article):
        """Use reviewed override, primary catalog ID, or exact alias; conflicts abstain."""
        raw = article["pub"]
        override = self.overrides.get(article["id"])
        alias = self.aliases.get(normalize(raw), set())
        known = [self.catalog[i] for i in identifiers(article.get("link", "")) if i in self.catalog]
        candidates = set.intersection(*known) if known else alias
        method = "catalog_identifier" if known else "exact_alias"
        if override:
            candidates = {override["publication_id"]}
            method = "article_override"
        elif known and alias:
            candidates = candidates & alias
        result = {"publication_raw": raw, "geography_method": method}
        if not candidates:
            result["geography_status"] = "conflicting" if known else "unresolved"
            return result
        if len(candidates) != 1:
            result["geography_status"] = "conflicting"
            result["geography_candidates"] = sorted(candidates)
            return result
        pid = next(iter(candidates))
        p = self.papers[pid]
        result.update(publication_id=pid, canonical_publication=p["canonical_title"],
                      geography_status=p["verification_status"], geography_authority=p["authority_urls"])
        if override:
            for key in ("reprinted_from_id", "quoted_from_id", "note"):
                if key in override:
                    result["geography_note" if key == "note" else key] = override[key]
        year = article.get("date", "")[:4]
        if year.isdigit():
            year = int(year)
            if ((p.get("publication_start") is not None and year < p["publication_start"]) or
                (p.get("publication_end") is not None and year > p["publication_end"])):
                result["geography_status"] = "conflicting"
                return result
        if p["place_id"] is None:
            return result
        if p["verification_status"] == "provisional":
            result["candidate_place_id"] = p["place_id"]
            return result
        place = self.places[p["place_id"]]
        result.update(publication_place_id=p["place_id"], publication_city=place["city"],
                      publication_state=place["state"], coordinate_precision=place["coordinate_precision"])
        if place["state"] == "VA":
            result["pl"] = p["place_id"]
        else:
            result["far"] = place["city"] + ", " + place["state"]
        return result

    def apply(self, article, mapped_places):
        article.update(self.resolve(article))
        if "pl" in article:
            p = self.places[article["pl"]]
            mapped_places[article["pl"]] = {"xy": p["xy"], "n": p["city"],
                                            "coordinate_precision": p["coordinate_precision"],
                                            "map_area": p["map_area"]}

def audit(articles, episodes, geo):
    from collections import Counter
    counts = Counter(a["geography_status"] for a in articles)
    unmapped = [{"id": a["id"], "publication": a["pub"], "date": a["date"],
                 "status": a["geography_status"], "link": a["link"],
                 **({"candidate_place_id": a["candidate_place_id"]} if "candidate_place_id" in a else {})}
                for a in articles if not a.get("pl") and not a.get("far")]
    leads = sorted({label for e in episodes for label in e["leads"]
                    if len(geo.aliases.get(normalize(label), set())) != 1})
    return {"article_count": len(articles), "episode_count": len(episodes),
            "mapped_virginia": sum("pl" in a for a in articles),
            "outside_virginia": sum("far" in a for a in articles),
            "unassigned": len(unmapped), "status_counts": dict(sorted(counts.items())),
            "unassigned_articles": unmapped, "unmatched_or_ambiguous_lead_labels": leads}
