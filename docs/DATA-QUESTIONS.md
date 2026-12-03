# Data questions for the site owner

Created during the Phase 2 migration (2026-12-02); updated 2026-12-03 with the owner's decisions.
Edit `data/airports/*.json` / `data/airlines.json` to resolve items, then run `npm run validate`.

## Open questions

| Airport | Airline | Current value | Question |
|---|---|---|---|
| BKK | Thai AirAsia (FD) | `MAIN`, flightType `domestic`, effective from 2026-10-01, status `unverified` | Added from the AirAsia newsroom (27 Aug 2026), which confirms BKK–Chiang Mai/Phuket/Krabi from 1 Oct 2026 but **does not name a terminal**. Main Terminal is inferred (SAT-1 handles international flights only). Confirm the terminal to set status `confirmed`. Because the row has a source URL and date, it shows "Last checked 3 Dec 2026 · Source". |
| BKK | British Airways (BA) | `SAT1`, note "London Gatwick (Check-in Main Terminal).", status `unverified` | The route is confirmed (see below), but **SAT-1 is unsourced**. Add a source for the terminal to confirm it. |

No rows are `disputed` any more.

## Decisions applied

| Date | Item | Applied |
|---|---|---|
| 2026-12-02 | Jetstar Asia (3K) at MNL T3 | **Removed.** Ceased operations 31 July 2025 ([Jetstar](https://www.jetstar.com/au/en/jetstar-asia-information)). |
| 2026-12-02 | JQ "Jetstar" (MNL) / "Jetstar Airways" (BKK) | Merged by IATA code as **Jetstar Airways** (`jetstar-airways`), alias "Jetstar". Jetstar Japan (GK) kept separate. |
| 2026-12-02 | JX "STARLUX Airlines" / "Starlux Airlines" | Merged as **STARLUX Airlines** (`starlux-airlines`). |
| 2026-12-02 | Cebu Pacific check-in close | Override domestic 45 / international 60 min ([Daily Tribune, 15 Dec 2024](https://tribune.net.ph/2024/12/14/ceb-issues-peak-holiday-travel-reminders)). The article is two years old; worth re-checking. |
| 2026-12-03 | Thai AirAsia X (XJ) | **Removed from BKK.** DMK T1 kept, status `confirmed`, checkedOn 2026-12-02 ([AirAsia: all operations back to Don Mueang from 1 Oct 2024](https://newsroom.airasia.com/news/thai-airasia-x-to-move-all-flight-operations-back-to-don-mueang-airport-from-1-october-2024)). The BKK SAT-1 card, which named Thai AirAsia X, now says "e.g., Emirates, Thai VietJet". |
| 2026-12-03 | British Airways (BA) at BKK | "London Gatwick" note is correct: BA flies LGW–BKK, year-round from summer 2026 ([BA Media Centre](https://mediacentre.britishairways.com/news/21082025/british-airways-2026-summer-schedule-takes-off-boosting-flights-to-destinations-including-bangkok-miami-and-jamaica)). Status `disputed` → `unverified`. The URL is stored with `checkedOn: null`, so no "Last checked" line is shown (it backs the route, not the terminal). |
| 2026-12-03 | Bangkok Airways (PG) at DMK T2 (domestic) | Correct (Koh Samui). Status `confirmed`, checkedOn 2026-12-02 ([Bangkok Airways: Samui–Don Mueang](https://www.bangkokair.com/flightdeals/view/samui-don-mueang)). |
| 2026-12-03 | Thai AirAsia (FD) at BKK | Was missing; **added** as domestic (see open question above). Still listed at DMK T1 (international) and T2 (domestic). |
| 2026-12-03 | Calculator defaults | Approved as they are (see below). |

## Editorial values (kind `"editorial"`)

| Where | Value | Used by | Status |
|---|---|---|---|
| MNL `mnl-t1-t2-to-t3` | T1/T2 ↔ T3 about 30–60 min by Grab/taxi | page text; calculator uses 60 | unsourced estimate |
| DMK `dmk-t1-t2` | T1 ↔ T2 3–5 min indoor walk | page text; calculator uses 5 | unsourced estimate (kept by owner) |
| `bkk-dmk-shuttle.advice` | allow at least 3.5–4 h with checked bags | page text | our recommendation |
| all `processDefaults` | deplane 15, arrival immigration 45, baggage 30, same-terminal 10, check-in close 45/60 | calculator | **approved by owner 2026-12-03** |

## Coverage

- 147 assignments (MNL 56, BKK 71, DMK 20).
- **3 rows show "Last checked"** (source URL + date): Thai AirAsia X at DMK, Bangkok Airways at DMK, Thai AirAsia at BKK.
- 13 rows have a source URL but no date: the 12 MNL rows auto-appended by the NNIC scraper, plus British Airways at BKK (route-only source). From now on the weekly audit sets `checkedOn` to the run date for every MNL row the live list confirms.
- 131 rows have no source at all.
- All 90 airlines have `indexable: false` (noindex, not in the sitemap). Switch one on once its page has ~150+ words of human-written content.

## Other observations (no action taken)

- CebGo (DG) is shown at MNL T2. The Cebu Pacific article above also says DG flights use T2, which is consistent.
- The same article says CEB check-in counters are in Aisles A and B of NAIA T3. This was **not** added as `checkInArea` (not requested); add it if you want it shown.
