# 2026-09-21 — Onboarding decisions

## Settled

| Question | Decision |
| --- | --- |
| How much up front | **Sleep chain only.** Trip basics + where you sleep each night. Hotels, addresses, confirmations, transit, documents and places all accumulate inside the app afterwards. |
| Travellers step | **Cut from v1.** Money is cut and per-person documents moved to Next, so traveller records currently buy nothing. The `Traveller` entity stays in the schema. |
| Multi-trip | **Single trip for v1.** No trip list, no switcher. Additive later. |
| Booking import | **Both paths.** Manual (place search → nights → optional check-in/out) and paste/upload. Constraint from the owner: *"we don't want to extract incorrect details there."* |

## The extraction-safety rule

Extraction **proposes**, the user **confirms**. Nothing saves until reviewed.
Any field the parser cannot resolve with confidence is left **blank and labelled
"not found"** rather than filled with a plausible guess. A wrong confirmation
code that looks confident is worse than an empty field the user can see.

Every extracted field shows its source and stays editable.

## The design insight: don't ask about transit

Stays are booked; transit mostly is not. Asking "how do you get from A to B"
eight times produces a wall of blanks. Instead the user enters **only where they
sleep, in order**, and the app creates an unfilled transit segment wherever two
consecutive stays are in different places.

Onboarding drops from ~14 entries to ~6, and unbooked legs become a tracked
to-do list rather than a form the user cannot complete.

## Open issue found while testing the prototype

**Do stay dates derive from the chain, or does each stay carry its own dates?**

The prototype derives them: trip start + cumulative nights. That guarantees no
gaps or overlaps and means the user never types a date twice. But it also
discards real dates — pasting a booking for 26–28 Sep into the first slot places
it at 25 Sep, because position in the chain wins over the extracted dates.

Two options:

1. **Derived (current).** Simple, always consistent, no impossible chains. But a
   pasted booking's real dates are silently overridden, which sits badly next to
   the extraction-safety rule above.
2. **Explicit per stay.** Each stay carries its own check-in and check-out.
   Accurate and honours extracted data, but permits gaps and overlaps, so the app
   must detect and report them.

Leaning **explicit**, precisely because it is consistent with the rule that the
app never silently overrides what the user supplied. Needs the owner's call.

## Prototype

`docs/onboarding-prototype.html` — clickable. Real: flow, chain logic, gap
detection, date arithmetic, completion meter, extraction review. Faked: place
search returns a sample list; extraction is regex rather than a model.
