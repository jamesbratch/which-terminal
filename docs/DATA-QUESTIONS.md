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
| 2026-12-15 | PAL Express (2P) on the NNIC list | Merged into Philippine Airlines (`mergedIata: ["2P"]` in `data/airlines.json`). The weekly audit counts 2P as PR and never adds it back; `npm run validate` fails if any airline uses 2P again. |
| 2026-12-15 | NAIA Terminal 4 | Closed to passenger operations (owner). Not in `mnl.json`; the scraper drops T4 entries and the audit never assigns a terminal that isn't in `mnl.json`. |
| 2026-12-15 | Weekly audit confirmations of 14 Dec 2026 | Applied from `auto-terminal-update` @ `124bcbb` to the 48 MNL rows whose terminal matched (its PAL Express row was not taken). Don't merge that branch as it stands: it re-adds `pal-express`. |

## Editorial values (kind `"editorial"`)

| Where | Value | Used by | Status |
|---|---|---|---|
| MNL `mnl-t1-t2-to-t3` | T1/T2 ↔ T3 about 30–60 min by Grab/taxi | page text; calculator uses 60 | unsourced estimate |
| DMK `dmk-t1-t2` | T1 ↔ T2 3–5 min indoor walk | page text; calculator uses 5 | unsourced estimate (kept by owner) |
| `bkk-dmk-shuttle.advice` | allow 5–6 h with checked bags (6+ if the second flight is international) | page text, guides | our recommendation, in line with AirAsia's blog (24 Sep 2026). **Changed 2026-12-15** from 3.5–4 h, which assumed a 45–60 min trip. |
| BKK `bkk-dmk-shuttle` | journey 45–120 min, plan 120 + wait 30 | calculator | journey range from AirAsia (45–60 good traffic, 90–120 rush) and Thailand.go.th (1–2 h, 2023); wait = AOT's 30-min frequency |
| MNL `mnl-t1-t2` | T1 ↔ T2 ride 15–30 min (plan 30) **+ separate wait allowance 60 min** | page text; calculator shows ride and wait as separate steps (90 total) | ride is a user report; the wait is the longest reported gap because the frequency is disputed (NNIC: every hour; AirAsia Mar 2026 / Top Gear Aug 2026: every 15–30 min). Transfer status `disputed`. |
| BKK `bkk-main-sat1` | allow about 20 min Main Terminal → SAT-1 gates | page text; calculator uses 20 | **WhichTerminal planning estimate**, labelled as such on the page. AOT publishes only the APM trip (about 3 min including the wait). Source kind changed to `editorial`, status `unverified`. |
| all `processDefaults` | deplane 15, arrival immigration 45, baggage 30, same-terminal 10, check-in close 45/60 | calculator | **approved by owner 2026-12-03** |

## Coverage

- 143 assignments (MNL 52, BKK 71, DMK 20). Updated 2026-12-15.
- **56 rows show "Last checked"** (source URL + date): all 52 MNL rows (48 confirmed against NNIC on 2026-12-14, plus the 4 PAL/AirAsia split rows confirmed against the airlines' own sources on 2026-12-15), Thai AirAsia X, Bangkok Airways and AirAsia Philippines at DMK, and Thai AirAsia at BKK.
- The 4 MNL split rows can't be confirmed by the weekly audit (NNIC lists PR and Z2 at both T1 and T2 without saying which is domestic), so re-check them by hand: PAL's transfer guide and AirAsia's newsroom (links in `mnl.json`).
- 86 rows have no source URL at all (MNL 0, BKK 69, DMK 17).
- All 86 airlines have `indexable: false` (noindex, not in the sitemap). Switch one on once its page has ~150+ words of human-written content.

## Phase 4 research (2026-12-15)

Every page below was read on 2026-12-15 (JavaScript pages rendered in headless Chrome). "Undated" means the page shows no publication or update date.

### Sources used

| Source | Date on page | Used for |
|---|---|---|
| [NNIC airline list](https://newnaia.com.ph/flights/airline-information) | undated | Airlines at T1/T2/T3 only; no Terminal 4 filter. Our MNL rows match it except RH (cargo, excluded) and 2P (merged). |
| [NNIC: NAIA's oldest terminal to undergo safety upgrades, renovation](https://newnaia.com.ph/about-us/news/naias-oldest-terminal-to-undergo-safety-upgrades-renovation) | 12 Oct 2024 | T4 closed for renovation from 6 Nov 2024; AirSWIFT, Sunlight Air and CebGo moved to T2. (It said reopening was expected Feb 2025; the current airline list shows no T4.) |
| [NNIC Transport](https://newnaia.com.ph/transport) | undated | Inter-terminal shuttle: free, 24/7, "departs every hour at all Terminals", connecting passengers only, show plane ticket; pick-up points. |
| [NNIC Passenger Guide FAQ](https://newnaia.com.ph/passenger-guide#faqs) | undated | PAL int'l → dom: "Please coordinate with Philippine Airlines for their shuttle bus service". The general terminal-transfer FAQ answer would not expand in the renderer and was not read. |
| [PAL NAIA Transfer Guide v7](https://www.philippineairlines.com/content/dam/palportal/migration/files/beforeyoufly/attheairport/connectingflights/transfer-guide_as-of-19aug24.pdf) | 19 Aug 2024 | PR T1 international / T2 domestic; PAL-to-PAL connection steps and PAL bus. Latest version found; it is over two years old. |
| [AirAsia Newsroom](https://newsroom.airasia.com/stories/2026/3/28/airasia-philippines-is-all-set-for-its-international-operations-transfer-to-naia-t1-in-time-for-the-holy-week-travel-peak) | 28 Mar 2026 | Z2 international T1 from 29 Mar 2026; domestic stays T2. |
| [AOT Suvarnabhumi Passenger Guide](https://suvarnabhumi.airportthai.co.th/service/airport-guide) | undated | Arrival, departure and transfer procedures (Main Terminal and SAT-1). |
| [AOT Suvarnabhumi SAT-1](https://suvarnabhumi.airportthai.co.th/service/way-to-airport/detail/suvarnabhumi_airport_SAT-1) | 12 Dec 2023 | APM about three minutes including the wait; station on B2. |
| [AOT Suvarnabhumi Transportation](https://suvarnabhumi.airportthai.co.th/service/airport-guide/detail/Transportation_BKK) | undated | BKK↔DMK shuttle (Level 2 Gate 3, 05:00–24:00, every 30 min, free, eligibility and documents), Airport Rail Link (B1, 05:30–24:00), taxis (Level 1 Gates 4–7, THB 50 surcharge). |
| [AOT Suvarnabhumi Grab](https://suvarnabhumi.airportthai.co.th/service/transportation/detail/927) | undated | Grab pick-up Level 1, Gate 4, 24 hours. |
| [AOT Don Mueang Passenger Guide](https://donmueang.airportthai.co.th/service/airport-guide) and its [arrival](https://donmueang.airportthai.co.th/service/airport-guide/detail/ArrivalProcedure_DMK), [departure](https://donmueang.airportthai.co.th/service/airport-guide/detail/DepartureProcedure_DMK) and [transfer](https://donmueang.airportthai.co.th/service/airport-guide/detail/Transfer_Procedure_DMK) pages | undated | DMK procedures, carousels, Thai Lion Air domestic-transfer note. |
| AOT Don Mueang transport: [T1↔T2 shuttle](https://donmueang.airportthai.co.th/service/transportation/detail/1092), [DMK–BKK shuttle](https://donmueang.airportthai.co.th/service/transportation/detail/1093), [BMTA buses](https://donmueang.airportthai.co.th/service/transportation/detail/205), [Grab](https://donmueang.airportthai.co.th/service/transportation/detail/835) | undated | Shuttle times and stops, A1–A4 buses, Grab counter. |

### Conflicts found (the site now follows the newer or more official source)

| Topic | Old value (source) | New value (source) |
|---|---|---|
| NAIA shuttle frequency | every 15–30 min (AirAsia Newsroom, InsiderPH, Mar 2026) | departs every hour (NNIC Transport) |
| NAIA shuttle eligibility | "valid boarding pass or flight itinerary" (AirAsia Newsroom) | connecting passengers only, show plane ticket (NNIC) |
| DMK pick-up for the BKK shuttle | T1 Level 1 Gate 6 (AOT DMK page dated 18 Jul 2021) | T1 Level 1 Gate 3 or T2 Level 1 Gate 14 (AOT DMK shuttle page) |
| BKK↔DMK shuttle eligibility | onward flight "within 24 hours" (thailand.go.th, unreachable on 2026-12-15) | transferring passengers only; ticket or proof of onward travel plus passport or ID (AOT BKK). "Within 24 hours" is no longer shown. |
| BKK APM ride | about 2 min (AOT homepage) | about three minutes including the wait (AOT SAT-1 page, 2023) |
| BKK security | "all security checkpoints are in the Main Terminal" (guide text) | AOT's SAT-1 → SAT-1 transfer goes through security on SAT-1 Level 2 |
| DMK T1 ↔ T2 | "internal covered walkway" (unsourced) | removed; walking time kept as our estimate, AOT's free T1↔T2 shuttle added |

### Follow-up checks (2026-12-15, second pass)

| Question | Finding | What the site now does |
|---|---|---|
| NAIA shuttle frequency | Still disputed. NNIC [Transport](https://newnaia.com.ph/transport) (undated): "departs every hour at all Terminals". [Top Gear PH](https://www.topgear.com.ph/features/feature-articles/naia-inter-terminal-shuttle-route-schedules-more-a4682-20260813) (13 Aug 2026): every 15 min at peak, every 30 min from 12am to 2am. AirAsia (28 Mar 2026): 15–30 min. No NNIC timetable or newer NNIC statement found (NNIC news list checked). | Shows all three, says it isn't confirmed, plans for up to 60 min waiting as a separate calculator step. |
| DMK–BKK shuttle hours | AOT DMK page [1093](https://donmueang.airportthai.co.th/service/transportation/detail/1093) text: 05.00–24.00; AOT BKK [Transportation](https://suvarnabhumi.airportthai.co.th/service/airport-guide/detail/Transportation_BKK): 05:00–24:00; [Thailand.go.th](https://thailand.go.th/issue-focus-detail/001_01_090?hl=en) (2023): 5am–midnight. Only page 1093's opening-hours box says "closes 10.00 PM" (the same box on the T1↔T2 shuttle page 1092 matches that service's 22:00 close, so it may be a copied template). | Keeps 05:00–24:00 and says one AOT page shows a 10 pm close, so late arrivals should check with the counter. |
| BKK–DMK journey time | The site's "45–60+ min" was attributed to Thailand.go.th, but that page (read 2026-12-15 via `thailand.go.th`, published 2023-03-16, updated 2023-07-11) says **"takes 1-2 hours"** and "1 bus per hour". [AirAsia](https://www.airasia.com/blog/thailand/bangkok/dmk-to-bkk-airport-transfer/) (24 Sep 2026): 45–60 min in good conditions, 90–120 min in rush hour or rain; recommends a 5–6 h gap. No AOT page gives a journey time. | Journey 45–120 min (plan 120) + 30 min wait. Recommendation 3.5–4 h → 5–6 h (6+ international onward). Worked examples in the BKK–DMK guide now use 5½ h and 6 h layovers. |
| Runway Manila footbridge | [BCDA](https://www.bcda.gov.ph/news/dpwh-world-class-naia-t3-newport-city-pedestrian-link-bridge-track) (government, 6 Dec 2016): 220 m bridge "directly connecting" NAIA T3 with **Newport City**; [Interaksyon/Philstar](https://interaksyon.philstar.com/breaking-news/2017/04/19/66850/runway-manila-opens/) (19 Apr 2017): opened to the public. No source uses "Newport World". DPWH pages are blocked to our checker. | T3 card now: "The Runway Manila footbridge to Newport City opened in 2017. We haven't found an official source confirming it is operating today." The 2016/2017 sources establish the opening only; the owner's 2025 trip (skywalk to the Holiday Inn) is first-hand, not official. |
| PAL guide date | — | Shown in the guide text and now in the PR airline-card notes ("dated 19 August 2024"). |

### Still unverified

- NAIA shuttle frequency (above). Ask NNIC for a timetable.
- PAL's transfer guide is dated 19 Aug 2024. No newer version was found; PAL's at-the-airport page returned 404.
- DMK Red Line: AOT's arrival page lists the "Red Line Suburban Train" but AOT has no transport page for it. [AirAsia's DMK transport guide](https://www.airasia.com/blog/thailand/bangkok/don-mueang-airport-dmk-transport-guide/) (dated 4 Aug 2026) says to "follow airport signs for the pedestrian bridge to Don Mueang Railway Station, taking about 8–10 minutes on foot from Terminal 1." The guide gives this with attribution to AirAsia; no official airport or rail source confirms it. (Taxis are now resolved: AOT [Taxi-Meter](https://donmueang.airportthai.co.th/service/transportation/detail/211) gives T1 Level 1 Gate 8 and T2 next to Gate 15, 24 hours, THB 50 surcharge, tolls paid by passengers.)
- DMK international → domestic transfer: AOT's transfer page doesn't say where passport control and customs fit in. Its "Domestic → International" route also starts at "2nd floor (domestic arrivals)", which may be an AOT typo.
- Whether Runway Manila is open today (no 2026 official source).
- A PNA report (Feb 2026, article 1269784) said T4 would take some domestic flights from 29 Mar 2026; the URL now returns 404 and NNIC's current list shows no T4, so nothing was added.

## Phase 6 research: BKK and DMK airline rows (2026-12-16)

`npm run validate` warned that most BKK and DMK assignments had no source URL or checked date. Each row was checked against official pages. Results:

### Sources used

| Source | Date on page | What it confirms |
|---|---|---|
| [AOT Don Mueang: About Us](https://donmueang.airportthai.co.th/about-us) | undated; read 16 Dec 2026 | "Passenger Terminal: Terminal 1 (International), Terminal 2 (Domestic)" and "Terminal 1 is used for international flights, while Terminal 2 is used for domestic flights." |
| [AirAsia: Don Mueang airport guide](https://www.airasia.com/blog/thailand/bangkok/don-mueang-airport-guide/) | updated 4 Aug 2026 | Lists Terminal 1 airlines (Thai AirAsia, AirAsia, Thai AirAsia X, Thai Lion Air, Cebu Pacific, Batik Air, Myanmar Airways International, Citilink, flydubai) and Terminal 2 airlines (Thai AirAsia, Nok Air, Thai Lion Air, Bangkok Airways on select routes). Says AOT posts these lists and they change by season. |
| [Vietjet: Airports and Terminals](https://th.vietjetair.com/page/airports-and-terminals) | undated; read 16 Dec 2026 | Suvarnabhumi terminals: "Main Terminal, SAT 1", with check-in in the Main Terminal. Doesn't say which flights use SAT-1. |

### Changes made

| Airport | Rows | Change | Status |
|---|---|---|---|
| DMK | Thai AirAsia (FD) domestic T2, international T1 | Source: AirAsia's DMK guide (airline-official), checked 2026-12-16; note quotes AOT too | `unverified` → **`confirmed`** |
| DMK | The other 15 rows without a source (Nok Air ×2, Thai Lion Air ×2, AirAsia Malaysia, Indonesia AirAsia, Batik Air Malaysia, Batik Air Indonesia, Cebu Pacific, flydubai, Citilink, Myanmar Airways International, Spring Airlines, 9 Air, Air Macau) | Source: AOT About Us (airport-official), checked 2026-12-16. The note says this confirms the terminal for the flight type only, **not that the airline currently flies to DMK**. Where AirAsia's guide also lists the airline, the note says so. | stays **`unverified`** |
| BKK | Thai VietJet (VZ) domestic MAIN, international SAT1 | Source: Vietjet Airports and Terminals (airline-official), checked 2026-12-16. Note: the page doesn't give the domestic/international split. | stays **`unverified`** |

Warnings after this: BKK 67/71 rows without a source URL (was 69), 68/71 without a date (was 70); DMK none (was 17 and 17).

### Not resolved, and why

- **BKK Main Terminal vs SAT-1 for 67 airlines.** AOT doesn't publish a list of which airlines use SAT-1. Gates are allocated per flight and can change day to day. All check-in is in the Main Terminal. AOT's live flight board (suvarnabhumi.airportthai.co.th/flight) sits behind a Cloudflare bot check, so it wasn't read automatically. Press coverage from 2023 (Thai AirAsia X and Thai Vietjet as the first SAT-1 users; Bangkok Post later saying big carriers hadn't moved as expected) is out of date. These rows stay unsourced and `unverified`. **To verify them:** look at AOT's live departures board in a normal browser over a few days and record which gates (S101–S128 = SAT-1) each airline uses, as `kind: "observed"` with the date. Or ask AOT (call centre 1722, or contact-us.airportthai.co.th).
- **Nok Air and Thai Lion Air's own pages** (nokair.com check-in, lionairthai.com FAQs) refuse automated requests (Cloudflare challenge / HTTP 403). Search snippets suggest they give the same T1 international / T2 domestic split, but they weren't read, so they aren't cited.
- **Emirates, British Airways, Asiana, Austrian, Air Canada, Ethiopian at BKK SAT-1.** No official source found. The SAT-1 terminal card still says "Used by select international carriers (e.g., Emirates, Thai VietJet)"; only Thai VietJet now has a source.
- **Visibility:** `unverified` rows look the same as `confirmed` ones on the site. Only `disputed` rows show a warning line, and rows with a source show "Last checked · Source". Whether to show a visible "not yet verified" label is a design decision for you; nothing was changed.

## Other observations (no action taken)

- CebGo (DG) is shown at MNL T2. The Cebu Pacific article above also says DG flights use T2, which is consistent.
- The same article says CEB check-in counters are in Aisles A and B of NAIA T3. This was **not** added as `checkInArea` (not requested); add it if you want it shown.
