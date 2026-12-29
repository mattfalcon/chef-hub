# Chef Hub

Independent curated directory of celebrity chefs and public restaurant affiliations. Version 0.4 (development).

## Run locally

Requires Python 3.10+; no dependencies or API keys.

```sh
python3 build.py
python3 -m http.server 8000
```

Open http://localhost:8000/ or index.html directly. GitHub Pages serves main. Develop on dev and review pull requests before merging.

## Browser checks

Run `python3 build.py` first. These optional checks use Node.js, Playwright and Chromium. The site and builder remain dependency-free.

```sh
npm install --prefix .cache/qa --no-save playwright@1.61.1
.cache/qa/node_modules/.bin/playwright install chromium
NODE_PATH=.cache/qa/node_modules node tests/browser.cjs
```

The test opens the generated file in a fresh browser. To check a served build against the same local dataset, append its URL, for example `http://localhost:8000/`. It checks page startup, filters, favorites, responsive layouts, every profile and the affiliation links. It blocks Wikimedia images to test the initials fallback. Check actual photo availability separately. The tests compare link targets with the directory data and do not verify restaurant operations.

## Data contract

The authoritative files are data/chefs.csv, data/venues.csv, data/affiliations.csv and data/destinations.csv. data/meta.json holds the dataset revision date. Edit these files, then run build.py to regenerate directory.json and index.html. Never edit the generated files directly. Build validates IDs, foreign keys, uniqueness, status, review dates, destination coverage and HTTPS source links.

Status: listed (a cited source describes an affiliation, not guaranteed on-site presence), former, planned, review (requires follow-up). Chef profiles without verified current affiliations remain visible. Qualifiers are distinguished from main-tournament contestants. Not a complete portfolio or booking service. A new dataset revision does not re-verify earlier relationships.

## v0.2

- 25 additional profiles; restaurant research remains pending for some.
- City filters, destination browsing, sorting, reset and review dates.
- CSV-first build; no hardcoded list in the builder.
- No paid services, tracking scripts or accounts. Version 0.3 uses attributed external images only on selected profiles.

Research public professional affiliations. Prefer official restaurant and chef sites, and official network pages for competition achievements. Preserve former affiliations; do not infer physical presence. Verify role and operating status separately.

## v0.3

- 100 curated profiles, with distinct TOC competitor, qualifier and judge filters and Iron Chef category.
- Deep-linked chef profiles (`#chef/<id>`) with source-listed, former, planned and review-required affiliations, save controls and source links.
- Initial three Wikimedia Commons images with file, creator, license and modification credits in data/meta.json. Other profiles retain initials until suitable licensed photos are verified. Photos are externally hosted with a graceful fallback; no endorsement is implied.
- New profiles without verified restaurant associations remain research-pending; old seed associations are not all reverified.

## v0.4 map preview

Open `index.html#map` or choose **Explore map**. The map counts each venue with a matching listed affiliation once, even if multiple chefs share it. Choose a numbered marker to browse its destinations, or use the keyboard-accessible list. Zooming separates nearby markers. Drag, swipe or focus the map and use the arrow keys to pan. Search, location, category and saved filters work on the map. Historical, planned and review-only records remain available in the directory.

### Adding a destination

Add one row per new city and state in `data/destinations.csv` using the exact venue spelling. Use the [2024 Census Gazetteer](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2024.html) internal latitude and longitude, geography type (`place`, `cousub` or `zcta`) and GEOID including leading zeros. These are approximate area markers. Directions opens a separate venue name and city search.

- County subdivisions cover Brooklyn, Aberdeen Township and Old Bridge. ZIP Code Tabulation Areas cover Studio City, Playa del Rey, Venice and central San Francisco, where the city reference point falls offshore.
- The base layer in `map/states.svg` was converted from [US Atlas 3.0.1](https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-albers-10m.json) with state paths rounded to 0.1 projected units. See [license](map/LICENSE-us-atlas.txt). The projection matches [US Atlas](https://github.com/topojson/us-atlas) at 975 × 610 with Alaska and Hawaii insets.
- Edit `map/map.js`, `map/map.css` and `template.html`, then run `python3 build.py`. All map resources are embedded and require no tile requests or API keys. The browser suite also covers map totals, destination lists, grouped markers, zoom, navigation and mobile controls.
