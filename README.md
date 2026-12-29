# Chef Hub — v0.1

A static, self-contained prototype for a curated professional chef/restaurant directory. Open `index.html` in a browser; no API keys, server, build tools, or internet required for browsing the seed (external sources and directions need internet). Saved chefs use browser local storage where supported.

## Files
- `index.html`: ready-to-host prototype
- `data/chefs.csv`: one row per chef
- `data/venues.csv`: one row per distinct restaurant/location or proposed concept
- `data/affiliations.csv`: many-to-many chef/venue relationships with role, status, evidence, review date and known event date
- `data/directory.json`: combined export
- `build.py` and `template.html`: reproduce the seed and website (`python3 build.py`). In this first prototype the Python seed is authoritative; editing a CSV alone will not rebuild the HTML. Next iteration should read edited CSVs or a database as authoritative.

## Evidence and scope
The roster is editorial, not a popularity ranking or all Top Chef competitors. It includes the original 13 requested names, all six main-series TOC champions through season VII, and selected other chefs. Sources were reviewed December 28, 2026. `listed` is a source-listed professional affiliation, not a guarantee of a current daily role or an open venue. `review` is dated/branch-level or otherwise insufficient evidence; `planned` is an announced concept; `former` is a historical affiliation. No venue means research is incomplete or no permanent venue was identified, not proof that none exists. Sources may be stale or change. Only selected restaurants are included for large restaurant groups. No portraits are bundled. No data on private whereabouts is collected.

## Suggested architecture
1. Start with static hosting (GitHub Pages for a noncommercial prototype, or another static host suitable for the eventual terms of use). Publish `index.html` and optionally the data files. No always-on DB needed.
2. Each month run a Python discovery job from GitHub Actions or equivalent. For each chef, search their official site, restaurant group, and recent reliable reporting. Use permitted APIs or page fetching only in line with source terms; no login bypass or social scraping workaround. Track HTTP failures separately from genuine closures.
3. Save candidate changes with evidence URLs, dates, old/new role and status. AI may extract fields into structured JSON but should not publish changes on its own. Human review before merging accepted changes. Preserve history and publish a new static export.
4. Later add a map with geocoded venue coordinates, SEO-friendly individual chef pages, and opt-in alerts. A relational DB such as PostgreSQL is useful once accounts, edits, or richer queries become necessary.

No scheduled job, automatic research, hosting, or booking API is configured in this prototype. Estimated initial hosting/compute can be $0 within qualifying free tiers, excluding domain, search/AI API calls, and usage overages. Review provider terms and costs before enabling automation.
