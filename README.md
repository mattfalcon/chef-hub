# Chef Hub

Independent curated directory of celebrity chefs and public restaurant affiliations. Version 0.43 (development).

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
NODE_PATH=.cache/qa/node_modules node tests/trips.cjs
NODE_PATH=.cache/qa/node_modules node tests/nearby.cjs
NODE_PATH=.cache/qa/node_modules node tests/passport.cjs
```

The test opens the generated file in a fresh browser. To check a served build against the same local dataset, append its URL, for example `http://localhost:8000/`. It checks page startup, filters, favorites, responsive layouts, every profile and the affiliation links. It blocks Wikimedia and Flickr images to test the initials fallback and substitutes a local response for the street map iframe to check each marker without repeated tile requests. Run the optional online check with `NODE_PATH=.cache/qa/node_modules node tests/portraits.cjs` to load each real photo and verify its profile credits and license links. The tests compare link targets with the directory data and do not verify restaurant operations.

## Data contract

The authoritative files are the CSVs in data/ and data/meta.json, which holds the dataset revision date and portrait credits. Edit these files, then run build.py to regenerate directory.json and index.html. Never edit the generated files directly. Build validates IDs, foreign keys, uniqueness, status, review dates, destination coverage and HTTPS source links.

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

## v0.4 map

Open `index.html#map` or choose **Explore map**. The map counts each venue with a matching listed affiliation once, even if multiple chefs share it. Choose a numbered marker to browse its destinations, or use the keyboard-accessible list. Zooming separates nearby markers. Drag, swipe or focus the map and use the arrow keys to pan. Search, location, category and saved filters work on the map. Historical, planned and review-only records remain available in the directory.

### Adding a destination

Add one row per new city and state in `data/destinations.csv` using the exact venue spelling. Use the [2024 Census Gazetteer](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2024.html) internal latitude and longitude, geography type (`place`, `cousub` or `zcta`) and GEOID including leading zeros. These are approximate area markers. Directions opens a separate venue name and city search.

- County subdivisions cover Brooklyn, Aberdeen Township and Old Bridge. ZIP Code Tabulation Areas cover Studio City, Playa del Rey, Venice and central San Francisco, where the city reference point falls offshore.
- The base layer in `map/states.svg` was converted from [US Atlas 3.0.1](https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-albers-10m.json) with state paths rounded to 0.1 projected units. See [license](map/LICENSE-us-atlas.txt). The projection matches [US Atlas](https://github.com/topojson/us-atlas) at 975 × 610 with Alaska and Hawaii insets.
- Edit `map/map.js`, `map/map.css` and `template.html`, then run `python3 build.py`. The national overview works offline and needs no API key. Opening a street pin loads an OpenStreetMap embed over the network. The browser suite also covers map totals, destination lists, grouped markers, zoom, navigation and mobile controls.


### Street addresses and restaurant pins

Choose **Show pin** on a listed restaurant or open `index.html#map/roots-table`. The selected venue appears in the street map with an address, precision label, directions and a link to [OpenStreetMap](https://www.openstreetmap.org/copyright). The venue list exposes the location sources and review date. Select **US map** to return to the overview.

Add a row to `data/locations.csv` for each researched venue. Use the existing venue ID, full postal address, HTTPS address source, decimal latitude and longitude, precision, HTTPS coordinate source and location review date. Confirm the correct branch and compare its pin with the published street address. A location review does not establish operating status or the chef's current role.

- `venue` identifies a point published for the restaurant by the operator or a named venue listing. It may fall within a building instead of at the entrance.
- `property` uses the surrounding resort or hotel. Confirm the exact entrance with the property.
- `street` is an estimated street position from the [Census geocoder](https://geocoding.geo.census.gov/geocoder/). Reject mismatched street names or branches.

The builder rejects unknown or duplicate venue IDs and checks source URLs, dates, precision labels and proximity to the destination. A listed venue without a location row keeps its city marker and a name-based maps search. Other statuses do not receive street pins or directions. The overview counts venues once, including restaurants shared by several chefs.


## v0.5 research and coverage

The America’s Culinary Cup filter includes selected competitors from the [season 1 cast](https://www.thewrap.com/creative-content/tv-shows/americas-culinary-cup-cast-chefs-cbs/). [Finale reporting](https://parade.com/news/who-won-americas-culinary-cup-season-1-winner-spoilers) identifies the finalists. Full state names work in search. Use Houston and The Woodlands for the Houston area, or Louisiana for New Orleans, Monroe and the Lake Charles area. The New Orleans overview marker uses the 70130 Census ZIP area to place it near downtown.

### Source review

Run these commands with Python 3.10+ from the project root. No account, model or API key is needed.

```sh
python3 -m unittest discover -s tests
python3 research.py --offline
python3 research.py
```

The offline audit writes to `.cache/offline/`. The online run writes a collapsible `.cache/research/review.html` and a machine-readable `.cache/research/queue.json`. Each run replaces the previous report. The report is separate from the static site.

- The audit flags missing listed venues, pending affiliations, missing addresses, approximate pins and reviews at least 90 days old. The review date stays unchanged until a person verifies the record.
- The online scan checks public chef, active affiliation, venue and address sources. It checks robots.txt first, limits requests per host and skips blocked sites. It examines visible text for closure signals and restaurant metadata for new names or changed addresses.
- Eater feeds for Houston, New Orleans, Austin, Chicago and national news supply leads. The scanner searches for directory names and regional opening or closing headlines. It does not follow article links automatically. A mention may refer to another person, venue or branch. Feed history is limited, and sites that require JavaScript may be missed.
- A reviewer should open the evidence, confirm the chef's role and branch, look for newer contradictory reports, and edit the canonical CSVs only after verification. Treat network failures as access issues. Keep past relationships as former and unconfirmed openings as planned. Run the builder and browser checks before publishing.

The read-only GitHub Actions workflow runs on development pushes that change the scanner or workflow. It also supports manual dispatch and a monthly run at 11:17 UTC on the first day once the workflow reaches the default branch. Download the source-review artifact from the run to view the queue. No workflow step writes to the repository or publishes to Pages.

## v0.6 news, events and recognition

- Add verified stories to `data/news.csv` with the publication date and a short original headline. Use pipe-separated chef IDs for shared stories and appearances. The ticker alternates recent stories with upcoming events. It pauses for reduced motion and has manual controls.
- In `data/events.csv`, use the organizer’s link, the local date, location, local time and IANA time zone. Entries disappear after the event day in that time zone. Leave the date blank only for recurring events with a schedule link. One-off events belong here and do not create map pins. The builder uses the system time zone database.
- The scanner queues possible events from matching news feeds and dated event metadata on source pages. It also checks upcoming event pages for changes. Check dates, participants, availability and ticket restrictions on the organizer’s site before editing the CSV. The review queue never automatically feeds the ticker.
- In `data/awards.csv`, name one recipient per row and cite the year and award category. Use a separate row for each joint winner. Michelin stars attach to the exact restaurant. Include wins only. Coverage is selective.
- For portraits, check identity, creator, attribution requirements and permission to reuse. Keep file and license links in `data/meta.json` and note the square crop on cards. Flickr images link back to the original photo page. Each chef’s name links to the profile with full credits. Unavailable photos fall back to initials.

## v0.7 directory research

The [December review](research/2026-12-29.md) covers the 19 profiles still lacking a source-listed venue. Distinguish original concept contributors from on-site chefs. Check the event listings for rotating dinners and private studios.

## v0.8

- The [follow-up review](research/2026-12-29-follow-up.md) covers all 19 outstanding profiles. The directory now has a source-listed venue for 99 chefs. The new map pin is 1123 Miami.
- Seven new listings include limited-run dishes and festival appearances. Multiple sessions can use the same organizer page. The scanner checks that page once and flags each affected session for review.
- Use `YYYY-MM` only for an ongoing pop-up with a known final month and no exact end date. The site displays “Through” and hides it when the next month begins in the venue’s time zone.
- Eight additional Flickr photos bring coverage to 50 profiles. Preserve the original title, photographer, photo page, license link and crop notice in `data/meta.json`. Run the online portrait check after each addition.

## v0.9

- The [review of 18 profiles](research/2026-12-29-v09.md) adds San Diego as a destination, seven past affiliations, four events and five photos. 100 chefs now have a source-listed venue.
- Chef cards share grid rows for headers, badges, venue details, links, expandable listings and footers. Keep inline size containment on the header wrapper so the card can inherit row sizes from the directory grid.
- Extra affiliations expand in place. A text search or a single matching chef opens additional current results automatically. Former affiliations keep their own control.
- Preserve the full frame, author credit and license link in both placements for the GFDL photograph.

## v0.10

- [Research notes](research/2026-12-29-v010.md) cover all 17 outstanding profiles. New pins for Sorelle in Charleston and Red Rooster Overtown in Miami show only the source-listed chefs.
- When a chef lacks a source-listed restaurant, the unfiltered card can show a verified event. Recurring local bookings take priority. Profiles retain the full schedule. Event links never create restaurant pins.
- Five more photos bring the total to 60. CC BY-ND photos must keep their full frame on cards and profiles. Preserve the original credit, source, title, and license URL. The online photo test checks for cropping and transformations.

## v0.11

- The [latest review](research/2026-12-29-v011.md) adds ten former affiliations, the dates for Malibu Food & Wine and membership restrictions for Đặc Biệt Supper Club. All 17 chefs without a confirmed current restaurant remain under review.
- In Chefs with all statuses selected, search by event title or place to find chefs without a listed restaurant. For state and city filtering, include the destination as `City, ST` or `Venue, City, ST` in a location segment separated by ` · `. Events never create restaurant pins.
- The two new photos bring coverage to 62 profiles. Only use photos whose terms allow commercial reuse. Check the original page for identity, creator, rights and required credits before adding metadata. The builder checks recognized license labels against their canonical links. Set `full_frame` to true to preserve an entire image in both placements. GFDL and CC BY-ND entries already use this display automatically.

## v0.12

- The [review of 17 chefs](research/2026-12-29-v012.md) confirms Harold Dieterle at Quello in Greenwich, Connecticut. 101 chefs have a current restaurant. The map now includes 138 restaurants in 64 destinations.
- Michael Mina’s Washington and New York Bourbon Steak branches have separate pins. Adam Sobel’s previous roles remain in the history section. Shota Nakajima’s Mottai dinner appears in the calendar.
- Paul Qui and David Viana bring photo coverage to 64 profiles. Keep the share-alike credit for Qui’s card crop. Preserve Viana’s publisher notice in both placements. The online portrait test checks notice display, credits and license links.

## v0.13

- The [December 30 review](research/2026-12-30-v013.md) covers the 16 chefs without a confirmed current kitchen. It adds Michael Mina’s Warfield in Ketchum, three Sun Valley events and three former affiliations.
- In `data/meta.json`, `additional_portraits` provides a second full-frame photo on four profiles. Use the same commercial reuse and credit checks as for the primary photo. The online test checks both images and their credits.
- For 53 chefs with initials, `photo_pages` links to a biography or gallery on the publisher’s website. Only use a link after checking the page shows the chef. Remove the link when adding a licensed portrait.
- Competition results and Instagram bring the preview to 118 chefs, 140 listed restaurants and 204 affiliations. See the [research notes](research/2026-12-30-competitions.md) and [priorities and checks](ROADMAP.md).

### Competition stamps and Instagram

Use `data/results.csv` for each season finish. The builder adds filter tags to the chef data. The card combines repeated finishes, while the profile links each season to its source. Use `runner-up` for a documented runner-up, including shared placements. Keep semifinals, fan favorites, and separate competition series distinct.

Use `data/instagram.csv` for a confirmed public account. Enter the lowercase handle without @, a supporting URL and the review date. Check that the account still belongs to the chef. If a personal account cannot be confirmed, omit the row. The profile loads Instagram’s own preview only after a visitor selects **Instagram posts**. Closing it removes the frame. The direct link also works independently. Instagram chooses which posts appear and may restrict embedding. No feed, images or tokens are stored.

The offline browser check substitutes a test frame. During release review, open real previews on mobile and desktop, try Escape and check that the direct link works when embedded content is unavailable.

## v0.14

Open **Events calendar** from the news panel, choose **Events** alongside Chefs, Venues and Map, or load `index.html#events`. A profile’s **View in calendar** link searches its chef. The back link returns to the filtered schedule after visiting a participant.

- The default agenda lists exact dates. Select a highlighted day or set an inclusive From and Through range. Month arrows jump to months with matching events. **All dates** clears the date range. Filters are in the URL and independent of the directory. Saved chefs uses the current browser’s favorites.
- **Flexible dates** lists recurring appearances and limited runs whose exact seatings need confirmation. A blank date means recurring. A month means the final advertised month. These entries never imply availability on a specific day. Trips and festivals appear on their start dates only.
- In `data/events.csv`, use `destination` for the city or regional trip grouping and `kind` for the event type. Keep the venue, local time with zone and access notes in the existing public title or location. Copy restrictions to `access` using the same wording separated by ` · ` for calendar highlights. Record when a sold-out status was checked. Keep private addresses out of the data.
- Set `start_time` to a 24-hour local time such as `18:30` for chronological sorting. Leave it blank for unconfirmed times and flexible dates. The date and IANA zone determine expiry. Guest appearances never create restaurant map pins.
- Edit `events.js`, `events.css` and `template.html`, then run the builder. Browser checks cover Sun Valley, mobile filters, favorite chefs, link targets and expired dates. No live ticket inventory is fetched.

## v0.15

- At 760 px and below, choose **Filters** beside search for destinations, grouped competition categories, states, cities, affiliation status and sorting. Remove individual selections with ×. Saved and Reset are available with the filters closed. The same controls preserve selections when resizing. Edit `mobile.css` and `mobile.js` and run the builder.
- The mobile calendar shows selected places, event types and date ranges even when the filter controls are closed. For a chef without a listed restaurant, **Upcoming appearances** opens the relevant calendar tab. A matching pop-up takes priority when searched by name.
- [December 30 review](research/2026-12-30-v015.md) adds five scheduled listings in Houston, three in New Orleans, and a New York dinner by Houston’s Jūn team. Ryan Prewitt joins the directory with Pêche Seafood Grill and a shared James Beard award. The snapshot has 119 chefs, 141 mapped venues, 35 scheduled listings and four flexible listings. Event counts decline as dates expire.

## v0.16 · My Trips

Open **My Trips** in the header or choose **+ Add to trip** on a listed restaurant or event. Create a named trip or select one you already have. The header count is the number of stops in the active trip. Each listing can appear once per trip. Set visit dates for restaurants. Scheduled events use their published dates, and flexible appearances stay under **Dates to decide**. **Map restaurants** limits the map to listed venues in the trip.

- Trips use the browser key `chefHubTrips.v1`, separate from chef favorites. Changes are local to the browser and site. If storage is blocked the page warns that edits last only for the session. File previews and the public site use separate storage.
- **Share trip** builds a read-only link from the public listing IDs. The link omits your trip name, visit dates, favorites, expired events and unavailable listings. Anyone with the link can see those public selections. Saving a copy creates a separate local trip. File previews provide a local preview link only, to avoid copying a local file path.
- **Calendar file** downloads an iCalendar snapshot. Confirmed event times use the venue time zone and are converted to UTC at build time. Without a confirmed time, exact dates and personal restaurant visits use all-day reminders. No duration is assumed. Recurring appearances, undated stops, expired events and unavailable listings are omitted. Downloads do not book a table or track schedule changes.
- Keep IDs in `data/events.csv` and `data/venues.csv` stable across edits. Assign a new lowercase, hyphenated ID for every new occurrence. Never reuse a removed ID. Saved trips flag missing entries and show expired appearances as past.
- Run `tests/trips.cjs` with the same Playwright setup as the directory checks. Pass a local HTTP URL to also exercise link copying fallback and storage updates across tabs. A [sample Gulf Coast trip](index.html#trips?stops=v-jun,v-peche,e-united-bludorn27,e-smoke-symposium27,e-buboy) opens without writing to storage.

## v0.17 · Restaurant reservations

Choose **With booking links** or a specific provider in the reservation filter. On phones, open **Filters** first. Use **Reserve** from a listed restaurant in the directory, a profile, map results or My Trips. Restaurant bookings and event tickets are separate. Pick your date and party size on the external site.

- Maintain one row per reviewed venue in [data/reservations.csv](data/reservations.csv). Verify the restaurant and street address, record the restaurant or provider evidence and use the general branch booking URL. Omit tracking codes, referral IDs, temporary event pages, dates and guest counts.
- The builder rejects duplicate branch links, unlisted venues, future review dates, mismatched provider hosts and unsupported URL formats. Add new formats to the checks only after confirming the provider and branch.
- The monthly research job flags pages to review. It never places a reservation. [Review notes and coverage](research/2026-12-30-v017.md) include the locations needing follow-up.

## v0.18 · Dining filters

Choose a cuisine, price range and dining experience in Chefs, Venues or Map. Open **Filters** first on a phone. Try **Houston, TX**, **Mexican** and **Brunch** together, then switch to the map. Add **Seafood** in place of **Mexican** to narrow the results to Caracol.

All active filters must match one location. Chef profiles show the complete set of tags, sources and review dates. My Trips keeps each stop’s dining details even when the directory filters change.

Maintain [data/dining.csv](data/dining.csv) by venue ID. Separate cuisines and experiences with a vertical bar and put the primary tag first. Use one to four dollar signs or leave the price empty. A separate price source is optional when the dining source supports the estimate. See the [review notes](research/2026-12-30-v018.md) for price bands, evidence and follow-up.

## v0.19 · Houston and New Orleans guides

Open a city guide from the directory or use `#guide/houston` or `#guide/new-orleans`. Filter the local restaurants, pick a restaurant on the Map tab or check Events for appearances and flexible dates. Use **Share guide** on an HTTP preview to copy the current view. File previews keep the local path private.

The guide takes listed branches, chef relationships, awards and appearances from the directory. Edit [guide notes](data/guide_notes.csv) to update dish suggestions and their sources. A new branch in a covered city appears automatically, even before a note is written. City introductions and the order of the first three restaurants are in [guides.js](guides.js).

[Review notes](research/2026-12-30-v019.md) cover the new tournament stamps, pricing and map limitations, and guide maintenance.

## v0.20 · Chicago, New York and two new winner filters

Open [Chicago](index.html#guide/chicago) or [New York](index.html#guide/new-york). Switch cities with the menu above the skyline. Switching clears local selections and keeps the original directory search. The New York guide includes Manhattan and Brooklyn. The directory still lists Brooklyn separately.

Choose **Hell’s Kitchen winner** or **Top Chef Masters winner**. Each profile links its season stamp to a source. The [competition results](data/results.csv) supply these categories automatically, so a chef with only a sourced win can leave the tags column blank. Keep Masters results separate from Top Chef.

[Review notes](research/2026-12-30-v020.md) explain competition coverage, restaurant sourcing and Chicago Restaurant Week.

## v0.21 · Chef research and portraits

Search for [Paul Niedermann](index.html#chef/paul-niedermann) to compare two Florida restaurants or [Ariel Fox](index.html#chef/ariel-fox) for three branches serving her menu. A menu development credit describes the food a guest can order. Check with the restaurant before planning a visit around a chef’s presence.

Maintain the dining note in [chefs.csv](data/chefs.csv) and its evidence and review date in [chef_reviews.csv](data/chef_reviews.csv). The profile displays the source beside the note. The monthly Find venue list includes that context for follow-up. Keep upcoming projects, alumni roles and guest dinners separate from current affiliations.

See [the research log](research/2026-12-30-v021.md) for the source decisions and new portrait credits.

## v0.22 · Dining inquiries, appearances and portraits

Visit [Christina Machamer](index.html#chef/christina-machamer) to ask about a Napa dinner or [Nini Nguyen](index.html#chef/nini) to check supper club membership. Inquiry links leave the site. Hosts confirm availability and access.

In [chef_reviews.csv](data/chef_reviews.csv), fill in both `action` and `action_url` for a direct link to a chef or host. Leave both empty when only the evidence is available. If the link also supplies the evidence, the profile shows it once alongside the review date. The monthly check includes these links and keeps chefs without public venues on the research list.

See the [v0.22 review](research/2026-12-30-v022.md) for appearances, past affiliations and image licenses.

## v0.23 · Profiles and event inquiries

[Tristen Epps](index.html#chef/tristen), [Shota Nakajima](index.html#chef/shota) and [Adam Sobel](index.html#chef/adam-sobel) have direct links for event inquiries. Check with the chef before planning a visit. See [Christina Machamer](index.html#chef/christina-machamer) for her new portrait or [Nini Nguyen](index.html#chef/nini) for both profile photos.

The builder checks that the second photo on a profile has a distinct image URL and original source. Review the [photo credits and research notes](research/2026-12-30-v023.md) before updating a source.

## v0.24 · Chefs without a listed restaurant

In **Chefs**, tap an underlined dining badge or choose **No listed restaurant** from **All statuses**. On a phone, open **Filters** first to see the status menu. Choose a group to narrow results. Group totals cover the directory, while the chef count reflects the other filters too.

Maintain `dining_group` in [chef_reviews.csv](data/chef_reviews.csv). Give each chef without a public restaurant one primary group. Leave this field blank for memorial profiles and anyone with a listed restaurant. Keep the dated evidence and any inquiry link even if the group changes. The builder checks coverage and matches upcoming restaurants to planned affiliations.

| CSV value | Directory filter | Monthly follow-up |
| --- | --- | --- |
| `private` | Private dining | Check inquiries, catering and membership rules |
| `upcoming` | Upcoming restaurants | Check dates, address and public service |
| `events` | Events only | Check appearances and update the calendar |
| `hiatus` | Restaurant hiatus | Check for a return to service or a guest appearance |
| `unresolved` | Research pending | Find a current restaurant or dining option |

The groups describe the evidence in Chef Hub. They do not guarantee availability. See the [review decisions and photo credits](research/2026-12-31-v024.md).

## v0.25 · Las Vegas and Los Angeles

Open [Las Vegas](index.html#guide/las-vegas) or [Los Angeles](index.html#guide/los-angeles) for nine restaurants each. Tap **Show on map** for a specific branch or **Events** for local appearances. The Las Vegas guide includes Henderson. The Los Angeles calendar includes Canoga Park and Malibu, which also remain individually selectable. When there are no upcoming listings, the guide offers a link to browse events across all destinations.

The six city guides have 71 sourced dining tips. Monthly checks now visit the source links in [guide_notes.csv](data/guide_notes.csv) and flag older notes for editorial review. See the [review decisions and photo credits](research/2026-12-31-v025.md) for 13 remaining research leads, nine former roles and eight more profile photographs.

## v0.26 · Chef research and photos

[Ariel Malone](index.html#chef/ariel-malone) has a documented private dining business. Availability is unconfirmed. [Matt Peters](index.html#chef/matt-peters) has a general inquiry link. See [the 13 research decisions and five additional photo credits](research/2026-12-31-v026.md).

For a chef under review or on a reported break, add the chef ID and a public HTTPS operator or local news page to [chef_watch.csv](data/chef_watch.csv). Include an alternate full name only when the chef uses one. The monthly report flags a matching name for manual review. Confirm the role and service dates before updating the directory. Monitoring stays active while the chef is in `unresolved` or `hiatus`. The watch list stays out of the published directory data.

## v0.27 · Lyon and profile galleries

Search [the calendar](index.html#events?q=Mathew%20Peters) for Matt Peters or Mathew Peters to find the 2027 Bocuse d’Or final. The competition runs January 24–25 in Lyon. The calendar lists its start date. [Cara Stadler](index.html#chef/cara-stadler) has five more former affiliations. See the [12 research decisions and eight photo credits](research/2026-12-31-v027.md).

Use the previous and next buttons on [Gordon Ramsay’s profile](index.html#chef/gordon) to cycle through three photographs and their credits. In [meta.json](data/meta.json), `additional_portraits` accepts one photo object or an ordered list per chef. The builder checks each photo’s attribution and commercial reuse license, rejects repeated image or source URLs within a gallery and writes the extra photos as lists in `directory.json`.

## v0.28 · Event inquiries and photo galleries

Under **Events only**, chefs with a direct inquiry link now show it on their directory card as well as their profile. On [Darnell Ferguson’s profile](index.html#chef/darnell), follow **Event inquiries at SuperChef** and choose **Book SuperChef** to ask about an appearance. A request does not secure tickets or reserve a table.

The [research notes](research/2026-12-31-v028.md) cover all 11 follow-ups, including the 10 still pending, three former affiliations, two more pages for monthly checks and seven new photographs. Fourteen chefs now have three-photo galleries.

## v0.29 · Mount Juliet and SpotOn

[Heather West](index.html#chef/heather-west) leads the kitchen at [Barrel House Restaurant & Bar](index.html#map/barrel-house-mj) in Mount Juliet, Tennessee. Search for the restaurant or choose **SpotOn** in the booking filter. **Reserve** opens the restaurant’s own booking provider. Saving it to My Trips keeps the booking link handy.

For SpotOn, follow the restaurant’s official booking link and check the branch name and street address. Save the stable `https://reserve.spoton.com/restaurant/<numeric ID>` URL without a date, party size or tracking codes. See the [research decisions and photo credits](research/2026-12-31-v029.md) for the ten follow-ups and eight additional gallery images.

## v0.30 · Restaurant hiatus

Use **Restaurant hiatus** for a dated public statement that a chef is taking a break from restaurants. Keep the chef under **Research pending** if the only evidence is a closure or an old biography. The monthly report checks for a return and flags appearances for manual review.

See [Cara Stadler’s profile](index.html#chef/cara-stadler) and [the nine research decisions and seven additional photo credits](research/2026-12-31-v030.md). Eight chefs remain under Research pending.

## v0.31 · Chef histories and profile photos

See **Former affiliations** on [Michael Wray’s profile](index.html#chef/michael-wray) for White Lotus and on [Kim Ryan’s profile](index.html#chef/kimberly-ann-ryan) for Yardbird in Las Vegas. The monthly watch now includes Foxwoods press releases and Traverse City news.

[Bobby Flay](index.html#chef/bobby), [Emeril Lagasse](index.html#chef/emeril) and [Nancy Silverton](index.html#chef/nancy) each have four photos. See [all eight research decisions and seven photo credits](research/2026-12-31-v031.md).

## v0.32 · Past appearances

Open [Kim Ryan’s profile](index.html#chef/kimberly-ann-ryan) to see the Northport dinners under **Past appearances**. Six profiles now show historical listings with dates, venues and sources. These entries stay out of the live calendar, My Trips and map.

Use [past_events.csv](data/past_events.csv) for selected historical appearances only. Include an exact date, an optional end date, chef IDs separated by `|`, title, location and an HTTPS source. The full date range must precede the directory revision date. Keep existing calendar IDs stable for saved trips. Moving expired calendar rows into this file automatically could break those links.

[Research notes and credits](research/2026-12-31-v032.md) cover all eight profiles, two external photo links and eight new gallery images.

## v0.33 · Ten new profiles

Start with [Tom Colicchio](index.html#chef/tom-colicchio), [Giada De Laurentiis](index.html#chef/giada-de-laurentiis) or [José Andrés](index.html#chef/jose-andres). Each new profile has a credited portrait, Instagram link and a place to visit. [New York](index.html#guide/new-york) gains five stops and [Las Vegas](index.html#guide/las-vegas) gains three. Look for Jaleo in Washington, DC.

The directory has 156 profiles, 166 current venues and 139 reservation links. The 176 embedded photos include portraits for 83 people and 93 gallery images. See [sources, credits and map precision](research/2026-12-31-v033.md).

## v0.34 · MasterChef and Food Network

Select **MasterChef winners** to browse all 17 champions of the first 16 U.S. seasons. Each profile links its season stamp to the result. [Jessica Bosworth](index.html#chef/jessica-bosworth) and [Jesse Rosenwald](index.html#chef/jesse-rosenwald) won Dynamic Duos together. In [results.csv](data/results.csv), each has a separate row for season 15.

Select **Food Network** for 24 featured personalities. Choose a profile to follow its show link, or search the directory by show name. Each row of [food_network.csv](data/food_network.csv) identifies one representative show and the network source. Plain text search also finds references in biographies. Keep competition results separate from these credits.

The 180 profiles have 90 embedded lead portraits and 90 external photo links. The galleries contain 94 additional pictures. The directory covers 173 mapped venues in 77 destinations with 144 reservation links. See the [research notes and photo credits](research/2026-12-31-v034.md).

## v0.35 · New restaurants and portraits

Explore [New Orleans](index.html#guide/new-orleans) through [Edgar “Dook” Chase IV](index.html#chef/dook-chase), [Leah Chase](index.html#chef/leah-chase) and [John Folse](index.html#chef/john-folse). Search for either Dook Chase or Edgar Chase IV. Leah’s profile preserves her historical role at Dooky Chase’s Restaurant. Bookings appear on the current listing.

The 195 profiles include 104 lead portraits and 91 external photo links. With 98 gallery images, the directory displays 202 photos. There are 187 mapped dining stops and 153 reservation links across 79 destinations. Airport entries show the terminal or concourse. Confirm access before making travel plans.

See the [restaurant sources, awards and image credits](research/2026-12-31-v035.md).

## v0.36 · 205 chefs

Find [Aaron Franklin](index.html#chef/aaron-franklin) in Austin with the Barbecue filter, or [Michael Solomonov](index.html#chef/michael-solomonov) in Philadelphia with Israeli. The [New York guide](index.html#guide/new-york) adds Bungalow, Sushi Nakazawa and Benoit. The [Chicago guide](index.html#guide/chicago) adds The Publican.

All ten new profiles have credited portraits and mapped restaurants. The directory now has 197 mapped stops, 162 reservation links and 81 destinations. There are 114 lead portraits, 98 gallery images and 91 external photo links.

See the [restaurant sources, map precision, awards and portrait credits](research/2027-01-01-v036.md).

## v0.37 · Austin and Nashville

The [Austin guide](index.html#guide/austin) has 11 stops. Filter by **Barbecue** to compare Franklin Barbecue and KG BBQ. The Events tab links to Kareem El-Ghayesh’s brisket and lamb classes at Oddwood Brewing. In the [Nashville guide](index.html#guide/nashville), explore eight restaurants, including Prince’s Hot Chicken, International Market and Henrietta Red. Check Henrietta Red’s closing plans before making a spring trip.

The directory has 225 chefs, 216 mapped dining stops, 178 booking links and eight city guides. The new profiles add 12 lead portraits, two gallery photos and eight external photo links. See [research and credits](research/2027-01-01-v037.md) for sources, photo terms and follow-up dates.

For Toast Tables bookings, use the branch’s own time picker at `tables.toasttab.com`. Keep reservation URLs free of personal details, dates and tracking parameters.

## v0.38 · San Francisco and Miami

The [San Francisco guide](index.html#guide/san-francisco) covers 16 stops. Try the small plates at State Bird Provisions or plan a Chinatown banquet at Mister Jiu’s. The [Miami guide](index.html#guide/miami) covers 15 restaurants across Miami, Miami Beach, Coral Gables and Surfside. Its Events tab includes appearances listed under Miami area in the calendar. Save a restaurant and an appearance to the same trip.

Chef Hub now has 250 chefs, 240 mapped restaurants, 200 reservation links and ten city guides. The 25 new profiles add 13 lead portraits, three gallery photos and 12 links to external photo pages. See the [restaurant sources, awards and photo credits](research/2027-01-01-v038.md).

## v0.39 · Seattle and Portland

The [Seattle guide](index.html#guide/seattle) covers 13 stops, including two in Bellevue and one past security at SeaTac. Try the **Airport dining** filter to find Sam Choy’s counter. The Events tab includes the September 2027 sailing of Chefs Making Waves.

In the [Portland guide](index.html#guide/portland), explore nine restaurants from kann to Le Pigeon. Choose **Thai** to see Nong’s Khao Man Gai and Langbaan together. Add **Tasting menu** to narrow the list to Langbaan.

The directory has 275 chefs, 264 mapped restaurants, 220 direct booking links and 12 guides. The photo collection now includes 147 lead photos and 111 gallery images. See the [restaurant sources, awards and photo credits](research/2027-01-01-v039.md).

## v0.40 · Boston and Philadelphia

The [Boston guide](index.html#guide/boston) has 15 stops. Choose **Middle Eastern** to compare Oleana in Cambridge with Sarma in Somerville. The Events tab includes six winter classes with Ana Sortun and Andy Husbands. Check the class address before you go. The Smoke Shop hosts these classes at Assembly Row in Somerville, while the dining guide features the Seaport restaurant.

Explore 13 stops in the [Philadelphia guide](index.html#guide/philadelphia), from Kalaya in Fishtown to Lark in Bala Cynwyd. Choose **Vegan** to see Vedge and both chef profiles. Saving the restaurant adds one stop to My Trips.

The directory now includes 300 chefs, 285 mapped restaurants, 239 direct booking links and 14 guides. Eight new profile photos and 11 gallery images bring the collection to 277. See the [restaurant sources, appearances, awards and photo credits](research/2027-01-01-v040.md).

## v0.41 · Near Me, Washington, DC and Atlanta

Choose **Near Me** in the directory, then select **Use my location** or pick one of 90 cities. Nearby restaurants appear closest first. Start with 10 miles or choose 1, 5, 25, 50 or 100 miles. Use the cuisine, price, booking and chef filters to narrow the list. Switch to the map to explore destinations or to chefs to see the closest matching branch first.

- **Distance** is a straight-line estimate from the position supplied by your browser or a Census reference point for the selected city. Street and property pins are approximate. Use Directions to check the actual route.
- **Privacy** is built into the search. Chef Hub requests one position only when you press the location button. It calculates distances locally and keeps them in memory. The app never adds your position to its URLs, saved trips or browser storage. Clear & close, Reset or reload to discard the distances. Browser location permission is managed separately in your browser settings.
- **Testing** uses simulated coordinates in Chromium with a secure test origin. The [Near Me suite](tests/nearby.cjs) checks distance order, radius changes, maps, filters, mobile layouts, permission errors, late responses and reset behavior. The city picker works even if device location is unavailable. See [nearby.js](nearby.js) and [nearby.css](nearby.css).

The [Washington, DC guide](index.html#guide/washington-dc) includes 16 restaurants in the District. The [Atlanta guide](index.html#guide/atlanta) includes 14 stops across Atlanta, Decatur and Norcross. The Events tab lists a March 2027 dinner at Some Luck with Talat Market’s chefs.

The directory has 325 chefs, 307 mapped restaurants, 261 reservation links and 16 city guides. The collection includes 163 lead photos and 129 gallery photos. See the [restaurant sources, appearances, awards and photo credits](research/2027-01-01-v041.md).

## v0.42 · My Dining Passport, Dallas–Fort Worth and Denver

Open [My Dining Passport](index.html#passport) or choose **Log visit** on a restaurant, profile, map, city guide or personal trip. Choose the day you ate there. You can leave a private note, rate the meal from one to five stars and return later to edit or delete the visit. Search by chef, restaurant, city or note and sort by date or rating.

- Every visit counts. Restaurant branches, chefs and cities each count once. A meal at Jūn counts for one restaurant and two chefs. The app records the listed chef affiliations at the time you log the visit. These are not historical staffing records.
- Planning a stop in My Trips has no effect on the Passport. Shared trip links and calendar downloads exclude the visit journal.
- The [Passport](passport.js) stores entries under `chefHubPassport.v1` in this browser’s local storage. Anyone using this browser profile can see them. Clearing site data removes them. Preview and public site entries are separate. There is no account or cross-device sync.
- The [Passport browser tests](tests/passport.cjs) exercise repeat visits, date limits, controls, sharing and storage failures. Pass a served URL to exercise conflicts between browser tabs.

The [Dallas–Fort Worth guide](index.html#guide/dallas-fort-worth) covers 18 restaurants in Dallas, Farmers Branch, Fort Worth and Plano. The [Denver guide](index.html#guide/denver) has 12 across Denver, Aurora and Boulder. The new Cooking lessons filter links to Ming Tsai’s show and Jacques Pépin’s video library.

The directory now has 350 chefs, 329 mapped restaurants, 282 reservation links and 18 city guides. The [research and photo credits](research/2027-01-01-v042.md) cover the new listings, including five new lead portraits and six gallery photos. That brings the collection to 168 lead portraits and 135 gallery photos.

## v0.43 development · San Diego and Minneapolis

Each new guide has 13 restaurants, an interactive map and an events tab. The [San Diego guide](index.html#guide/san-diego) includes Carlsbad and Oceanside. The [Minneapolis guide](index.html#guide/minneapolis) includes Saint Paul. Look for Waite & Sea in the San Diego calendar on January 5, 12 and 19, 2027. Check the organizer for availability.

The directory now covers 375 chefs, 351 mapped restaurants, 303 reservation links and 20 guides. Martin Yan, Jamie Oliver and Nigella Lawson join the Cooking lessons filter. Three lead portraits and eight additional photos bring the collection to 314 images. See the [sources and credits](research/2027-01-01-v043.md).
