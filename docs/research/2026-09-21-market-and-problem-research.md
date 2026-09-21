# Phase 1 — Market & problem research

**Date:** 2026-09-21
**Status:** discovery, pre-interview
**Scope:** Is there a real gap for a "Travel OS" — a trip workspace optimized for
retrieval rather than itinerary planning? Test case: a personal Thailand trip.

---

## 1. Executive summary

**The short version: the idea is directionally right, but roughly 70–80% of what
you described already ships in products you can install today — and the 20% that
doesn't is the part almost nobody has built.**

Three findings matter most:

**Finding 1 — Your "unscheduled places by destination" model is not a gap.**
It was the most novel-sounding part of your brief, and it's table stakes.
Wanderlog's core structure is exactly this: you create sections by region, drop
places into them, and *optionally* drag them onto days. Leaving things unscheduled
is the documented default workflow, not a workaround. If this were the product
thesis, the answer would be "use Wanderlog."

**Finding 2 — The genuine gap is destination logistics knowledge, and it's real.**
Every planner handles *your* data (bookings, places, documents). None handle
*the destination's* data — how the BTS works, whether Grab or a metered taxi from
Suvarnabhumi, which eSIM, how much cash vs PromptPay QR, tipping norms, emergency
numbers. That knowledge currently lives across Citymapper, XE, Airalo, a dozen
blog tabs, and increasingly ChatGPT. It is consolidated only in destination-specific
tourism-board apps, which are per-country, low quality, and not connected to your trip.
This is the least-served item on your entire list.

**Finding 3 — The structural problem isn't features, it's frequency.**
Travel planning apps show ~18% day-1 retention falling to ~2.8% by day 30. That
isn't bad execution; it's the shape of the problem. You use one intensely for three
weeks, then not for eight months. This is the single strongest argument for building
this as a **personal tool** rather than a product — and the strongest argument
against the "startup" framing.

**Preliminary leaning (not the final recommendation):** somewhere between **B**
(narrower version) and **D** (personal tool). The Thailand trip is a good forcing
function; the product case is much weaker than the personal case. Detail in §10.

---

## 2. Market landscape

### The five clusters

| Cluster | Examples | Optimized for | Business model |
| --- | --- | --- | --- |
| **Itinerary planners** | Wanderlog, Tripsy, Lambus, Stippl | Deciding what to do, day by day | Freemium subs ($32–60/yr) |
| **Booking consolidators** | TripIt, Google Travel, TripWaffle | Turning confirmation emails into a timeline | Freemium / free as a funnel |
| **AI planners** | Mindtrip, Layla, Vacay | Generating a plan from a prompt | Booking affiliate commission |
| **OTAs (India)** | MakeMyTrip, Ixigo, Cleartrip | Transacting | Take rate on bookings |
| **Generic tools** | Notion, Google Maps lists, Apple Notes, WhatsApp-to-self | Whatever you make them do | N/A |

### What changed recently — relevant to build decisions

- **Google Travel keeps retreating.** Google Trips (the mobile app) was killed in
  2019; the trip-summary view at google.com/travel was removed in 2023. Gmail→Calendar
  reservation extraction still works, but Google has visibly abandoned the
  "trip workspace" ambition. That's a vacated position, and worth asking *why*
  Google walked away from it.
- **AI planners consolidated into booking.** Expedia acquired Layla. Mindtrip
  shipped in-chat agentic flight booking (May 2026, via Sabre + PayPal). The AI
  travel category is converging on *transaction*, not *organization* — which
  leaves the post-booking workspace relatively uncontested.
- **Apple quietly entered from the OS layer.** iOS 26 turned Wallet into a partial
  travel hub: boarding-pass Live Activities, gate changes, airport maps, Find My
  luggage integration. Airline-dependent and flight-only, but it's the OS taking
  the highest-frequency slice of the during-trip job.
- **Google Maps Platform repriced (March 2025).** The pooled $200/month credit is
  gone, replaced by per-SKU free tiers. Text Search now bills at the Pro floor,
  ~$32 per 1,000 calls. This materially changes the cost of a places-heavy app.

### India-specific

MakeMyTrip (~60% share, ~$10B gross bookings in 2025), Ixigo (strongest multi-modal
— flight/train/bus in one search), Cleartrip (Flipkart-owned, now entering trains
via IRCTC). All three are **transaction-first**. Their "My Trips" sections show
bookings *made on their platform only*. None attempts a cross-vendor workspace,
and none does anything meaningful post-booking beyond check-in reminders. MMT's
Myra assistant handles ~55k conversations/day but is scoped to the booking lifecycle.

**Implication:** for an Indian traveller, bookings are structurally scattered across
MMT + Agoda + a Thai activity vendor + Grab + a hotel's own email. No Indian player
consolidates across vendors, because consolidating across vendors is against their
commercial interest.

---

## 3. Competitor comparison

### Feature matrix

Legend: ● full · ◐ partial · ○ none

| Capability | Wanderlog | TripIt | Google Travel | Tripsy | Lambus | Notion | Google Maps |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Auto-import from email | ● Pro (Gmail scan) | ● free (forward) | ● (Gmail, passive) | ● (forward) | ◐ | ○ | ○ |
| Places saved w/o a date | ● | ○ | ○ | ◐ | ● | ● | ● |
| Places grouped by destination | ● | ○ | ○ | ◐ | ● | ● | ◐ lists |
| Map view of saved places | ● | ○ | ◐ | ◐ | ● | ○ | ● |
| Document/PDF storage | ◐ Pro unlimited | ◐ 3 free / 25 Pro | ○ | ● | ● | ● | ○ |
| Offline access | ● Pro | ● | ○ | ● | ● | ◐ | ◐ maps only |
| Expenses / budget | ● | ○ | ○ | ● | ● | ● | ○ |
| Destination logistics (metro/SIM/cash) | ○ | ◐ country info, Pro | ○ | ○ | ○ | ● manual | ○ |
| Natural-language retrieval over *your* trip | ◐ AI assistant | ○ | ○ | ○ | ◐ via MCP | ◐ | ○ |
| Context-aware "what do I need right now" | ○ | ◐ flight-only | ○ | ○ | ○ | ○ | ○ |
| Free tier genuinely usable | ● | ● | ● | ◐ | ● | ● | ● |
| Price (annual) | ~$32–60 | $49 | free | ~$25 | freemium | $0–96 | free |

### Per-product analysis

#### Wanderlog — *the closest thing to what you described*

1. **Fundamentally optimized for:** collaborative decision-making about where to go.
2. **Designed for:** the group-trip planner; the person who makes the spreadsheet.
3. **Mental model:** Trip → (Places to visit | Itinerary days) → Place, on a map.
4. **Exceptional at:** the map-first place collection you want. Sections by region,
   unlimited places, drag onto a day only if you feel like it. Gmail auto-scan
   (Pro, claimed ~98% accuracy). Real-time collaboration.
5. **Friction:** Pro paywall sits on exactly the features you'd need (Gmail scan,
   offline, unlimited attachments, Maps export). Reviewers report hotel imports
   needing manual correction and no clean printable/offline export. Route
   optimization often needs manual reordering.
6. **Still outside it:** every document that isn't a booking (passport, visa, TDAC
   QR, insurance), all destination logistics, anything from WhatsApp or Instagram.
7. **Why you'd still use Google/WhatsApp:** navigation is Maps; friends send links
   over WhatsApp; the answer to "how does the BTS work" is a search, not Wanderlog.
8. **Probably don't need:** collaboration, voting, road-trip route optimization,
   expense splitting, the guides marketplace.
9. **Weak for your case:** it's a *planning* tool that goes quiet once you land.
   No during-trip retrieval surface. No logistics knowledge. Documents are an
   afterthought bolted to bookings.

#### TripIt — *the best at one thing, indifferent to the rest*

1. **Optimized for:** turning confirmation emails into a reliable timeline.
2. **Designed for:** the frequent business flyer.
3. **Mental model:** Trip → chronological timeline of confirmed plans.
4. **Exceptional at:** email parsing (since 2006, still the benchmark). Free tier
   includes forwarding, offline itineraries, and calendar sync. Pro adds real-time
   flight alerts, gate/baggage guidance, "go now" departure nudges.
5. **Friction:** if it isn't a confirmed booking, it doesn't exist. No concept of
   "places I might want to go." Free tier caps documents at 3 per trip (25 on Pro).
   Parser fails on smaller/independent vendors — a real problem for Indian and Thai
   direct bookings. Trustpilot has recurring complaints about mis-parsed dates and
   multi-day tours collapsed to one hour.
6. **Still outside it:** intent, ideas, places, logistics, anything unbooked.
7. **Why you'd still use others:** it can't answer "what should I do today."
8. **Probably don't need:** fare-refund monitoring, seat tracking, loyalty points.
9. **Weak for your case:** it is the *anti*-model of what you want — confirmed
   plans only, no exploratory layer, thin document handling.

#### Google Travel — *retreating, but hard to beat on the one thing it does*

1. **Optimized for:** search and booking; trip organization is residual.
2. **Designed for:** everyone, shallowly.
3. **Mental model:** Gmail is the database; a trip is a filtered view of it.
4. **Exceptional at:** zero-effort capture. You book, it appears in Calendar. No
   forwarding, no app, no account setup. This is a genuinely high bar.
5. **Friction:** almost no editing surface, no places layer, no documents, no
   offline. Google removed the trip summary in 2023.
6. **Still outside it:** everything except flights/hotels/some restaurant bookings.
7. **Why you'd still use it:** it's free and already running. Passive capture is
   the feature everything else tries to replicate with forwarding.
8. **Probably don't need:** the booking funnel.
9. **Weak for your case:** it is not a workspace and Google has stopped pretending
   it is.

#### Tripsy — *quietly the closest on documents*

1. **Optimized for:** a personal, well-organized trip record on iOS.
2. **Designed for:** the detail-oriented solo/couple traveller in the Apple ecosystem.
3. **Mental model:** Trip → reservations + documents + notes, offline-first.
4. **Exceptional at:** document handling — emails, PDFs, images, tickets, notes,
   Files/camera import, full offline access. Email parsing via `my@tripsy.app`.
5. **Friction:** **iOS only, no Android, no real web app.** Weaker places/map layer.
6. **Still outside it:** logistics knowledge, cross-device access, AI retrieval.
7. **Why you'd still use others:** planning and map work happen elsewhere.
8. **Probably don't need:** n/a — it's lean.
9. **Weak for your case:** platform lock-in is likely disqualifying, and it has no
   context-aware layer.

#### Lambus, Stippl, Mindtrip/Layla — *briefly*

- **Lambus:** genuinely broad (documents, expenses, waypoints, offline, Android+iOS),
  strong in Europe, and notably ships **MCP integration** — you can drive it from
  Claude/ChatGPT. That last point is worth taking seriously: it's the closest
  existing implementation of "AI retrieval over my trip."
- **Stippl:** the most feature-complete on paper (AI generation, multi-currency
  expenses, packing, booking integrations) but reviews consistently flag stability
  bugs. Risky for a trip you actually have to take.
- **Mindtrip / Layla:** optimized for *generating* plans and *booking* them.
  Post-booking organization is not their business. Layla is now Expedia-owned.

---

## 4. User / problem analysis by phase

### Phase A — Before booking (inspiration, research, shortlisting)
- **Jobs:** collect candidate places; judge feasibility; compare options.
- **Current tools:** Instagram/YouTube saves, WhatsApp forwards, browser tabs,
  Google Maps "Want to go," ChatGPT, blog posts.
- **Pain:** saved things lose their *why*. An Instagram save six weeks later is a
  photo with no name, no location, no reason.
- **Fragmentation:** very high. **Frequency:** high, bursty. **Severity:** medium
  (annoying, not blocking).
- **Opportunity:** **capture with context** — the single highest-leverage moment,
  because everything downstream depends on it. Well-served by nobody: Wanderlog
  requires you to already know the place name; Maps drops a pin with no note.

### Phase B — After booking (consolidation, organization)
- **Jobs:** gather confirmations; group places by destination; learn logistics.
- **Current tools:** Gmail, Wanderlog/TripIt, Notes, Maps lists.
- **Pain:** the booking *email* has the confirmation number, the *app* has the
  cancellation policy, the *PDF* has the QR. Three sources per booking.
- **Frequency:** low (a handful of times). **Severity:** medium.
- **Opportunity:** this is where TripIt/Wanderlog genuinely work. **Weakest point
  of differentiation for you.**

### Phase C — Pre-departure (final checks)
- **Jobs:** confirm documents; TDAC; currency; eSIM; packing; airport logistics.
- **Current tools:** memory, a Notes checklist, frantic Gmail searching.
- **Pain:** no single "am I actually ready" view. Thailand adds a hard requirement
  — the **TDAC must be filed within 72 hours of departure** and the QR saved offline.
- **Frequency:** once per trip. **Severity:** HIGH — failures here are trip-blocking.
- **Opportunity:** a **destination-aware readiness checklist**. Nobody does this
  well because it requires per-destination knowledge, which doesn't scale for a
  venture-backed company but scales fine for one person and one country.

### Phase D — During travel (the retrieval phase)
- **Jobs:** find the hotel address; find the booking number; decide what to do with
  four free hours; get from A to B; retrieve a ticket at a gate.
- **Current tools:** Maps, Gmail search, Photos, Grab, WhatsApp, Wallet.
- **Pain:** high-stress, low-bandwidth, sometimes offline, often one-handed. The
  cost of a failed lookup here is real — a missed entry, a wrong taxi, a lost QR.
- **Frequency:** MANY times daily. **Severity:** HIGH.
- **Opportunity:** **this is the strongest opportunity in the entire journey and it
  is the least served.** Every planner optimizes for the desktop planning session
  and goes quiet the moment the trip starts. TripIt's flight alerts and iOS 26's
  Wallet Live Activities are the only real during-trip surfaces, and both are
  flight-only.

### Phase E — After travel
- **Jobs:** settle expenses; keep photos; remember recommendations for friends.
- **Current tools:** Splitwise, Photos, memory.
- **Frequency:** once. **Severity:** LOW.
- **Opportunity:** minimal. **Classic scope trap** — feels meaningful, almost never used.

**Conclusion:** severity and frequency both peak in **Phase D**, and Phase D is
where incumbents are thinnest. Phase B — where you listed the most features — is
where they are strongest.

---

## 5. Fragmentation map

What a traveller actually touches for a single trip:

| Information | Where it lives now | Times needed | Naturally belongs with |
| --- | --- | --- | --- |
| Flight times, PNR | Gmail + airline app + Wallet | many | hotel, transfer, documents |
| Boarding pass | Wallet / airline app / PDF / screenshot | 2–4 per flight | flight |
| Hotel address (in Thai) | Booking email / Agoda app | many | transport, saved places nearby |
| Hotel confirmation no. | Gmail / OTA app | 2–3 | hotel address, check-in |
| Activity voucher QR | Email / PDF / screenshot | 1 each, time-critical | date, location |
| Passport / visa / insurance | Photos / Drive / physical | few, critical | pre-departure checklist |
| TDAC QR | Email / screenshot | 1, trip-blocking | arrival |
| Saved places | Maps lists + Instagram + WhatsApp + notes | many | destination, hotel proximity |
| Why I saved a place | **nowhere** | many | the place |
| How to get around | blogs / YouTube / ChatGPT / Citymapper | many | destination |
| Airport→hotel transfer | blogs / Grab / hotel email | 2 per city | arrival moment |
| eSIM details | Airalo app / email | 1–2 | pre-departure + arrival |
| Currency, cash vs QR | XE / blogs | many | destination |
| Emergency numbers | Google search | hopefully 0 | destination |
| Expenses | bank app / Splitwise / memory | daily | trip |

**Two observations that matter more than the table:**

1. **The highest-value column is "naturally belongs with" — and the most frequent
   pairing is `hotel address + how to get there + confirmation number + saved places
   nearby`. That cluster is currently split across four apps and is exactly your
   Bangkok-airport scenario.** That's the product, if there is one.

2. **"Why I saved a place" lives nowhere at all.** Not in Maps, not in Instagram
   saves, not in Wanderlog. It's the only row with no home, and it's the row that
   makes all the other saved-place data useless six weeks later.

---

## 6. Existing-product gaps — precisely

**Real gaps (nobody serves these well):**

- **G1. Destination logistics as structured, trip-attached knowledge.** Metro,
  transfers, SIM, currency, payment norms, customs, emergency. Exists only in
  per-country tourism apps, disconnected from your trip.
- **G2. Context-aware retrieval.** "Given where I am and what time it is, what do
  I need?" No planner does this. Flight-only approximations exist (TripIt Pro,
  iOS 26 Wallet).
- **G3. Low-friction capture with preserved intent.** Paste an Instagram link or a
  WhatsApp message and have it become a structured place with a reason attached.
- **G4. Documents as first-class objects.** Everywhere except Tripsy and Lambus,
  documents are attachments to bookings, so passport/visa/insurance/TDAC have no home.
- **G5. Cross-vendor consolidation for Indian travellers.** Structurally unsolvable
  by the OTAs because it's against their interest.

**Not gaps (do not build these):**

- Unscheduled places grouped by destination — **Wanderlog already does exactly this.**
- Email→booking parsing — TripIt has had 20 years; Wanderlog claims ~98%.
- Expenses and splitting — commodity.
- Collaboration — commodity, and irrelevant if you travel solo.
- Offline itineraries — standard on paid tiers.

---

## 7. Product opportunities, ranked

| # | Opportunity | Gap | Evidence strength | Effort |
| --- | --- | --- | :-: | :-: |
| 1 | **"Right now" context surface** — one screen answering where am I staying / how do I get there / what's nearby / where's my QR | G2 | High | Medium |
| 2 | **Destination logistics pack** — curated Thailand knowledge attached to the trip | G1 | High | Low (manual) |
| 3 | **Paste-anything capture** — URL/screenshot/message → structured place or booking with intent preserved | G3, G4 | Medium | Medium |
| 4 | **Unified document vault** — every document, offline, retrievable in two taps | G4 | High | Low |
| 5 | Natural-language retrieval over your own trip | G2 | Medium | Medium |
| 6 | Cross-vendor booking consolidation | G5 | Medium | High (see §9) |

Opportunities 2 and 4 are **low effort and high value** — and neither requires AI,
integrations, or approval from Google. That is a strong signal about where to start.

---

## 8. AI opportunities — where it genuinely earns its place

**Strong (AI does something nothing else can):**

- **Extraction from unstructured input.** PDF / screenshot / forwarded email /
  pasted WhatsApp text → structured booking. This is the one place AI clearly
  beats both manual entry and traditional parsers, because traditional parsers
  break on exactly the long tail (independent Thai hotels, small activity vendors)
  where TripIt is documented to fail. A vision model reading a screenshot doesn't
  care about email templates.
- **Intent capture.** "This rooftop bar looked amazing, near Sathorn" →
  `{type: bar, area: Sathorn, note: "rooftop", source: instagram}`. Removes the
  form-filling that kills every save-a-place flow.
- **Constrained recommendation over your own data.** Not "what should I do in
  Bangkok" (ChatGPT does that better) but "of the 14 places I saved, which are
  within 20 minutes of my hotel and open now." The value is the *constraint to your
  own saved set*, not the world knowledge.

**Weak (bolted-on chatbot):**

- Generating itineraries — Mindtrip/Layla do it better and it isn't your problem.
- General destination Q&A — that's ChatGPT, and you'll use ChatGPT.
- Chat as the *primary* interface for retrieval. At Bangkok airport, one-handed,
  on bad wifi, typing a question and waiting three seconds for a generated answer
  is *worse* than a screen that already shows the hotel address. **AI should do the
  organizing at write-time, not the retrieving at read-time.** This is the single
  most important design conclusion in this document.

**Prior art:** Lambus ships MCP, so ChatGPT/Claude can already query a trip.
Wanderlog has an AI assistant. Nobody has done write-time structuring well.

---

## 9. Key risks

| Risk | Severity | Notes |
| --- | :-: | --- |
| **Gmail integration is gated** | **High** | Gmail read access is a *restricted* scope. Production use beyond ~100 users requires an annual CASA assessment by a Google-approved lab — roughly $540 (DAST) to $5,000+ (pen test) per year, renewed every 12 months. **For a personal tool under 100 users this is a non-issue** (test-mode OAuth). For a product it's a hard, recurring cost and an ongoing compliance burden. This is a large part of why Wanderlog paywalls Gmail scanning. |
| **Google Places API cost** | Medium | The pooled $200/month credit was retired in March 2025. Text Search / Nearby Search bill at ~$32 per 1,000 calls (first 100k). Free tier is now per-SKU: 10k Essentials, 5k Pro, 1k Enterprise. A places-heavy app gets expensive fast; aggressive caching is mandatory. |
| **Retention / frequency** | **High** | ~18% day-1 → ~2.8% day-30 retention for travel planners. Structural, not fixable with features. **The core argument against this as a business.** |
| **Google Maps dependency** | Medium | You will not beat Maps at navigation or reviews, and shouldn't try. The right posture is to *link out* to Maps and own the layer above it. Accept the dependency; don't fight it. |
| **AI hallucination** | **High** | A wrong hotel address or confirmation number at 1am in Bangkok is a genuine failure. Extraction must show its source and stay editable. Never present a generated fact as a stored one. |
| **Offline** | **High** | The during-trip moments of highest value are frequently the ones with worst connectivity. Offline is a **correctness requirement**, not a feature. This is a documented top cause of travel-app abandonment. |
| **Document privacy** | Medium | Passport scans and visas. For a personal tool, store them locally or in your own storage; don't build an unnecessary liability. |
| **Incumbent strength** | Medium | Wanderlog + Tripsy together cover most of the brief. A new entrant needs a reason to switch, and "slightly better organized" is not one. |
| **Scope traps** | **High** | Ranked worst first: in-app booking, collaboration, expense splitting, itinerary optimization, social/trip-sharing, a recommendation engine, post-trip memories, a general AI travel agent. Every one is attractive, none solves your Bangkok-airport problem. |

---

## 10. Preliminary hypotheses

**H1. The itinerary-vs-workspace distinction is real but you've mis-located it.**
The meaningful axis isn't `days` vs `destinations` — Wanderlog already supports both.
It's **plan-time vs use-time**. Every incumbent optimizes for the desktop planning
session. Almost nothing optimizes for the moment you're standing at an airport.
That's the actual distinction, and it's sharper than the one you proposed.

**H2. The context-centric model is the strongest of your three, and it's mostly
unbuilt.** Not because it's hard, but because it's hard to *monetize* — it creates
no booking event and no affiliate commission. Which is precisely why it's a good
fit for something you build for yourself.

**H3. Destination logistics is the most underserved item on your list and the
easiest to build.** It's content, not engineering. It doesn't scale for a startup
(per-country curation) but scales perfectly for one person and one country.

**H4. Manual entry is fine — possibly better — at your scale.** You have one trip,
maybe 10 bookings. Gmail integration would cost days of OAuth work plus an annual
audit to save perhaps 40 minutes. **Paste-and-extract beats integration** for a
personal tool. This inverts the assumption in your brief.

**H5. AI belongs at write-time, not read-time.** Structuring on capture; plain
fast UI on retrieval. A chatbot at the airport is a worse experience than a screen
that already shows the answer.

**H6. The killer loop is `Capture cheaply → structure automatically → retrieve
instantly in context`,** with the load-bearing step being *capture cheaply*.
Every personal travel tool dies at capture: if saving takes more than five seconds,
you stop, and an empty tool is worthless on day one of the trip.

**H7 (the uncomfortable one). As a business this is weak; as a personal tool it's
strong.** Low frequency, high incumbent coverage, no natural monetization, a
compliance moat on the one integration that would matter, and Google/Apple
absorbing the highest-frequency slices from the OS layer. But as a tool for *your*
Thailand trip — where you can hard-code Thailand, skip auth, skip multi-tenancy,
skip collaboration, and curate logistics by hand — it's genuinely useful and a
few weekends of work.

**Preliminary leaning: B or D.** Reserved pending your answers.

---

## Sources

Wanderlog: [pricing/features](https://wanderlog.com/plan-a-trip) ·
[App Store](https://apps.apple.com/us/app/wanderlog-travel-planner/id1476732439) ·
[Gmail connection help](https://help.wanderlog.com/hc/en-us/articles/13302942899099-Is-it-safe-to-connect-my-Gmail-account-to-Wanderlog) ·
[Pro pricing analysis](https://monkeyeatingmango.com/blog/wanderlog-pricing-2026/) ·
[structure/workflow discussion](https://community.ricksteves.com/travel-forum/general-europe/trial-of-wanderlog-and-tripit-inspired-by-trip-research-post)
TripIt: [official pricing](https://www.tripit.com/web/pro/pricing) ·
[review](https://www.going.com/guides/tripit-review) ·
[Trustpilot complaints](https://www.trustpilot.com/review/www.tripit.com)
Google: [Google Travel (Wikipedia)](https://en.wikipedia.org/wiki/Google_Travel) ·
[trip summary removal](https://skift.com/2023/05/11/google-travel-eliminated-trip-summary-feature/) ·
[Maps list limitations](https://www.wandrly.app/blog/google-maps-saved-places)
Others: [Lambus](https://www.lambus.com/) · [Tripsy review](https://www.wandrly.app/reviews/tripsy) ·
[Stippl comparison](https://www.wandrly.app/comparisons/tripit-vs-stippl) ·
[AI planner testing](https://www.travelanywhere.blog/blog/best-agentic-ai-travel-apps-2026-mindtrip-layla-stippl-stardrift-wanderlog-tested)
India: [MakeMyTrip](https://en.wikipedia.org/wiki/MakeMyTrip) ·
[Cleartrip/IRCTC](https://www.businesstoday.in/latest/corporate/story/cleartrip-to-challenge-ixigo-makemytrip-to-foray-into-train-bookings-527551-2026-04-27) ·
[India travel apps 2026](https://tripcabinet.com/blog/best-travel-apps-india-international-2026)
Technical: [Google restricted scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification) ·
[CASA cost analysis](https://deepstrike.io/blog/google-casa-security-assessment-2025) ·
[Places API billing](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing) ·
[Places pricing 2026](https://openplacesapi.com/blog/google-places-api-pricing)
Retention: [travel app retention benchmarks](https://asd.team/blog/improving-travel-app-retention-rate/) ·
[why travel apps fail](https://www.jploft.com/blog/why-online-travel-apps-fail)
Thailand: [arrival guide](https://itsbetterinthailand.com/guides/thailand-arrival-survival/) ·
[TDAC](https://en.wikipedia.org/wiki/Thailand_Digital_Arrival_Card)
Apple: [iOS 26 Wallet travel features](https://apple.gadgethacks.com/news/ios-26-wallet-update-transforms-iphone-into-travel-hub/)
