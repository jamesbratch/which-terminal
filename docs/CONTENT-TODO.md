# Content to-do: first-hand experience and photos

On 8 December 2026 every `JAMES:` placeholder and `<ImageSlot>` was removed from the site so the pages read as finished text. This file lists what each one asked for, so it can be added after the next trip. The `Placeholder` and `ImageSlot` components still exist if you want to put a marker back while drafting.

All five guides are published (`draft: false`). `npm run validate` refuses to publish a guide that contains a `JAMES:` note or an `<ImageSlot>`, but it doesn't check for anything listed here.

## Recurring: the Oman Air trip to Bangkok

Several pages use the Oman Air trip into Suvarnabhumi (Heathrow–Muscat–Bangkok): about an hour from the plane through immigration; the Grab pickup at the ground floor, door 4; Sunday evening, landed about 5pm and reached the hotel about 8pm. The trip has **no confirmed year and no working video link** (`https://youtu.be/mWnIlpsyJmI` doesn't resolve).

Since 8 December 2026 these boxes and mentions are shown in production without a year or link, worded as "on one of our trips into Bangkok" (the airline isn't named). Once you have both, add `year` and `videoUrl`/`videoTitle` to each `<FromOurTrip>` box, link the text mentions, and name the trip again if you want to:

| File | Section | Where it's used |
|---|---|---|
| `src/components/guides/BkkGuide.astro` (Suvarnabhumi airport page) | Arriving: Immigration & Getting a Grab | `<FromOurTrip>` box (immigration and Grab) |
| `src/content/guides/bkk-dmk-self-transfer.mdx` | Getting through Suvarnabhumi arrivals | `<FromOurTrip>` box (immigration time) |
| `src/content/guides/bkk-dmk-self-transfer.mdx` | Grab and taxis | `<FromOurTrip>` box (Grab from BKK into Bangkok, "on that same trip") |
| `src/content/guides/bkk-or-dmk.mdx` | If you're at the wrong airport → Getting a Grab out of Suvarnabhumi | `<FromOurTrip>` box (Grab pickup) |
| `src/content/guides/self-transfer-checklist.mdx` | Before you book → Allow for the queues, not just the transfer | Text mention: "on one of our trips into Bangkok it took about an hour" |
| `src/content/guides/missed-self-transfer-connection.mdx` | What you might be able to claim → If you missed it for another reason | Text mention: "On one of our trips into Bangkok it took about an hour" |

## Experiences to add

| File | Section | Question |
|---|---|---|
| `src/pages/about.astro` | Who runs WhichTerminal (after "I built this site after dealing with self-transfers myself…") | A sentence or two about the self-transfer that prompted the site: where, and what went wrong or nearly went wrong. |
| `src/content/guides/bkk-or-dmk.mdx` | Common mistakes (after "Checking an old booking") | A real BKK/DMK mix-up story (yours or a viewer's) and what it cost in time or money. |
| `src/content/guides/self-transfer-checklist.mdx` | Before you fly → Practical preparation (after the mobile data paragraph) | Your own pre-flight habits for self-transfers: what you always do before a separate-ticket connection, and anything you learnt the hard way. |
| `src/content/guides/bkk-dmk-self-transfer.mdx` | The free AOT shuttle bus (before "The verdict") | Your own BKK–DMK shuttle experience: how long you waited at Gate 3, how long the ride actually took, and the time of day. |
| `src/content/guides/bkk-dmk-self-transfer.mdx` | Grab and taxis (end of section) | What you paid and how long a taxi or Grab between BKK and DMK took, and the time of day. |
| `src/content/guides/naia-terminal-transfers.mdx` | The free NNIC inter-terminal shuttle (end of section) | Where you caught the NNIC shuttle at T1 (and T3), how long you waited and how long the ride took. |
| `src/content/guides/naia-terminal-transfers.mdx` | Getting to and from Terminal 3 (end of section) | Getting a Grab straight from T3 arrivals: where the pickup point is and how long it took to get a car. (The 2025 Grab to T2 was from the Holiday Inn, so it doesn't answer this.) |
| `src/content/guides/missed-self-transfer-connection.mdx` | Rebooking (before "What you might be able to claim") | If you've ever missed a self-transfer: which airline, what they offered and what it cost. If it's never happened, say so and the section stays neutral. |

## Photos to take

| File | Section | Shot | Alt text |
|---|---|---|---|
| `src/content/guides/bkk-or-dmk.mdx` | How to check which airport your flight uses (after the list of where to find the code) | Your own boarding pass with BKK or DMK circled, name and booking reference covered | Boarding pass with the departure airport code highlighted, personal details covered |
| `src/content/guides/bkk-dmk-self-transfer.mdx` | The free AOT shuttle bus | BKK Main Terminal Level 2 Gate 3 shuttle stop sign, with the gate number visible | Shuttle bus stop sign at Suvarnabhumi Main Terminal, Level 2, Gate 3 |
| `src/content/guides/bkk-dmk-self-transfer.mdx` | Step by step: Don Mueang (DMK) to Suvarnabhumi (BKK) | DMK Terminal 1 Level 1 Gate 6 shuttle stop, showing the sign and where to queue | Shuttle bus stop at Don Mueang Terminal 1, Level 1, Gate 6 |
| `src/content/guides/naia-terminal-transfers.mdx` | The free NNIC inter-terminal shuttle | The inter-terminal shuttle stop sign at T1, showing where to wait | NNIC inter-terminal shuttle stop at NAIA Terminal 1 |
| `src/content/guides/naia-terminal-transfers.mdx` | Getting to and from Terminal 3 | The marked Grab pickup point outside T3 arrivals | Grab pickup area at NAIA Terminal 3 arrivals |
