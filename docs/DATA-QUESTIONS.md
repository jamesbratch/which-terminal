# Data questions for the site owner

Created during the Phase 2 migration (2026-12-02). Nothing listed here was changed in the data unless it says so.
Edit `data/airports/*.json` / `data/airlines.json` to resolve, then run `npm run validate`.

## Disputed rows (status `"disputed"`, values unchanged)

These render normally, with the line *"Terminal for this airline may vary — confirm with the airline before travel."*

| Airport | Airline | Current value | Question |
|---|---|---|---|
| BKK | Thai AirAsia X (XJ) | `SAT1` (SAT-1 Concourse), flightType `any`, note "Intl budget long-haul (Check-in Main Terminal Row N)." | XJ is also listed at **DMK T1**. Which flights use which airport? Needs route-level `exceptions` or removal from one airport. |
| DMK | Thai AirAsia X (XJ) | `T1`, flightType `any`, note "Medium/long-haul budget (Japan, Korea, Australia)." | See above. |
| BKK | British Airways (BA) | `SAT1`, note "London Gatwick (Check-in Main Terminal)." | BA's Bangkok service is generally from London **Heathrow**. Is the note wrong, and is SAT-1 correct? |
| DMK | Bangkok Airways (PG) | `T2`, flightType `domestic`, note "Boutique service to Koh Samui (USM)." | Bangkok Airways normally operates from BKK. Does it fly from DMK at all? |

## Decisions applied in the migration

| Item | Applied |
|---|---|
| Jetstar Asia (3K) at MNL T3 | **Removed.** Ceased operations 31 July 2025 ([Jetstar](https://www.jetstar.com/au/en/jetstar-asia-information)). |
| JQ "Jetstar" (MNL) / "Jetstar Airways" (BKK) | Merged by IATA code as **Jetstar Airways** (`jetstar-airways`), alias "Jetstar". Jetstar Japan (GK) kept separate. |
| JX "STARLUX Airlines" / "Starlux Airlines" | Merged as **STARLUX Airlines** (`starlux-airlines`). |
| Cebu Pacific check-in close | Override domestic 45 / international 60 min ([Daily Tribune, 15 Dec 2024](https://tribune.net.ph/2024/12/14/ceb-issues-peak-holiday-travel-reminders)). The article is two years old; worth re-checking. |

## Unsourced editorial values (status `"unverified"` / kind `"editorial"`)

| Where | Value | Used by |
|---|---|---|
| MNL `mnl-t1-t2-to-t3` | T1/T2 ↔ T3 about 30–60 min by Grab/taxi | page text; calculator uses 60 |
| DMK `dmk-t1-t2` | T1 ↔ T2 3–5 min indoor walk | page text; calculator uses 5 |
| `bkk-dmk-shuttle.advice` | allow at least 3.5–4 h with checked bags | page text |
| all `processDefaults` | deplane 15, arrival immigration 45, baggage 30, same-terminal 10, check-in close 45/60 | calculator |

## Coverage (after migration)

- 147 assignments. **None show "Last checked"**, because none has both a source URL and a date.
- The 12 MNL rows that the NNIC scraper auto-appended have the NNIC source URL but `checkedOn: null` (date unknown). From now on the weekly audit sets `checkedOn` to the run date for every MNL row the live list confirms.
- 135 rows have no source at all (all BKK and DMK rows, and 44 MNL rows).
- All 90 airlines have `indexable: false` (noindex, not in the sitemap). Switch one on once its page has ~150+ words of human-written content.

## Other observations (no action taken)

- CebGo (DG) is shown at MNL T2. The Cebu Pacific article above also says DG flights use T2, which is consistent.
- The same article says CEB check-in counters are in Aisles A and B of NAIA T3. This was **not** added as `checkInArea` (not requested); add it if you want it shown.
