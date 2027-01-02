"""Build Chef Hub from canonical CSVs; standard library only."""
import csv
import json
import re
from math import radians, sin, cos, sqrt, hypot
from pathlib import Path
from urllib.parse import urlparse
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"

def read(name):
    with (DATA / (name + ".csv")).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

def require(ok, message):
    if not ok:
        raise ValueError(message)

PORTRAIT_LICENSES = {
    f"CC {code} {version}": f"https://creativecommons.org/licenses/{code.lower()}/{version}"
    for code in ("BY", "BY-SA", "BY-ND")
    for version in ("2.0", "2.5", "3.0", "4.0")
}
PORTRAIT_LICENSES.update({
    "CC0": "https://creativecommons.org/publicdomain/zero/1.0",
    "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0",
    "Public domain": "https://creativecommons.org/publicdomain/mark/1.0",
    "GFDL 1.2": "https://www.gnu.org/licenses/old-licenses/fdl-1.2.html",
})

def validate_portrait_license(photo):
    # Editors still verify the original file page and any display requirements.
    expected = PORTRAIT_LICENSES.get(photo["license"])
    require(expected and expected == photo["license_url"].rstrip("/"),
            "Unapproved commercial reuse license or mismatched URL: " + photo["source"])

def validate_additional_portraits(portraits, additional):
    galleries = {}
    for chef_id, entries in additional.items():
        primary = portraits.get(chef_id)
        require(primary, "Extra photo needs a primary portrait: " + chef_id)
        # Support existing single-photo records and ordered lists of additional photos.
        gallery = entries if isinstance(entries, list) else [entries]
        require(gallery, "Empty photo gallery: " + chef_id)
        urls, sources = {primary["url"]}, {primary["source"]}
        for photo in gallery:
            require(isinstance(photo, dict) and photo.get("url") and photo.get("source"),
                    "Invalid additional photo: " + chef_id)
            require(photo["url"] not in urls and photo["source"] not in sources,
                    "Duplicate profile photo: " + chef_id)
            urls.add(photo["url"])
            sources.add(photo["source"])
        galleries[chef_id] = gallery
    return galleries

def unique(rows, key):
    values = [r[key] for r in rows]
    require(all(values) and len(values) == len(set(values)), "Missing or duplicate " + key)
    return set(values)

def project(row):
    """Match the US Atlas 975 x 610 Albers projection, including inset states."""
    lat, lon = float(row["latitude"]), float(row["longitude"])
    state = row["state"]
    require(-180 <= lon <= 180 and 18 <= lat <= 72, f"Invalid coordinates for {row['city']}")
    scale, tx, ty = 1300, 487.5, 305
    p1, p2, rotation, clat, clon = 29.5, 45.5, 96, 38.7, -0.6
    if state == "HI":
        p1, p2, rotation, clat, clon = 8, 18, 157, 19.9, -3
        tx, ty = tx - .205 * scale, ty + .212 * scale
    elif state == "AK":
        p1, p2, rotation, clat, clon = 55, 65, 154, 58.5, -2
        tx, ty, scale = tx - .307 * scale, ty + .201 * scale, .35 * scale
    n = (sin(radians(p1)) + sin(radians(p2))) / 2
    c = 1 + sin(radians(p1)) * sin(radians(p2))

    def offsets(latitude, longitude):
        radius = sqrt(c - 2 * n * sin(radians(latitude))) / n
        angle = n * radians(longitude)
        return radius * sin(angle), radius * cos(angle)

    x0, y0 = offsets(clat, clon)
    x, y = offsets(lat, (lon + rotation + 180) % 360 - 180)
    x, y = tx + scale * (x - x0), ty + scale * (y - y0)
    require(0 <= x <= 975 and 0 <= y <= 610, f"Destination outside map: {row['city']}")
    return [round(x, 2), round(y, 2)]

def map_points(venues, affiliations):
    points = {}
    listed = {a["venue_id"] for a in affiliations if a["status"] == "listed"}
    required = {f"{v['city']}, {v['state']}" for v in venues if v["id"] in listed}
    for row in read("destinations"):
        key = f"{row['city']}, {row['state']}"
        require(key not in points, "Duplicate destination: " + key)
        require(row["geography"] in {"place", "cousub", "zcta"} and row["geoid"].isdigit(),
                "Missing Census reference: " + key)
        points[key] = project(row)
    require(required <= points.keys(), f"Missing destinations: {sorted(required - points.keys())}")
    return points

def attach_locations(venues, affiliations, points, as_of):
    """Only attach reviewed locations to venues with a listed affiliation."""
    locations = read("locations")
    unique(locations, "venue_id")
    by_id = {v["id"]: v for v in venues}
    listed = {a["venue_id"] for a in affiliations if a["status"] == "listed"}
    for row in locations:
        key = row.pop("venue_id")
        require(key in by_id, f"Unknown location: {key}")
        venue = by_id[key]
        for field in ("source", "pin_source"):
            url = urlparse(row[field])
            require(url.scheme == "https" and url.hostname, f"Invalid {field}: {key}")
        require(row["address"].strip() and venue["state"] in row["address"].split(),
                f"Missing address or wrong state: {key}")
        require(row["precision"] in {"venue", "street", "property"}, f"Invalid precision: {key}")
        require(date.fromisoformat(row["reviewed_on"]) <= date.fromisoformat(as_of),
                f"Location reviewed after dataset revision: {key}")
        row["latitude"], row["longitude"] = float(row["latitude"]), float(row["longitude"])
        x, y = project({**venue, **row})
        if key in listed:
            # Flag swapped coordinates and accidental matches to a different branch.
            cx, cy = points[f"{venue['city']}, {venue['state']}"]
            require(hypot(x - cx, y - cy) < 10, f"Pin far from destination: {key}")
            venue["location"] = row

def attach_awards(chefs, venues, awards, as_of):
    people = {c["id"]: c for c in chefs}
    restaurants = {v["id"]: v for v in venues}
    seen = set()
    for row in awards:
        chef, venue = row["chef_id"], row["venue_id"]
        require(bool(chef) != bool(venue), "Award needs exactly one recipient")
        recipient = people.get(chef) if chef else restaurants.get(venue)
        require(recipient is not None, "Unknown award recipient: " + (chef or venue))
        year, award = int(row["year"]), row["award"].strip()
        require(1900 <= year <= date.fromisoformat(as_of).year and award, "Invalid award or year")
        require(not (chef and "michelin star" in award.lower()), "Michelin stars belong to a venue")
        key = chef, venue, year, award
        require(key not in seen, "Duplicate award")
        seen.add(key)
        recipient.setdefault("awards", []).append(dict(year=year, award=award, source=row["source"]))

def attach_profiles(chefs, results, social, as_of):
    people = {c["id"]: c for c in chefs}
    seen = set()
    winners = {}
    for row in results:
        chef, show, season, result = (row[k] for k in ("chef_id", "show", "season", "result"))
        require(chef in people and show in ("Top Chef", "24 in 24", "The Final Table", "Chopped Champions",
                                           "Hell’s Kitchen", "Top Chef Masters", "MasterChef"),
                "Unknown chef or show")
        if show not in ("Top Chef", "24 in 24"):
            require(result == "winner", "Only championship wins are tracked for " + show)
        require(re.fullmatch(r"[1-9][0-9]*", season) and result in ("winner", "runner-up"),
                "Invalid competition result")
        key = chef, show, season
        require(key not in seen, "Multiple results in one season")
        seen.add(key)
        if result == "winner":
            # MasterChef US S15 (Dynamic Duos) crowned a two-person team.
            final = show, season
            limit = 2 if final == ("MasterChef", "15") else 1
            winners[final] = winners.get(final, 0) + 1
            require(winners[final] <= limit, "Multiple winners in one season")
        person = people[chef]
        tag = "Chopped Grand Champion" if show == "Chopped Champions" else show + " " + result
        if tag not in person["tags"]:
            person["tags"].append(tag)
        person.setdefault("results", []).append(dict(tag=tag, season=int(season), source=row["source"]))

    unique(social, "chef_id")
    unique(social, "handle")
    for row in social:
        chef, handle = row["chef_id"], row["handle"]
        require(chef in people and re.fullmatch(r"[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?", handle)
                and ".." not in handle, "Invalid Instagram profile: " + chef)
        require(date.fromisoformat(row["reviewed_on"]) <= date.fromisoformat(as_of),
                "Instagram review date after dataset revision")
        people[chef]["instagram"] = handle

def attach_food_network(chefs, credits):
    """One representative show per host or judge, separate from competition results."""
    people = {c["id"]: c for c in chefs}
    unique(credits, "chef_id")
    for row in credits:
        chef = people.get(row["chef_id"])
        url = urlparse(row["source"])
        require(chef and row["show"].strip(), "Invalid Food Network credit")
        require(url.scheme == "https" and url.hostname in {"foodnetwork.com", "www.foodnetwork.com"},
                "Expected a Food Network source")
        chef["tags"].append("Food Network")
        chef["food_network"] = dict(show=row["show"], source=row["source"])

def updates(kind, chef_ids, as_of):
    rows = read(kind)
    if kind == "events":
        for event_id in unique(rows, "id"):
            require(re.fullmatch(r"[a-z0-9-]+", event_id), "Invalid event ID")
    seen = set()
    for row in rows:
        # A festival may publish several different sessions on the same page.
        key = row["source"] if kind == "news" else (row["date"], row["title"].strip().casefold(), row["location"])
        require(key not in seen, "Duplicate " + kind + " entry")
        seen.add(key)
        ids = row["chef_ids"].split("|")
        require(set(ids) <= chef_ids and len(set(ids)) == len(ids), "Invalid chef list in " + kind)
        row["chef_ids"] = ids
        if kind == "news":
            require(row["headline"].strip() and date.fromisoformat(row["date"]) <= date.fromisoformat(as_of),
                    "Invalid news headline or date")
        else:
            require(row["title"].strip() and row["location"].strip(), "Missing event details")
            if kind == "past_events":
                start = date.fromisoformat(row["date"])
                end = date.fromisoformat(row["end_date"]) if row["end_date"] else start
                require(start.isoformat() == row["date"] and end.isoformat() == (row["end_date"] or row["date"])
                        and start <= end < date.fromisoformat(as_of), "Invalid past appearance dates")
                continue
            ZoneInfo(row["timezone"])
            require(row["destination"].strip() and row["kind"].strip(), "Missing event destination or type")
            if row["start_time"]:
                require(len(row["date"]) == 10 and re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", row["start_time"]),
                        "Event time needs an exact date and local HH:MM time")
            if row["date"]:  # An empty date is reserved for recurring events.
                value = row["date"]
                # A month alone means the last advertised month of a pop-up.
                day = value + "-01" if len(value) == 7 else value
                require(date.fromisoformat(day).isoformat() == day, "Invalid event date")
                if row["start_time"]:
                    local = datetime.fromisoformat(day + "T" + row["start_time"])
                    instant = local.replace(tzinfo=ZoneInfo(row["timezone"])).astimezone(timezone.utc)
                    row["start_utc"] = instant.strftime("%Y%m%dT%H%M%SZ")
    if kind in {"news", "past_events"}:
        return sorted(rows, key=lambda r: r["date"], reverse=True)
    return sorted(rows, key=lambda r: (r["date"] or "9999-12-31", r["start_time"] or "24:00"))

# Reviewed, branch-specific links only. Never generate a provider URL from a name.
RESERVATION_HOSTS = {
    "OpenTable": ("www.opentable.com", r"/(?:r/[a-z0-9-]+|restaurant/profile/[0-9]+)"),
    "Resy": ("resy.com", r"/cities/[a-z0-9-]+/venues/[a-z0-9-]+"),
    "SevenRooms": ("www.sevenrooms.com", r"/(?:explore/[a-z0-9-]+/reservations/create/search|reservations/[a-z0-9-]+)"),
    "Tock": ("www.exploretock.com", r"/[a-z0-9-]+"),
    "Toast": ("toast.app", r"/r/[a-z0-9-]+"),
    "Toast Tables": ("tables.toasttab.com", r"/restaurants/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/findTime"),
    "CAKE": ("book.w8li.st", r"/reservations/[a-z0-9-]+"),
    "Wisely": ("reservations.getwisely.com", r"/[a-z0-9-]+"),
    "SpotOn": ("reserve.spoton.com", r"/restaurant/[0-9]+"),
}


def attach_reservations(venues, affiliations, rows, as_of):
    by_id = {v["id"]: v for v in venues}
    listed = {a["venue_id"] for a in affiliations if a["status"] == "listed"}
    unique(rows, "venue_id")
    destinations = set()
    for row in rows:
        key = row["venue_id"]
        require(key in listed and key in by_id, "Reservation requires a listed venue: " + key)
        require(date.fromisoformat(row["reviewed_on"]) <= date.fromisoformat(as_of),
                "Future reservation review: " + key)
        source, target = (urlparse(row[k]) for k in ("source", "url"))
        for u in (source, target):
            require(u.scheme == "https" and u.hostname and u.netloc == u.hostname
                    and not re.search(r"[\s\\]", u.geturl()), "Invalid reservation URL for " + key)
        require(not target.query and not target.params and target.path.strip("/"),
                "Use a stable reservation page without search parameters: " + key)
        provider = row["provider"]
        if provider == "Restaurant":
            require(source.hostname.removeprefix("www.") == target.hostname.removeprefix("www.")
                    and "reserv" in (target.path + target.fragment).lower(),
                    "Expected the restaurant's reservation page: " + key)
        else:
            host, path = RESERVATION_HOSTS.get(provider, ("", ""))
            require(target.hostname == host and not target.fragment
                    and re.fullmatch(path, target.path.rstrip("/")), "Invalid booking provider or path: " + key)
        destination = (target.hostname, target.path.rstrip("/"))
        require(destination not in destinations, "Duplicate reservation destination: " + key)
        destinations.add(destination)
        by_id[key]["reservation"] = {k: row[k] for k in ("provider", "url", "source", "reviewed_on")}


def attach_dining(venues, affiliations, rows, as_of):
    by_id = {v["id"]: v for v in venues}
    listed = {a["venue_id"] for a in affiliations if a["status"] == "listed"}
    unique(rows, "venue_id")
    for row in rows:
        key = row["venue_id"]
        require(key in listed and key in by_id, "Dining details require a listed venue: " + key)
        require(date.fromisoformat(row["reviewed_on"]) <= date.fromisoformat(as_of),
                "Future dining review: " + key)
        require(re.fullmatch(r"[$]{0,4}", row["price"]) and (row["price"] or not row["price_source"]),
                "Invalid price estimate: " + key)
        for source in [row["source"], row["price_source"] or row["source"]]:
            url = urlparse(source)
            require(url.scheme == "https" and url.hostname and url.netloc == url.hostname
                    and not re.search(r"[\s\\]", source), "Invalid dining source: " + key)
        details = {k: row[k] for k in ("price", "source", "price_source", "reviewed_on")}
        for field in ("cuisines", "experiences"):
            tags = row[field].split("|")
            require(all(t and t == t.strip() for t in tags) and
                    len(set(t.casefold() for t in tags)) == len(tags), "Invalid " + field + ": " + key)
            details[field] = tags
        by_id[key]["dining"] = details


def attach_guide_notes(venues, affiliations, rows, as_of):
    by_id = {v["id"]: v for v in venues}
    listed = {a["venue_id"] for a in affiliations if a["status"] == "listed"}
    unique(rows, "venue_id")
    for row in rows:
        key = row["venue_id"]
        require(key in listed and key in by_id, "Guide note needs a listed venue: " + key)
        require(row["note"].strip() and date.fromisoformat(row["reviewed_on"]) <= date.fromisoformat(as_of),
                "Missing guide note or future review: " + key)
        url = urlparse(row["source"])
        require(url.scheme == "https" and url.hostname and url.netloc == url.hostname
                and not re.search(r"[\s\\]", row["source"]), "Invalid guide source: " + key)
        by_id[key]["guide_note"] = {k: row[k] for k in ("note", "source", "reviewed_on")}


DINING_GROUPS = {
    "lessons": dict(label="Cooking lessons", description="Learn from these chefs through their online cooking shows and technique videos."),
    "private": dict(label="Private dining", description="Private chefs, catering and member dining. Check the profile for access rules or an inquiry form."),
    "upcoming": dict(label="Upcoming restaurants", description="A permanent restaurant has been announced. Confirm the opening date before visiting."),
    "events": dict(label="Events only", description="Our listings cover guest dinners, pop-ups and appearances. Check the calendar for current dates."),
    "hiatus": dict(label="Restaurant hiatus", description="These chefs have said they’re taking a break from restaurant work. See each profile for the source and review date."),
    "unresolved": dict(label="Research pending", description="We’re still checking where you can dine. Past jobs and prize offers may be out of date."),
}


def attach_chef_reviews(chefs, reviews, as_of):
    """Connect the dining note to its evidence separately from competition credits."""
    people = {c["id"]: c for c in chefs}
    unique(reviews, "chef_id")
    for row in reviews:
        chef = people.get(row["chef_id"])
        require(chef and chef["note"].strip(), "Missing chef or dining note: " + row["chef_id"])
        action = row.get("action", "").strip()
        action_url = row.get("action_url", "").strip()
        require(bool(action) == bool(action_url), "Dining link needs a label and URL")
        for address in [row["source"]] + ([action_url] if action else []):
            source = urlparse(address)
            require(source.scheme == "https" and source.hostname and source.netloc == source.hostname
                    and not re.search(r"[\s\\]", address), "Invalid dining note link")
        require(date.fromisoformat(row["reviewed_on"]) <= date.fromisoformat(as_of),
                "Future dining note review")
        chef["review"] = {k: row[k] for k in ("source", "reviewed_on")}
        if row.get("dining_group"):
            chef["review"]["dining_group"] = row["dining_group"]
        if action:
            chef["review"].update(action=action, action_url=action_url)


def validate_dining_groups(chefs, affiliations):
    listed = {r["chef_id"] for r in affiliations if r["status"] == "listed"}
    planned = {r["chef_id"] for r in affiliations if r["status"] == "planned"}
    for chef in chefs:
        key = chef["id"]
        group = chef.get("review", {}).get("dining_group")
        if key in listed or chef.get("memorial"):
            require(not group, "Unexpected dining group: " + key)
        else:
            require(group in DINING_GROUPS, "Missing or invalid dining group: " + key)
            require((group == "upcoming") == (key in planned), "Check planned restaurant: " + key)


def main():
    chefs, venues, affiliations = (read(k) for k in ("chefs", "venues", "affiliations"))
    for c in chefs:
        c["tags"] = c["tags"].split("|") if c["tags"] else []
        require(c["featured"] in ("True", "False"), "Invalid featured value")
        c["featured"] = c["featured"] == "True"
    ci, vi = unique(chefs, "id"), unique(venues, "id")
    pairs = set()
    for a in affiliations:
        pair = (a["chef_id"], a["venue_id"])
        require(pair[0] in ci and pair[1] in vi and pair not in pairs, "Invalid affiliation: " + str(pair))
        pairs.add(pair)
        require(a["status"] in {"listed", "former", "review", "planned"}, "Invalid status")
        if a["reviewed_on"]:
            date.fromisoformat(a["reviewed_on"])
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    memorials = set(meta.get("memorials", []))
    require(memorials <= ci, "Unknown memorial profile")
    for chef in chefs:
        if chef["id"] in memorials:
            chef["memorial"] = True
    awards = read("awards")
    results, social = read("results"), read("instagram")
    attach_profiles(chefs, results, social, meta["as_of"])
    attach_food_network(chefs, read("food_network"))
    attach_chef_reviews(chefs, read("chef_reviews"), meta["as_of"])
    validate_dining_groups(chefs, affiliations)
    require(all(c["tags"] for c in chefs), "Each chef needs a category or competition result")
    attach_awards(chefs, venues, awards, meta["as_of"])
    news = updates("news", ci, meta["as_of"])
    events = updates("events", ci, meta["as_of"])
    past = updates("past_events", ci, meta["as_of"])
    for row in chefs + venues + affiliations + awards + news + events + past + results + social:
        url = urlparse(row["source"])
        require(url.scheme == "https" and bool(url.netloc), "Invalid source URL")
    date.fromisoformat(meta["as_of"])
    portraits = meta.get("portraits", {})
    additional = validate_additional_portraits(portraits, meta.get("additional_portraits", {}))
    pages = meta.get("photo_pages", {})
    for chef_id, page in pages.items():
        require(chef_id in ci and chef_id not in portraits, "Invalid external photo profile")
        url = urlparse(page)
        require(url.scheme == "https" and url.hostname, "Invalid photo page")
    extras = [(key, photo) for key, gallery in additional.items() for photo in gallery]
    for chef_id, photo in [*portraits.items(), *extras]:
        require(chef_id in ci, "Unknown portrait chef")
        for key in ("url", "source", "license_url"):
            u = urlparse(photo[key])
            require(u.scheme == "https" and bool(u.netloc), "Invalid portrait URL")
        require(all(photo.get(k) for k in ("credit", "license", "changes")), "Missing portrait attribution")
        validate_portrait_license(photo)
    points = map_points(venues, affiliations)
    attach_locations(venues, affiliations, points, meta["as_of"])
    attach_reservations(venues, affiliations, read("reservations"), meta["as_of"])
    attach_dining(venues, affiliations, read("dining"), meta["as_of"])
    attach_guide_notes(venues, affiliations, read("guide_notes"), meta["as_of"])
    d = dict(as_of=meta["as_of"], chefs=chefs, venues=venues, affiliations=affiliations,
             portraits=portraits, additional_portraits=additional, photo_pages=pages,
             destinations=points,
             city_centers={f"{r['city']}, {r['state']}": dict(latitude=float(r["latitude"]), longitude=float(r["longitude"]))
                           for r in read("destinations")},
             news=news, events=events, past_events=past, dining_groups=DINING_GROUPS)
    payload = json.dumps(d, ensure_ascii=False, indent=2)
    template = (ROOT / "template.html").read_text(encoding="utf-8")
    for name in ("updates.js", "events.js", "events.css", "mobile.js", "mobile.css",
                 "trips.js", "trips.css", "dining.js", "dining.css", "nearby.js", "nearby.css",
                 "passport.js", "passport.css", "guides.js", "guides.css"):
        marker = f"__{name}__"
        require(template.count(marker) == 1, f"Expected one {marker}")
        template = template.replace(marker, (ROOT / name).read_text(encoding="utf-8"))
    for name in ("map.css", "map.js", "states.svg", "LICENSE-us-atlas.txt"):
        marker = f"__{name}__"
        require(template.count(marker) == 1, f"Expected one {marker}")
        template = template.replace(marker, (ROOT / "map" / name).read_text(encoding="utf-8"))
    require(template.count("__CHEF_DATA__") == 1, "Expected exactly one data placeholder")
    (DATA / "directory.json").write_text(payload, encoding="utf-8")
    (ROOT / "index.html").write_text(template.replace("__CHEF_DATA__", payload.replace("</", "<\\/")), encoding="utf-8")
    print(f"{len(chefs)} chefs, {len(venues)} venues, {len(affiliations)} affiliations")

if __name__ == "__main__":
    main()
