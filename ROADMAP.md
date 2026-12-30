# Chef Hub priorities after v0.13

## 1. Events and appearances · v0.14 preview

The Events view includes a calendar, trip date filters, destination groups, event types, Saved chefs, flexible schedules and organizer links. The Sun Valley weekend test covers both January 28 appearances and the private January 30 dinner.

- Next, review upcoming ticket availability against the organizer pages. Record the date for any sold-out status.
- Add more confirmed events near Houston and New Orleans. Keep undated pop-ups under Flexible dates.
- Consider calendar export once start times, duration and cancellation updates can be kept accurate.

## 2. Simplify browsing on a phone

- Group the competition filters under show names. Keep an active filter summary, result count, Saved and Reset visible. Test at 320 px and with keyboard navigation.
- Keep the first restaurant visible on short cards. Move long histories to profiles and preserve scroll position when returning from the map.
- Give a chef with events but no listed venue an **Upcoming appearances** shortcut. Show the next booking above the restaurant research note.

## 3. Make a saved list useful for a trip

- Let visitors save venues and events as well as chefs. Start with local browser storage and preserve existing chef favorites.
- Offer a shareable itinerary link containing only explicitly selected public entries. Add calendar export for dated events and official reservation links where confirmed.
- Filter the map to that list and separate a restaurant pin from a temporary guest event. Avoid exposing private addresses.

## Editorial and maintenance checklist

| Cadence | Existing behavior | Recommended follow-up |
|---|---|---|
| Weekly | The site hides expired dated events. | Recheck the next 30 days against organizers, including cancellations and sold-out dinners. Verify pop-up leads from social posts before listing them. |
| First of each month | [GitHub Actions](.github/workflows/research.yml) is configured for 11:17 UTC. It builds, tests and produces a review report retained for 40 days. | Confirm the run succeeded. Review urgent flags first, then changed addresses, new openings and the 16 chefs without a current venue. Record the source and review date for every confirmed change. |
| Monthly | The builder checks handle format and photo licenses. The browser suite checks generated links. | Check live account identities and external photo pages. Sample Instagram previews, replace stale handles, repair dead sources and prioritize licensed portraits for chefs with initials. |
| Every 90 days | The review queue flags aging address and affiliation checks. | Confirm the exact branch, chef role, service status and map pin. Archive old affiliations and keep a source for each decision. |
| After each finale or award announcement | Season results and awards are maintained in CSV files. | Verify winners and shared runners-up. Keep James Beard awards with their recipients and Michelin stars with the specific venue and year. |
| Before and after a release | Build and browser checks are available locally. | Review changes on dev, run the tests, publish on approval, then check the live version, mobile layout, profiles, Instagram fallback, favorites and real map tiles. |

The monthly job reports leads for review. It does not edit or publish the directory. A failed web request alone is insufficient evidence that a restaurant closed.
