# 2026-09-21 — Interview round 1 + follow-up research

## What Shlok told me

**On the Bangkok-airport scenario (Q1).** Hypothetical, but the underlying need is
real and broader than I'd framed it. The concrete pains named:
- Hostel/stay location is **in Thai script** — can't remember it, can't easily
  search it, can't easily communicate it. Wants to tap a saved location, not retype it.
- Wants to go from "where am I staying" → "book a cab there" with minimal back-and-forth.
- Metro: which line, where to buy the card.
- Flight tickets and documents retrievable in the same place.
**Core job: reduce back-and-forth, not "plan my day."**

**On motivation (Q2).** Genuinely dual, and he said both parts plainly: he wants
the tool (stop digging through WhatsApp/Gmail) *and* he wants the experience of
building it as a product manager. Both are legitimate outcomes; they're not in conflict.

**On how he saves places today (Q3).** Instagram saves, Google Maps pins (when the
location is available), WhatsApp-to-self. Scattered, no single home.
> "Instagram reels are the biggest source of this information, and it's difficult
> to keep track of it or have it in one place."
**This is the single most important fact from the interview.**

**On bookings (Q4).** Stays and flights all booked. Hostelworld for stays,
MakeMyTrip (via Amazon Pay) for flights. Nothing else booked — no activities,
transfers, or restaurants. Small, known set of vendors.

**On device (Q5).** Phone only. "There is no use case for a laptop here."

**On the A/B/C tradeoff (Q6).** A (documents/bookings offline) definitely; B
(saved places by destination) also; C (logistics pack) only sort of — his counter
was better than my proposal: **don't curate content, deep-link out.** One tap to
a pre-formed Google/Maps search, or fetch live, rather than maintaining a
knowledge base.

**On failure (Q7).** Day-3 abandonment would be the failure. Wants auto-populated
context around anchor points — named "nearest 7-Eleven to my stay" specifically.

**Additional asks, unprompted:**
- Never been to Thailand; 6 years since any international travel. Wants to know
  what he doesn't know.
- Help with payments and tracking spend.
- Notes on places, including **visited / not visited** state.
- **Cluster places that are in the same direction so he can cover them in one go.**

## Follow-up research triggered by the above

### 1. The Instagram-reel-to-map category already exists — and it's crowded

Searching the specific pain he named turned up an entire 2026 product category:
**Plotline**, **Triply**, **DocentPro (SpotFetch)**, **Stasht**, **Dream Trip**.

Plotline is the sharpest: share a Reel via the iOS share sheet, it reads the
video, caption and metadata, extracts *every place mentioned*, pins them on a map,
and groups them into Collections by destination. It also ingests TikTok, YouTube,
Google Maps lists and blog posts through the same flow. Triply does share-sheet
extraction straight from the IG share button with no copy-paste.

**This directly attacks the #1 pain he named.** It has to be taken seriously.

**But:** these are capture→map tools. They hold no bookings, no documents, no
flight tickets, no confirmation numbers. They stop at the pin.

### 2. Web Share Target is not available on iOS Safari PWAs

- **Android + Chrome PWA:** Web Share Target works. Share a reel straight into
  an installed web app. (Chrome specifically — other Chromium browsers don't.)
- **iOS Safari PWA:** not supported as of 2026. A PWA cannot register as a share
  target. Capture would degrade to: copy link → switch app → paste. Three extra
  steps, which breaks the five-second rule that the whole loop depends on.

**This makes "iPhone or Android?" the single highest-stakes unanswered question.**
It decides whether the core capture loop is one tap or four, and therefore whether
a PWA is viable at all or a native/React Native app is required.

### 3. Instagram's official API is a dead end for this

- Personal Instagram accounts can no longer be accessed via any official API in
  2026 — Professional (Business/Creator) accounts only.
- No programmatic access to a user's *saved* posts.
- oEmbed still returns captions but needs an app access token and App Review;
  author and thumbnail fields were removed on 3 Nov 2025.

**Conclusion: don't integrate with Instagram.** The route that works without any
API is **share/screenshot → vision model → structured place**. Same conclusion as
H4 in the Phase 1 research: extraction beats integration.

## Revised hypotheses

**H1 (revised) — the distinction is plan-time vs use-time.** Unchanged and
reinforced. Every pain he named is a use-time pain.

**H3 (revised, and he corrected me) — logistics should be deep links, not content.**
He's right for *lookup-able facts* (nearest ATM, nearest 7-Eleven) where Maps is
already better. He's wrong, I think, for *decision knowledge* (which airport
transfer, whether to buy a Rabbit card, cash vs PromptPay) — searching that at
11pm, jet-lagged, on hostel wifi means reading three blogs with ads. Those want a
pre-digested five-line answer. The split is the design, not one or the other.

**H8 (new) — every individual piece of this is solved by someone; the combination
is not.** Plotline solves capture. Tripsy solves documents. Wanderlog solves places.
Nobody holds all three at the moment of retrieval. That's a weak moat for a startup
and exactly the right reason to build a personal tool.

**H9 (new) — the anchor is the stay, not the day.** Almost every retrieval he
described resolves against *where I'm staying right now*: how do I get there,
what's near it, what's my confirmation number, where's the nearest 7-Eleven.
The stay — not the date — looks like the organizing primitive.

**H10 (new) — "cover these in one go" is geographic clustering, not itinerary
planning.** It's the spontaneous middle ground between Wanderlog's day-planning
and an unsorted pin dump, and it's genuinely differentiated. Worth pursuing.

## Open questions going into round 2

1. iPhone or Android? (blocks the entire architecture decision)
2. What are the actual trip dates? (his original brief referenced 29 September)
3. Solo or with people?
4. How many places are already saved, and where?
5. Is he willing to install something, or does it need to be a URL?
