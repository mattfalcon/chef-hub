"""Build a review queue from the directory and public sources. Never update the directory."""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from html import escape
from html.parser import HTMLParser
import ipaddress
import json
from pathlib import Path
import re
import socket
import time
import unicodedata
from urllib.error import HTTPError
from urllib.parse import urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree

from build import DINING_GROUPS, ROOT, read

DINING_TASKS = {
    "lessons": ("Check cooking lessons", "Verify lesson links and look for public appearances or new restaurants."),
    "private": ("Check private dining", "Verify inquiries, membership and guest access."),
    "upcoming": ("Check opening", "Confirm an opening date, address and public service."),
    "events": ("Check appearances", "Confirm the next public date or a permanent kitchen."),
    "hiatus": ("Check for return", "Look for an announced return to restaurant work or a public appearance."),
    "unresolved": ("Find venue", "Look for a current restaurant or another way to dine."),
}

FEEDS = {
    "Houston": "https://houston.eater.com/rss/index.xml",
    "New Orleans": "https://nola.eater.com/rss/index.xml",
    "Austin": "https://austin.eater.com/rss/index.xml",
    "Chicago": "https://chicago.eater.com/rss/index.xml",
    "National": "https://www.eater.com/rss/index.xml",
}
AGENT = "ChefHubResearch/0.1 (+https://github.com/mattfalcon/chef-hub)"
CLOSURE = re.compile(r"\b(permanently closed|closed permanently|closing (our|its|their) doors|"
                     r"final (night of )?service|last day of service|clos(es|ing|ed) for good)\b", re.I)
CHANGE = re.compile(r"\b(open(s|ing|ed)?|debuts?|clos(es|ing|ed)|new restaurant|leav(es|ing)|"
                    r"depart(s|ure)|return(s|ing)|expan(ds|sion)|takes over|moves?)\b", re.I)
APPEARANCE = re.compile(r"\b(pop[- ]?ups?|guest chef|chef takeover|collaboration dinner|"
                        r"one[- ]night[- ]only|cooking class|food (and |& )?wine festival)\b", re.I)
CHALLENGE = re.compile(r"just a moment\.\.\.|verify (that )?you are (?:a )?human|access denied|checking your browser|"
                       r"performing security verification", re.I)


def normalize(value):
    value = unicodedata.normalize("NFKD", value.casefold()).encode("ascii", "ignore").decode()
    return " ".join(re.findall(r"[a-z0-9]+", value))


def web_url(url):
    u = urlsplit(url)
    return u.scheme == "https" and u.hostname and not u.username and u.port in (None, 443)


def public_only(url):
    if not web_url(url):
        raise ValueError("Expected a public HTTPS URL")
    for result in socket.getaddrinfo(urlsplit(url).hostname, 443):
        if not ipaddress.ip_address(result[4][0]).is_global:
            raise ValueError("Non-public destination")


class Redirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        public_only(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url):
    public_only(url)
    request = Request(url, headers={"User-Agent": AGENT, "Accept": "text/html,application/xml,*/*;q=0.5"})
    with build_opener(Redirects()).open(request, timeout=9) as response:
        data = response.read(4_000_001)
        if len(data) > 4_000_000:
            raise ValueError("Page exceeds size limit")
        return data.decode(response.headers.get_content_charset() or "utf-8", errors="replace")


def crawl_host(urls):
    """One request at a time per host. Do not retry or work around blocked pages."""
    robots = RobotFileParser()
    try:
        try:
            rules = fetch(urljoin(urls[0], "/robots.txt"))
        except HTTPError as exc:
            if exc.code not in (404, 410):
                raise
            rules = ""
        robots.parse(rules.splitlines())
    except Exception as exc:
        for url in urls:
            yield url, None, f"Could not check robots.txt ({str(exc)[:90]})"
        return
    delay = max(1, robots.crawl_delay(AGENT) or 0)
    paused = False
    for url in urls:
        if paused or delay > 15 or not robots.can_fetch(AGENT, url):
            yield url, None, "Skipped by crawl policy or rate limit"
            continue
        time.sleep(delay)
        try:
            yield url, fetch(url), None
        except Exception as exc:
            paused = isinstance(exc, HTTPError) and exc.code == 429
            yield url, None, str(exc)[:140]


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.schemas = []
        self.mode = None

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self.mode = "schema" if dict(attrs).get("type") == "application/ld+json" else "skip"

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript"):
            self.mode = None

    def handle_data(self, text):
        if self.mode == "schema":
            try:
                self.schemas.append(json.loads(text))
            except ValueError:
                pass
        elif not self.mode:
            self.parts.append(text)

    @property
    def text(self):
        return " ".join(" ".join(self.parts).split())


def named_items(data, types):
    if isinstance(data, list):
        for item in data:
            yield from named_items(item, types)
    elif isinstance(data, dict):
        if data.get("@type") in types:
            if isinstance(data.get("name"), str) and data["name"].strip():
                yield data
        for item in data.values():
            yield from named_items(item, types)


def feed_items(raw, url):
    if re.search(r"<!DOCTYPE|<!ENTITY", raw, re.I):
        raise ValueError("External XML declarations unsupported")
    root = ElementTree.fromstring(raw)
    if root.tag.split("}")[-1] not in ("rss", "feed"):
        raise ValueError("Expected RSS or Atom")
    for item in root.findall(".//{*}entry") + root.findall(".//{*}item"):
        link = item.find("{*}link")
        if link is None:
            continue
        href = urljoin(url, link.get("href") or link.text or "")
        if not web_url(href):
            continue
        title = item.findtext("{*}title", "")
        page = Page()
        page.feed(" ".join(item.findtext("{*}" + tag, "") for tag in ("summary", "description", "content")))
        yield title, page.text, href


class Review:
    def __init__(self, today):
        self.today = today
        self.tasks = {}
        self.sources = defaultdict(set)
        self.chefs = {r["id"]: r for r in read("chefs")}
        self.venues = {r["id"]: r for r in read("venues")}
        self.addresses = {r["venue_id"]: r for r in read("locations")}
        self.directory_pages = {r["source"] for records in (self.chefs, self.venues, self.addresses)
                                for r in records.values()}
        self.names = {normalize(v["name"]) for v in self.venues.values()}
        self.branches = {(normalize(v["name"]), normalize(v["city"])) for v in self.venues.values()}
        self.cities = {normalize(v["city"]) for v in self.venues.values()}
        self.source_venues = defaultdict(set)
        self.chef_watches = defaultdict(dict)
        self.feeds = {url: city for city, url in FEEDS.items()}
        self.booking_pages = set()
        self.events = defaultdict(list)
        for event in read("events"):
            value = event["date"]
            if not value or value >= today.isoformat()[:len(value)]:
                self.events[event["source"]].append(event)
        self.checked = 0
        self.reached = 0

    def flag(self, priority, kind, subject, detail, url):
        self.tasks[(kind, subject, url)] = dict(priority=priority, kind=kind, subject=subject,
                                               detail=detail, source=url)

    def prepare(self):
        listed = set()
        for row in read("affiliations"):
            chef = self.chefs[row["chef_id"]]
            venue = self.venues[row["venue_id"]]
            subject = chef["name"] + " / " + venue["name"] + " (" + venue["city"] + ")"
            status = row["status"]
            if status == "former":
                continue
            if status == "listed":
                listed.add(chef["id"])
            else:
                self.flag(2, "Confirm status", subject, row["note"] or status, row["source"])
            for source in (row["source"], venue["source"]):
                self.sources[source].add(subject)
                self.source_venues[source].add(venue["id"])
            self.age(row, subject, "Affiliation")
            address = self.addresses.get(venue["id"])
            if status == "listed" and not address:
                self.flag(2, "Missing address", subject, "Verify branch and coordinates.", venue["source"])
            if address:
                self.sources[address["source"]].add(subject)
                self.source_venues[address["source"]].add(venue["id"])
                self.age(address, subject, "Address")
                if address["precision"] != "venue":
                    self.flag(3, "Check pin", subject, address["precision"] + " level only", address["source"])
        for dataset, kind in [("dining", "Dining details"), ("guide_notes", "Guide note")]:
            for row in read(dataset):
                venue = self.venues[row["venue_id"]]
                subject = f'{venue["name"]} ({venue["city"]})'
                self.age(row, subject, kind)
                if dataset == "guide_notes":
                    self.sources[row["source"]].add(subject + " / Guide note")
        for booking in read("reservations"):
            venue = self.venues[booking["venue_id"]]
            subject = f'{venue["name"]} ({venue["city"]}) / {booking["provider"]}'
            self.age(booking, subject, "Reservation link")
            self.booking_pages.add(booking["url"])
            self.sources[booking["url"]].add(subject)
        memorials = json.loads((ROOT / "data/meta.json").read_text(encoding="utf-8")).get("memorials", [])
        reviews = {row["chef_id"]: row for row in read("chef_reviews")}
        for chef in self.chefs.values():
            self.sources[chef["source"]].add(chef["name"])
            review = reviews.get(chef["id"])
            if review:
                self.sources[review["source"]].add(chef["name"])
                if review.get("action_url"):
                    self.sources[review["action_url"]].add(chef["name"])
            if chef["id"] not in listed and chef["id"] not in memorials:
                group = (review or {}).get("dining_group") or "unresolved"
                kind, prompt = DINING_TASKS[group]
                detail = f'{DINING_GROUPS[group]["label"]} · {prompt}'
                if review:
                    detail += f' Reviewed {review["reviewed_on"]} · {chef["note"]}'
                self.flag(3, kind, chef["name"], detail, (review or chef)["source"])
        # Host pages are research leads only. A chef mention never establishes a role.
        for row in read("chef_watch"):
            key, url = row["chef_id"], row["source"]
            if key not in self.chefs or not web_url(url):
                raise ValueError("Invalid chef watch: " + key)
            if reviews.get(key, {}).get("dining_group") not in {"unresolved", "hiatus"}:
                continue
            name = self.chefs[key]["name"]
            names = {normalize(name)}
            alternate = row["alternate_name"].strip()
            if alternate:
                if len(normalize(alternate).split()) < 2:
                    raise ValueError("Expected a full alternate name for " + key)
                names.add(normalize(alternate))
            self.chef_watches[url][key] = names
            self.sources[url].add(name)
        for url, events in self.events.items():
            self.sources[url].update(event["title"] for event in events)
        for url, area in self.feeds.items():
            self.sources[url].add(area + " news")

    def age(self, row, subject, kind):
        reviewed = row["reviewed_on"]
        if not reviewed or (self.today - date.fromisoformat(reviewed)).days >= 90:
            self.flag(2, kind + " due", subject, "Last review " + (reviewed or "unknown"), row["source"])

    def news(self, url, raw):
        area = self.feeds[url]
        for title, body, href in feed_items(raw, url):
            text = " " + normalize(title + " " + body) + " "
            matches = [c["name"] for c in self.chefs.values() if " " + normalize(c["name"]) + " " in text]
            for v in self.venues.values():
                name = normalize(v["name"])
                if len(name) >= 6 and " " + name + " " in text and (
                    v["city"] == area or (" " in name and normalize(v["city"]) in text)):
                    matches.append(v["name"])
            if not matches and (area not in ("Houston", "New Orleans") or not CHANGE.search(title)):
                continue
            kind = "Event lead" if APPEARANCE.search(title + " " + body) else "News lead"
            if CLOSURE.search(title):
                kind = "Possible closure"
            self.flag(1 if kind == "Possible closure" else 2, kind,
                      ", ".join(sorted(set(matches))) or area, " ".join(title.split()[:15]), href)

    def event_leads(self, page, url, subject):
        published = self.events.get(url, [])
        if published and re.search(r"\b(cancelled|canceled|postponed|rescheduled)\b", page.text, re.I):
            for row in published:
                self.flag(1, "Check event change", row["title"], "Verify date with organizer.", url)
        for event in named_items(page.schemas, ("Event", "FoodEvent", "Festival")):
            try:
                day = date.fromisoformat(str(event.get("startDate"))[:10])
            except ValueError:
                continue
            if day < self.today or any(r["date"] == str(day) and
                                     normalize(r["title"]) == normalize(event["name"]) for r in published):
                continue
            if str(event.get("eventStatus", "")).endswith("EventCancelled"):
                continue
            name = " ".join(event["name"].split())[:100]
            self.flag(2, "Event lead", f"{day} · {name}", "Check participants against " + subject, url)

    def candidate(self, candidate, url, subject):
        name = candidate["name"].strip()[:100]
        key = normalize(name)
        if not key or key in self.cities:
            return
        address = candidate.get("address")
        address = address if isinstance(address, dict) else {}
        city = normalize(str(address.get("addressLocality", "")))
        street = str(address.get("streetAddress", ""))
        if (key, city) in self.branches and not any(
                normalize(self.venues[k]["name"]) == key for k in self.source_venues[url]):
            return
        # Restaurant sites often append a local branch name, hotel or chef credit.
        # Check the address first so a second branch can still surface as a lead.
        matches = [k for k in self.source_venues[url] if
                   " " + normalize(self.venues[k]["name"]) + " " in " " + key + " "]
        if matches:
            for k in matches:
                known = self.addresses.get(k, {}).get("address", "")
                if city and city != normalize(self.venues[k]["city"]):
                    continue
                if not (re.match(r"\d+", street) and re.match(r"\d+", known)):
                    return
                if re.match(r"\d+", street)[0] == re.match(r"\d+", known)[0]:
                    return
            self.flag(2, "Check branch or move", name, (street + " " + city)[:120], url)
        elif key not in self.names:
            self.flag(2, "Possible new venue", name, "Check connection to " + subject, url)

    def inspect(self, url, raw, failure=None):
        subject = ", ".join(sorted(self.sources[url]))
        self.checked += 1
        try:
            if failure:
                raise ValueError(failure)
            if url in self.feeds:
                self.news(url, raw)
            else:
                page = Page()
                page.feed(raw)
                text = page.text
                if CHALLENGE.search(text[:200]) or len(text) < 35:
                    raise ValueError("No readable page or access challenge")
                if url in self.chef_watches:
                    words = " " + normalize(text) + " "
                    for key, names in self.chef_watches[url].items():
                        if any(f" {name} " in words for name in names):
                            self.flag(2, "Check chef mention", self.chefs[key]["name"],
                                      "Verify the role, dates and dining access with the host.", url)
                    # Keep watch-only pages out of restaurant discovery and closure checks.
                    if url not in self.source_venues and url not in self.events and url not in self.booking_pages:
                        self.reached += 1
                        return
                if url in self.booking_pages and re.search(
                        r"not available on opentable|no longer (?:takes?|accepts?|accepting) reservations|"
                        r"not currently accepting (?:online )?reservations", text, re.I):
                    self.flag(1, "Check reservation link", subject, "Confirm current booking method.", url)
                if url in self.booking_pages and url not in self.source_venues and url not in self.events:
                    # Provider pages can list nearby venues. Do not attribute their news to this chef.
                    self.reached += 1
                    return
                self.event_leads(page, url, subject)
                entries = list(named_items(page.schemas, ("Restaurant", "FoodEstablishment", "CafeOrCoffeeShop", "BarOrPub")))
                # Editorial lists provide leads, but one restaurant's news or ownership
                # cannot be projected onto the other businesses in the same article.
                roundup = "/maps/" in urlsplit(url).path or (
                    len(entries) > 1 and url not in self.directory_pages)
                if not roundup:
                    match = CLOSURE.search(text)
                    if match:
                        self.flag(1, "Possible closure", subject, "Page mentions “" + match[0] + "”. Check which branch.", url)
                    for candidate in entries:
                        self.candidate(candidate, url, subject)
            self.reached += 1
        except Exception as exc:
            self.flag(3, "Source unavailable", subject, str(exc)[:160], url)

    def scan(self):
        hosts = defaultdict(list)
        for url in self.sources:
            hosts[urlsplit(url).hostname].append(url)
        with ThreadPoolExecutor(max_workers=6) as pool:
            for results in pool.map(lambda urls: list(crawl_host(urls)), hosts.values()):
                for result in results:
                    self.inspect(*result)

    def write(self, folder):
        folder.mkdir(parents=True, exist_ok=True)
        rows = sorted(self.tasks.values(), key=lambda r: (r["priority"], r["kind"], r["subject"]))
        summary = f"{self.today} · {self.reached}/{self.checked} readable sources · {len(rows)} review items"
        result = {"date": str(self.today), "checked": self.checked, "readable": self.reached, "items": rows}
        (folder/"queue.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        body = ['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
                '<title>Chef Hub research</title><style>body{max-width:970px;margin:4% auto;padding:0 16px;background:#f7f4ed;font:16px/1.5 system-ui;color:#233a2e}h1{font:40px Georgia}summary{cursor:pointer;padding:12px;background:#233a2e;color:white}details{margin:8px 0}article{background:#fffdf9;padding:14px;border-bottom:1px solid #dedbd1;overflow-wrap:anywhere}a{color:#345843}small{display:block;color:#686655}</style>',
                '<h1>Chef Hub research</h1>', summary,
                '<p>Confirm each lead with the restaurant or chef. A blocked source alone gives no evidence of closure. No directory entries have been changed.</p>']
        for kind in dict.fromkeys(row["kind"] for row in rows):
            items = [r for r in rows if r["kind"] == kind]
            opened = " open" if items[0]["priority"] == 1 else ""
            body.append(f'<details{opened}><summary>{escape(kind)} ({len(items)})</summary>')
            for row in items:
                url = row["source"]
                link = f'<a href="{escape(url)}" target="_blank" rel="noopener noreferrer">{escape(urlsplit(url).hostname)}</a>' if web_url(url) else "Invalid URL"
                body.append(f'<article><b>{escape(row["subject"])}</b> · {link}<small>{escape(row["detail"])}</small></article>')
            body.append("</details>")
        (folder/"review.html").write_text("".join(body) + "</html>", encoding="utf-8")
        print(summary)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="Only check local coverage and review dates")
    args = parser.parse_args()
    review = Review(date.today())
    review.prepare()
    if not args.offline:
        review.scan()
    review.write(ROOT / ".cache" / ("offline" if args.offline else "research"))
    if review.checked and not review.reached:
        raise SystemExit("No readable sources. See review.html for errors.")
