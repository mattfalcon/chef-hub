"""Build Chef Hub from canonical CSVs; standard library only."""
import csv
import json
from pathlib import Path
from urllib.parse import urlparse
from datetime import date

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"

def read(name):
    with (DATA / (name + ".csv")).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

def require(ok, message):
    if not ok:
        raise ValueError(message)

def unique(rows, key):
    values = [r[key] for r in rows]
    require(all(values) and len(values) == len(set(values)), "Missing or duplicate " + key)
    return set(values)

def main():
    chefs, venues, affiliations = (read(k) for k in ("chefs", "venues", "affiliations"))
    for c in chefs:
        c["tags"] = c["tags"].split("|")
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
    for row in chefs + venues + affiliations:
        url = urlparse(row["source"])
        require(url.scheme == "https" and bool(url.netloc), "Invalid source URL")
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    date.fromisoformat(meta["as_of"])
    portraits = meta.get("portraits", {})
    for chef_id, photo in portraits.items():
        require(chef_id in ci, "Unknown portrait chef")
        for key in ("url", "source", "license_url"):
            u = urlparse(photo[key])
            require(u.scheme == "https" and bool(u.netloc), "Invalid portrait URL")
        require(all(photo.get(k) for k in ("credit", "license", "changes")), "Missing portrait attribution")
    d = dict(as_of=meta["as_of"], chefs=chefs, venues=venues, affiliations=affiliations, portraits=portraits)
    payload = json.dumps(d, ensure_ascii=False, indent=2)
    template = (ROOT / "template.html").read_text(encoding="utf-8")
    require(template.count("__CHEF_DATA__") == 1, "Expected exactly one data placeholder")
    (DATA / "directory.json").write_text(payload, encoding="utf-8")
    (ROOT / "index.html").write_text(template.replace("__CHEF_DATA__", payload.replace("</", "<\\/")), encoding="utf-8")
    print(f"{len(chefs)} chefs, {len(venues)} venues, {len(affiliations)} affiliations")

if __name__ == "__main__":
    main()
