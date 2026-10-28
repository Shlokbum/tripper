Tripper is a phone-first trip workspace built for **use-time**, not plan-time: the moment you are standing at a pier with one hand free and patchy signal, needing one fact. Every rule below serves that moment.

## The five ideas

1. **One screen per day.** Now is a stack of day screens, one per calendar day of the trip. It opens on today — resolved in the trip's timezone, never the phone's — and you page left and right through the days. Before the trip starts it opens on day 1; after it ends, on the last day.
2. **A day belongs to where you sleep that night.** The poster names tonight's place. That one rule settles every multi-city day: 30 Sep passes through Koh Phi Phi, Phuket and Bangkok, and the poster simply says **Pattaya**, with "from Koh Phi Phi, via Phuket and Bangkok" beneath it. The last day's poster is home — Bangalore, "Tonight · Home" — above the flight that gets you there.
3. **The poster is the place; the sheet is the facts.** The top of every day is a flat, screen-printed scene that says *where*. The white sheet that rises over it says *what to do*: addresses, tickets, buttons. Emotion above, utility below — never mixed.
4. **Missing is not wrong.** Ferries and taxis get sorted on the day; that is the normal case, not a problem. Absent information is shown calmly, never in warning colours. `signal` exists only for things that are actually broken.
5. **Link out; don't rebuild.** Maps, calls and messages open Google Maps, the phone dialler and WhatsApp. Tripper holds the facts Maps doesn't know — the booking, the host's directions, the PNR — and hands off the rest. The one map Tripper draws is of **your** saves (see **The map**): it shows what only Tripper knows, and every search, route and ride still goes out to Maps.

## Anatomy of a day screen

Top to bottom, always in this order:

1. **Poster** (`size-poster`, 372px) — the scene, the day pager (`Day 5 of 10` and the dots, nothing else), then the date spelled out — `TUESDAY 29 SEPTEMBER` — the place name in `place`, and the via line on a travel day. The date sits with the name because that is what you read: the pager counts, the words say when and where.
2. **Sheet** — `surface`, `radius-sheet` on its top corners, rising `space-24` over the poster, padded `space-20` at the sides and `space-12` at the top, with a 40×4 grabber in `line`. Sections sit `space-14` apart.
3. **Tab bar** — `size-tab`, three tabs: **Now · Trip · Tickets & docs**.

What goes in the sheet depends on the day:

| Day kind | Order in the sheet |
| --- | --- |
| Travel day | TODAY'S JOURNEY (every hop, in order) → tonight's stay |
| Rest day | a `calm` block ("No travel today") → tonight's stay → TOMORROW, if tomorrow moves |

Every day ends with its **cash**: what went on cash that day, and a + to log more (see **CashRow**).
| Last day | TODAY'S JOURNEY (the flight home) → nothing else; the poster is home |
| Before the trip | the first leg → the first night |

On a travel day the journey comes first because it is what you need first. On a rest day the stay comes first because it is all there is.

## Transit: three states, no warnings

Every leg of a journey is in exactly one of three states. None of them is an error.

| What's been entered | Component | Looks like |
| --- | --- | --- |
| Full details — carrier, number, times, PNR | **Ticket** | a stub on `surface-sunk` with a perforation and the PNR below it |
| Only the mode — "ferry" | **TransitStub** | a slim row with a `chip` reading "On the day" |
| Nothing | **AddPrompt** | a dashed outline asking a question: "How are you getting there?" |

Write "On the day", never "Not booked". Never colour an unbooked leg amber. Never count missing legs as a warning.

**Gaps the app can see:** when a flight lands somewhere other than tonight's place — Phuket to Bangkok, sleeping in Pattaya — add an AddPrompt for the missing hop ("Your flight lands in Bangkok. How are you getting to Pattaya?"). When a night has no hotel, the stay slot is an AddPrompt too ("Where are you staying?").

## The ticket screen

Every hop — a flight, a ferry, a bus — has a screen of its own. Tapping a ticket or a stub opens that hop only, never the whole leg. It's a full screen, not a sheet: it has a back button, the phone's back gesture closes it, and a boarding pass needs the whole screen.

Its order follows the moments you open it: **before you leave** (the hero ticket, then Airport · Status · Check in), **at the counter** (the PNR with Copy, the e-ticket), **at the gate** (boarding passes, one per traveller; gate and seats), **on arrival** (what's next). See **TicketScreen** and **DocumentSlot**.

**Files** — e-tickets, boarding passes, ticket photos — are PDFs or images up to 10 MB. They're private to the signed-in user, never behind a public link, and kept on the phone after they're first seen, so a boarding pass opens at the gate with no signal. A file is removed only from its full-screen view, after a confirmation.

**Travellers** are named once, in the trip's details. A flight then shows one boarding-pass slot per name.

## Saved places

Everything you want to do in a place — a restaurant from a friend, a temple from a reel, a massage you haven't booked — belongs to the **place**, never to a date. You save Jay Fai to *Bangkok* once and it shows on every Bangkok day, because those days *are* Bangkok. Nothing is assigned to a day and nothing is duplicated.

An **experience is not a separate thing.** A saved place is a name, an optional category, the *why*, and whichever of a map location or a source link you have. "Muay Thai at Rajadamnern" has a location; "a proper Thai massage" has none and is still a row.

- The **why** is the field that makes a save from six weeks ago worth keeping. It is always on the row, never behind a tap.
- Two groups: **To go**, then **Been there** — stepped back, never struck through, never hidden.
- Each day gains one section under the stay, naming the first few so you're reminded without opening it. Empty is an AddPrompt, never a warning.
- Adding is three ways and under five seconds: search Maps, paste a link, or just type a name. A list nobody fills is worse than no list.
- Tripper never ranks, scores or recommends. It holds what you saved and why.
- A place's list can be **shared** as one message — the place you're looking at, the chip you've chosen, notes and Maps links included, been-there too. One place can be shared on its own. Sharing never sends another place's list.

See **SavedPlace**, **SavedSection**, **SavedScreen** and **AddSaved**.

## The map

A place's saves can be seen as a list or a map — **List | Map** in its header. It's a view of the same screen, not a new one: back leaves the place either way, and the chips filter both.

The map answers four questions: what's near what (to group an outing), what's near me, how far from the hotel, and can I get there by metro.

- **Only your places are marked.** Google's map is quietened: shops, restaurants and hotels are off, landmarks keep their names but not their icons, colours are Tripper's. Pins are the category icon on `brand`. A place you've been shrinks to a small tick with no label, beneath the rest, so the map empties as the trip goes.
- **Transit is Google's, in the operator's colours.** BTS green, MRT blue — real-world identity, like a scene's palette. Stations and boat piers show; buses don't.
- **Your hotel is the one other pin** — `ink`, square, named.
- **Where you are only when you ask.** No dot until you tap locate.
- **A tapped pin opens a card** (see **MapCard**): how far — from you once you've tapped locate, else from the hotel — with *about N min walk* up to 2 km; today's opening hours on the place's own clock; the closest save still to go, a tap away; the nearest station; your why; then **Map** and **Been there**. Distances are straight-line and say so with "about". No hours, no station within 2 km: no line, never a warning.
- **Search is Google's.** A row of shortcuts — 7-Eleven, ATM, Pharmacy — opens Google Maps searching near you. Tripper never searches the world.
- **A save with no location stays in the list**, and the map says how many: "1 more has no location — it's in the list".
- **No signal, no map.** It says the list has everything. The map is a view; the list is the record.
- **One map per session, fifty a day.** Google bills per map made past its free allowance; the app makes one, keeps it, and caps itself.

## Documents

Every document on the trip lives in the **Tickets & docs** tab, under the tickets — the tab you reach for when someone asks to see something — organised by **when you'll need it** rather than what kind of file it is. A document belongs to exactly one thing — a hop (an e-ticket, a boarding pass), a stay (its booking confirmation) or the trip itself (a passport, the arrival card, insurance) — and is stored once.

- **Tickets stay first, exactly as they were**; nothing you glance at moves behind a tap.
- **At the desk** comes next, set apart in a calm panel — check-in and immigration ask for the same set: a passport and an arrival card per traveller, the onward ticket, the first night's booking. **Show all** pages through them for the person across the counter, with no Remove in reach. It **stores nothing** — it points at documents that belong elsewhere, so the e-ticket on the flight home shows here without being uploaded twice.
- **Empty says where to get it**, never that you're missing it. The icon is the document's kind even when empty.
- Per-person documents are per **traveller**; a solo trip never says "you".
- Two doors: the tab, and *At the desk* on the day you land.

See **Documents** and **ShowMode**.

## Cash

Cards go into the group's bill-splitting app on their own; **cash is what nobody remembers**. Tripper captures it and hands it over — it never splits, settles or budgets.

- **Logging is two taps and an amount**, from the foot of any day, with no signal needed: amount first, keypad up; what it was, one tap from the recent ones; paid by you and for everyone unless you say otherwise.
- **The hand-off is one expense per payer**, with each person's exact share, worked out to the smallest coin so it always adds up. Splitwise's free plan caps expenses a day; this is the fewest there can be. Done marks them entered.
- Names are the join: who paid and who it was for are the trip's travellers. Renaming one carries their spends.
- No cards, budgets, charts or currency conversion.

See **CashRow**, **CashSheet** and **CashScreen**.

## Going to a day

Paging is for neighbours: tomorrow, yesterday. Ten days is nine swipes to the far end of a trip, and the far end is usually the long stay you most want to look at. The pager caption is the door out of that — tap **Day 5 of 10** and go straight there.

- A row answers the only question you have while looking: **where will I be, and when is that?** The place leads, the date sits under it, the day number goes last.
- The **scene tile** is the place's own poster shrunk to sky, land and water. Consecutive days in one place share a colour, so three Bangkok days read as one block.
- The day you're on is filled, so the list opens by telling you where you already are. Today is named in the date line, never badged.
- This is **by day**; the Trip tab is **by place**. Neither replaces the other.
- Jumping adds no history, exactly as paging doesn't. Back from a day leaves the app whether you swiped there or jumped.

See **DayPicker**.

## Getting there

A **Map** button never goes straight out any more. It opens the **GoSheet**: Google Maps, then the country's ride apps.

- **Maps is the certainty.** It is first, it is always there, and it is what the button meant before the sheet existed. Everything else is an addition, never a replacement.
- Ride apps are **the country's**. Grab and Bolt in Thailand; nothing at all somewhere we don't know what operates. An app with no cars in it is worse than no app.
- Ride apps need **coordinates**. A place saved as a name gets Maps alone — a car cannot drive to a search term.
- Every ride link **falls back to the store** if the app isn't installed. A button that lands on a blank page at a pier is worse than no button.
- The address shows under the name, to read out. There's no copy button: the apps carry the place themselves, and the sheet stays short.
- One button per row. The choice lives behind it, never as a second button.

See **GoSheet**.

## No signal

The README's first line is a pier with patchy signal. The app is built for it.

- **The trip opens at once, always.** It comes from the copy on the phone, and the server's version replaces it when it arrives. No spinner stands between you and a booking reference.
- **Offline is calm, not a warning.** Nothing is broken and the trip is all there. The top bar says **Offline · as of 2:14 pm**; on screens without one — Now — a slim `calm` strip says the same. Never `signal`.
- **Say when, not what's missing.** "as of 2:14 pm" tells you how old the facts are. Count nothing, apologise for nothing.
- **Edits keep working.** A change made offline stays on the phone, and the line reads **Offline · will sync** until it's sent. It is not "Not saved": that is for a save the server refused.
- **Only what needs the network says so.** An upload without signal says "Needs signal — try again once you're online" in its own row. Searching for a place falls back to typing its name.

## How the three explored directions are used

The design was chosen from three directions. They no longer compete; each has one job.

- **Place** (the poster and sheet) is the **Now** tab.
- **Ticket** (perforated stubs, big endpoints) is how a hop **with details** is drawn — inside a day, and at the top of the **Tickets & docs** tab.
- **Route** (a vertical transit line, solid for stays, dotted for movement, with a you-are-here marker) is the **Trip** tab. On it, stays are solid rules and transit is always dotted — booked or not. Only the colour changes.

## Content

- **Plain, calm, short.** "No travel today." "Your second night on the island." Not "Relax! You've got nothing planned 🌴".
- Sentence case everywhere, except `label`, which is uppercase and letter-spaced.
- Dates as `Sat 26 Sep`. Weekday first, always — you reason about a day, not a number. Times in 24-hour local time: `09:00`.
- Journeys with an arrow: `Surat Thani → Koh Phangan`. Multiple modes the same way: `Ferry → Taxi`.
- Say what to do, not what's wrong: "How are you getting there?", not "Missing transport".
- Show only what was entered or fetched. A value that isn't known is left out, or shown as a labelled prompt — never guessed.
- No exclamation marks. No emoji, anywhere.

## Colour

- Tripper is **light-only**. The poster supplies all the colour; the sheet stays `surface`.
- Text is `ink` or `ink-muted`. Nothing else is a text colour in the sheet except `brand` on `brand-soft` and `on-chip` on `chip`.
- **One primary action per card**, filled `brand` with `on-brand` text: Map. Every other action is `brand-soft` with `brand` text: Call, WhatsApp.
- `signal` on `signal-soft` is reserved for real failures — a save that didn't happen. It is not for missing information.
- Borders are `line`. Dashed edges, perforations and hop connectors are `line-dashed`, which is decorative: the text beside it must carry the meaning.

## Scenes

**Every place has one scene, and keeps it.** A scene is a *terrain* (the shapes: hills, a skyline, limestone pillars) drawn in a *palette* (the colours). Koh Phangan is always coral dawn over two hills, on both of its days. Bangkok is always the night skyline, on all three of its. Paging through the trip, the colour changes exactly when the place changes, so moving on is something you can see.

Scenes don't follow the clock. The palettes are named after times of day because that's what they look like, not because of when they're shown.

The seven places on the Thailand trip:

| Day | Place | Terrain | Palette |
| --- | --- | --- | --- |
| 25 Sep | Surat Thani | river — a far bank of trees and roofs, lamps reflected in the water | twilight — lavender |
| 26–27 Sep | Koh Phangan | island — two overlapping hills out of the sea | dawn — coral |
| 28 Sep | Phuket | bay — a beach between two headlands | day — blue |
| 29 Sep | Koh Phi Phi | karst — limestone pillars out of a lagoon | lagoon — mint and turquoise |
| 30 Sep | Pattaya | coast — a low sun behind hotel blocks | dusk — apricot |
| 1–3 Oct | Bangkok | city — a skyline with lit windows on a river | night — indigo, light text |
| 4 Oct | Bangalore (home) | garden — low buildings among round trees, a lake | day — blue |

Every assignment lives in **`scenes.json`**: the shapes of each terrain, the scene for each place (including other Thai places on the suggestion list), and a fallback. The app and this system both read that file, so a scene is changed in one place.

**A place that isn't listed** gets `island` if its name starts with "Koh" or "Ko", otherwise `city`, and a palette picked from its name — so it still looks the same every time you see it.

**Palettes.** Six, each with the same eight roles — `sky`, `light`, `land`, `land-near`, `water`, `ripple`, `glow`, `ink` — so a terrain names roles, never hex values, and any terrain works in any palette.

| Palette | Sky | Ink |
| --- | --- | --- |
| dawn | `scene-dawn-sky` coral | `scene-dawn-ink` |
| day | `scene-day-sky` blue | `scene-day-ink` |
| dusk | `scene-dusk-sky` apricot | `scene-dusk-ink` |
| night | `scene-night-sky` indigo | `scene-night-ink` — light text |
| lagoon | `scene-lagoon-sky` mint | `scene-lagoon-ink` |
| twilight | `scene-twilight-sky` lavender | `scene-twilight-ink` |

Places next to each other on a route get different palettes. Two places may share one (Phuket and Bangalore are both *day*) as long as they're far apart in the trip.

**Days with several places.** The poster is tonight's place, in its scene; places you only pass through don't get a poster. They appear on one line under the name — "from Koh Phi Phi, via Phuket and Bangkok" — and as the ends of each leg in TODAY'S JOURNEY. See **ManyStopsDay**.

Rules for every scene, and for any new terrain:

- **Flat bands and plain shapes only**: rectangles, discs and half-rounds with hard edges. No gradients, no shadows, no photographs, no illustrations of people or things.
- Horizon at about 288px of the 372px poster. Water below it, sky above. The sheet covers the bottom 24px.
- **The top-left is for words.** A two-line name with a via line reaches about 236px down; keep shapes out of that area on the left, and out of the name's line on the right.
- Draw back to front: sky, light, far land, near land, water, ripples.
- About a dozen shapes. If it needs more, it's a picture — simplify.
- Scenes are drawn on a 390px canvas and centred, so a narrower phone crops both edges evenly. Water, and any band that spans the full 390px, stretches to the screen's width.
- On a narrow phone the place name shrinks until its longest word fits; it never breaks inside a word.

## Type

Two families, both from Google Fonts: **Unbounded** for display, **Figtree** for text.

- The place name is `place` — Unbounded 800 at 54px, tight leading. It breaks only at a space it already has, and never runs past two lines. If its longest word won't fit the width, step the size down (46px, then 40px) rather than breaking the word.
- Stay names are `title`. A ticket's two ends are `endpoint`.
- Everything else is Figtree: `item` for the first line of a stub, `meta` for its second, `body` for addresses and notes, `action` for buttons and tabs, `chip` inside pills.
- Uppercase is only ever `label` in the sheet and the poster's `date` line.

## Space, shape and touch

- Every tap target is at least `size-touch`, 44px. Actions are `size-action`, 50px.
- Rounded corners are `radius-md` for everything you can tap or read in a block; `radius-sheet` only on the sheet; `radius-pill` only on chips; `radius-circle` for icon wells, pager buttons and discs.
- No card-in-card. A block either has a fill (`surface-sunk`, `brand-soft`, `calm`) or a border (`line`), not both a border and a shadow.
- **Nothing important is more than two taps away**: a stay's address, its phone, a PNR, a QR.

## Focus and states

- Keyboard focus is a solid 2px ring in `brand` with a 2px offset. On a poster it is 2px in that palette's `ink`.
- A disabled control — the pager's arrow on the first or last day — drops to 40% opacity and stays in place, so the layout doesn't shift.
- The day on screen gets the elongated pager dot; days before it are half-strength, days after it faint. Away from today, the sheet offers "Back to today".

## Iconography

Inline stroke SVG on a 24×24 grid: `stroke="currentColor"`, width 1.8 for transport and 2 for actions, round caps and joins, no fills. They recolour with CSS `color`. The full set, with the exact path data, is the **Icons** component. Never use emoji in place of an icon.

## What not to do

- Don't show "not booked", amber warnings or counts of missing legs.
- Don't put the journey below the stay on a travel day.
- Don't draw a scene with gradients, shadows, photos or more than a dozen shapes.
- Don't use a colour as the only signal — every state carries a word too.
- Don't invent a value to fill a gap. Leave it out, or ask with an AddPrompt.
- Don't open on the last screen visited. Now always opens on today.
