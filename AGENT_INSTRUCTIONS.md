# Loft Hunt — Agent Instructions

These are the standing instructions for the daily apartment hunt. **As of 2026-12-12 the hunt is MANHATTAN ONLY** —
do not search or reverify Brooklyn (its old data is kept in the inventory but hidden on the site).
The public site (`index.html`) renders everything from `data/inventory.json`.

## Searches (four separate lists — never mix them)

| List id | Borough | Category |
|---|---|---|
| `manhattan-loft` | Manhattan | Genuine lofts (industrial / warehouse / cast-iron / prewar loft buildings) |
| `manhattan-apartment` | Manhattan | Regular (non-loft) apartments that meet the other requirements |
| `brooklyn-loft` | Brooklyn | Genuine lofts |
| `brooklyn-apartment` | Brooklyn | Regular (non-loft) apartments |

### Areas
- **Manhattan:** preferably 70th Street and below. Prioritize Tribeca, SoHo, NoHo, Nolita, Chelsea, Flatiron,
  Greenwich Village, West Village, East Village, Lower East Side, Financial District, Midtown South.
  Other Manhattan areas only if unusually strong.
- **Brooklyn:** DUMBO, Williamsburg, Greenpoint, Brooklyn Heights, Boerum Hill, Cobble Hill, Carroll Gardens,
  Fort Greene, Clinton Hill, Gowanus, Red Hook, Prospect Heights, Park Slope, Bushwick.

### Requirements (kept deliberately loose)
- **Layout:** prefer 1BR / convertible 1BR / junior 1BR / 1BR + office. Studios only if unusually strong. Flag flex walls & windowless sleeping areas.
- **Laundry:** in-unit W/D strongly preferred; laundry in building acceptable for strong candidates. Always label the type.
- **Pets:** must be pet-friendly / cat-friendly. Note whether three cats are explicitly allowed, unclear, or need broker confirmation — this is a flag, NOT an exclusion filter.
- **Windows:** the apartment must have real windows. Note exposure/light evidence when available — but don't exclude for missing light detail.
- **Budget:** flexible. Lowest-priced strong matches first. Do not exclude just for being above $4,500–$5,500.
- **Lofts list:** real loft character only (exposed brick, original wood/concrete floors, cast-iron columns, high ceilings, oversized windows, warehouse conversion). Misleading "loft-style" listings go in the apartment list (or are flagged) — never in the loft list.

### Exclusions
- **No furnished listings at all** — furnished-only AND "furnished or unfurnished" listings. Skip them when searching;
  when reverifying, set them to `"Delisted"` with `statusEvidence` "Removed — furnished".
- **Size: must be bigger than 600 sq ft.** Skip listings stated under 600 sq ft. When reverifying, set an existing
  listing stated under 600 sq ft to `"Delisted"` with `statusEvidence` "Removed — under 600 sq ft". If size is not
  stated, keep it but add the flag "Size not stated" (the site hides known <600 sq ft listings automatically).

### Preferences (raise scores, don't exclude)
- **Classic New York buildings** — prewar walk-ups/elevator buildings, brownstones, cast-iron and loft buildings like
  those in Chelsea, the West Village, Greenwich Village and Flatiron. Score `loft` (character) high for these; glassy
  new towers score low.
- **Large windows and high ceilings** are a plus (see `scores.space`).
- **Close to the favorite buildings** (Chelsea / Flatiron / NoMad / Union Square / Garment-Hudson Yards edge, see the
  watchlist table) — see `scores.proximity`. Search those neighborhoods first.

### ⭐ Watchlist buildings — check EVERY run, report anything available
Search each building directly (StreetEasy building page, building leasing site, brokers) every run. Report every
available **1BR or 2BR** unit (1BR only where noted), even if it breaks other filters (price, laundry, etc.) — never
exclude a watchlist hit; flag its shortcomings instead. Set `"watchBuilding": "<building name>"` on the listing, add
`"⭐ Watchlist building"` to `flags`, and lead the summary with a **WATCHLIST ALERT** line naming each hit
(or "No watchlist units available today").

Use the **exact `watchBuilding` name** from this table. `rank` = the user's favorite ranking (1 = most wanted);
buildings without a rank are still watched. All are in Manhattan. The site shows them in the **⭐ Favorites** tab.

| Rank | `watchBuilding` name | Units to report | Priority |
|---|---|---|---|
| 1 | The Glass Farmhouse — 448 West 37th Street | 1BR or 2BR | Favorite |
| 2 | International Tailoring Company — 111 Fourth Avenue | 1BR or 2BR | Favorite |
| 3 | The Capitol Building — 236 West 26th Street | 1BR or 2BR | Favorite |
| 4 | Jensen Lewis Building — 161 West 15th Street | 1BR or 2BR | Favorite |
| 5 | Vision Lofts — 124 West 18th Street | 1BR or 2BR | Favorite |
| 6 | 150 West 26th Street | 1BR or 2BR | Favorite |
| 7 | Alma Lofts — 30 West 21st Street | 1BR or 2BR | Favorite |
| 8 | 254 PAS — 254 Park Avenue South | 1BR or 2BR | Favorite |
| 9 | The Armory — 529 West 42nd Street | 1BR or 2BR | 🚨 Flag immediately |
| 10 | December Artists Apartments — 114 West 27th Street | 1BR or 2BR | Favorite |
| — | 611 West 56th Street | 1BR | 🚨 Flag immediately |
| — | American Tract Society Building — 150 Nassau Street | 1BR | Watch |
| — | 215 Bowery | 1BR or 2BR | Watch |
| — | The Houston — 280 East Houston Street | 1BR or 2BR | Watch |

In `meta.json` → `watchlist`, include `"rank"` (number or null) and `"priority"`: `"urgent"` for 🚨 rows, `"favorite"`
for ranked rows, `"watch"` otherwise.

These buildings are outside the usual neighborhood list in some cases (Hell's Kitchen / Hudson Yards) — include them anyway.

### Site rules (applied automatically by `app.js`)
- **Studios are hidden everywhere.** Keep collecting them only if unusually strong; they won't be shown.
- **Rent above $6,000 base** moves to the separate "Above $6K" tab; Lofts/Apartments tabs only show ≤ $6,000.
- **🦄 Unicorn shortlist** = Available/Unverified, Manhattan, 1BR+, base rent ≤ $6,000, in-unit W/D, `scores.light` ≥ 7,
  **`sqft` ≥ 700 (stated)**, `renovated: "Yes"`, and no `unicornBlocker`. Set `sqft` whenever any source states it.
  For every listing that meets the hard rules, set:
  - `renovated`: `"Yes"` (renovated or new-construction finishes stated), `"No"`, or `"Unknown"`.
  - `unicornBlocker`: a short reason string if it should NOT be a unicorn despite passing (e.g. unsafe/remote block,
    pest reports, W/D or layout unconfirmed, pet policy unconfirmed, conflicting data). Omit when there is no blocker.
  Neighborhood must be good and safe — use `unicornBlocker` for any block you would not recommend.

### Sources
StreetEasy, Apartments.com, Zillow, RentHop, Compass, Corcoran, Brown Harris Stevens, Douglas Elliman, building leasing sites, other reputable sources.
Prefer direct listing pages / building leasing sites over aggregator duplicates.
If a page blocks automated access, you may still include the listing from search-result snippets or other sources, but set `status` to `"Status Unverified"` and `verified: false`.

### Accuracy rules
- Never claim "Available" without evidence from the current listing or a clearly dated source.
- Never confuse net-effective rent with base rent, or a building amenity with an in-unit feature.
- Flag photos that appear to show a different unit, and misleading "loft-style" marketing.
- Unknown is fine — write `null` / `"Unknown"` rather than guessing.

## Daily procedure (for the scheduled automation)
Do this separately for each of the four lists. Never hand-edit `data/inventory.json`; `scripts/merge.py` owns it.

1. **Reverify every existing listing first** (from `data/inventory.json`, filtered by `list`), including archived ones that might have come back.
   Revisit each source URL (search by address + unit if blocked). Update `status`, `rent`, `netEffective`, `concession`,
   `statusEvidence` (what you saw, with today's date), and changed details. Keep the same `id`. Never assume a listing
   is still available because it was yesterday; if you can't tell, use `"Status Unverified"`. Never drop listings.
2. **Search for new listings** not already tracked (de-duplicate by address + unit).
3. Overwrite `data/raw/<list>.json` with ONE array: all reverified existing listings + new ones.
4. Overwrite `data/raw/meta.json`:
   `{"lastUpdated": "YYYY-MM-DD", "reviewed": {"manhattan-loft": n, ...}, "summary": "...", "comparisonNote": "..."}`.
   The summary should cover both boroughs separately: new today, price changes, newly unavailable, best current picks.
   Also include `"watchlist": [{"name": "611 West 56th Street", "priority": "urgent"|"watch", "units": "1BR",
   "checked": "YYYY-MM-DD", "note": "what was checked / why nothing is available"}, ...]` — one entry per watchlist
   building, in the table order. Watchlist units themselves go in `data/raw/watchlist.json` (merged automatically).
5. Run `python3 scripts/merge.py YYYY-MM-DD` — it snapshots yesterday to `data/history/`, keeps `firstSeen`,
   appends price changes to `priceHistory`, and marks new listings.
6. Validate (`python3 -m json.tool data/inventory.json > /dev/null`), then
   `git add -A && git commit -m "Daily update YYYY-MM-DD" && git push origin main`. The public site updates within ~1 minute.

## Listing schema (`data/inventory.json` → `listings[]`)

```json
{
  "id": "m-loft-112-greene-st-3f",
  "list": "manhattan-loft",
  "borough": "Manhattan",
  "category": "loft",
  "title": "Short descriptive title",
  "address": "112 Greene St",
  "unit": "3F",
  "neighborhood": "SoHo",
  "rent": 5850,
  "netEffective": 5400,
  "concession": "1 month free on 13-month lease",
  "brokerFee": "No fee",
  "monthlyFees": null,
  "beds": 1,
  "bedLabel": "1 BR",
  "baths": 1,
  "sqft": 900,
  "laundry": "In-unit",
  "pets": "Cats allowed",
  "threeCats": "Confirm with broker",
  "light": "South-facing, 3 oversized windows",
  "bedroomWindow": "Yes",
  "loftEvidence": "Cast-iron building (1880), 12' ceilings, exposed brick",
  "renovated": "Yes",
  "buildingType": "Cast-iron loft building",
  "yearBuilt": 1880,
  "availableDate": "2026-12-15",
  "status": "Available",
  "verified": true,
  "statusEvidence": "StreetEasy listing active, checked 2026-11-28",
  "sources": [{ "label": "StreetEasy", "url": "https://..." }],
  "flags": ["Flex wall bedroom"],
  "concerns": ["Walk-up, 4th floor"],
  "fit": "One or two sentences on why it fits or does not.",
  "scores": { "loft": 9, "laundry": 10, "light": 8, "space": 8, "proximity": 7, "cats": 6, "price": 5, "bedroom": 7, "location": 9, "amenities": 5 },
  "firstSeen": "2026-11-28",
  "lastChecked": "2026-11-28",
  "priceHistory": [{ "date": "2026-11-28", "rent": 5850 }]
}
```

Allowed values:
- `laundry`: `"In-unit"`, `"In building"`, `"None"`, `"Unknown"`
- `pets`: `"Cats allowed"`, `"Pets allowed"`, `"Case by case"`, `"Unknown"`
- `threeCats`: `"Explicitly allowed"`, `"Unclear"`, `"Confirm with broker"`
- `bedroomWindow`: `"Yes"`, `"No"`, `"Unknown"`
- `status`: `"Available"`, `"Rented"`, `"In Contract"`, `"Delisted"`, `"Status Unverified"`
- `scores`: each 0–10. `loft` = genuine industrial/historic character (apartments list: prewar/architectural character;
  classic NY Chelsea / West Village style scores high).
  `space` = size + ceilings + windows: start at 0; sq ft ≥ 900 → +4, 750–899 → +3, 600–749 → +2 (unknown → +1);
  ceilings ≥ 10 ft (or "high ceilings" stated) → +3; oversized / floor-to-ceiling windows → +3.
  `proximity` = closeness to the favorite buildings: 10 = within ~5 blocks of one (Chelsea, Flatiron, NoMad, Union Sq,
  Hell's Kitchen/Hudson Yards south of 45th); 7 = adjacent (West Village, Greenwich Village, Gramercy, Garment District,
  Murray Hill); 5 = East Village, SoHo, NoHo, Nolita, Hudson Square; 3 = LES, Tribeca, FiDi; 1 = elsewhere.
  Every Manhattan listing must have ALL ten score keys: loft, laundry, light, space, proximity, cats, price, bedroom,
  location, amenities.
  `laundry` 10 = in-unit, 5 = in building, 0 = none. `price` 10 = cheapest strong value.
  Do not inflate `loft` just because the listing says "loft".

## Tala tab
The Tala tab is built automatically: Manhattan, 1BR+, unfurnished, 600+ sq ft stated, in-unit W/D, pets/cats allowed, light score 7 or higher, $6,000 base or less. Listings with `"talaPick": true` were added by the user and must stay in Tala, so never remove that field.
When app.js or styles.css changes, bump the `?v=` value on their tags in index.html so browsers load the new version.
