# Chef Hub

Independent curated directory of celebrity chefs and public restaurant affiliations. Version 0.2 (development).

## Run locally

Requires Python 3.10+; no dependencies or API keys.

```sh
python3 build.py
python3 -m http.server 8000
```

Open http://localhost:8000/ or index.html directly. GitHub Pages serves main. Develop on dev and review pull requests before merging.

## Data contract

The authoritative files are data/chefs.csv, data/venues.csv and data/affiliations.csv. data/meta.json holds the dataset revision date. Edit these files, then run build.py to regenerate directory.json and index.html. Never edit the generated files directly. Build validates IDs, foreign keys, uniqueness, status, review dates and HTTPS source links.

Status: listed (a cited source describes an affiliation, not guaranteed on-site presence), former, planned, review (requires follow-up). Chef profiles without verified current affiliations remain visible. Qualifiers are distinguished from main-tournament contestants. Not a complete portfolio or booking service. A new dataset revision does not re-verify earlier relationships.

## v0.2

- 25 additional profiles; restaurant research remains pending for some.
- City filters, destination browsing, sorting, reset and review dates.
- CSV-first build; no hardcoded list in the builder.
- No paid services, tracking scripts, external image dependencies or accounts. Portraits and interactive map are future work; use appropriately licensed images.

Research public professional affiliations. Prefer official restaurant and chef sites, and official network pages for competition achievements. Preserve former affiliations; do not infer physical presence. Verify role and operating status separately.
