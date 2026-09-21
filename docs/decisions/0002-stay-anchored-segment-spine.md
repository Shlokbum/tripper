# 0002. Model a trip as an ordered sequence of segments, anchored on stays

- **Date:** 2026-09-21
- **Status:** accepted

## Context

The dominant model in travel products is `Trip → Days → Activities` (Wanderlog,
TripIt, Google Travel). The brief explicitly rejected day-by-day scheduling and
proposed `Trip → Destinations → {places, bookings, documents}` instead.

Interviewing against the real Thailand itinerary showed both models fail on it.
The trip is 9 nights, 6 stays and 8 transit legs. 28 September is a single
eight-hour travel day spanning two islands; 30 September contains a ferry, a
domestic flight and a road transfer. A day-based model cannot represent either
coherently, and a destination-based model has nowhere to put the movement.

Separately, almost every retrieval described in the interview resolved against
*where I am sleeping tonight* — how do I get there, what is my confirmation
number, what is nearby, what did I save around here — rather than against a date
or a destination.

## Decision

A Trip is an **ordered sequence of Segments** that covers its full duration with
no gaps. A Segment is either a **Stay** (stationary: dates, geo, address in both
local and Latin script, confirmation) or a **Transit** (moving: mode, origin,
destination, times, booked-or-not).

`Now` is defined as the Segment containing the current timestamp. Bookings,
Documents and Places optionally reference a Segment. Places additionally belong
to an *area* and are surfaced by proximity to the current Stay — never assigned
to a date.

## Consequences

- The home screen falls out of the model for free: render `Now` and `Next`.
- Travel days are representable as first-class objects rather than gaps between
  days, which matters because on this trip they are the highest-risk parts.
- `Transit.isBooked` surfaces unbooked legs, which is a genuine safety feature.
- Spontaneity is preserved: nothing is ever assigned to a date.
- Cost: segments must stay ordered and non-overlapping, so edits need validation.
- Cost: "what am I doing on the 29th" needs a derived view rather than a lookup.
  Acceptable — it was an explicit non-goal.

## Alternatives considered

- **`Trip → Days → Activities`.** Industry standard, well understood, and rejected
  by the brief. Cannot represent an 8-hour two-island travel day.
- **`Trip → Destinations → buckets`** (the original brief). Better, but has no home
  for transit — which is the riskiest part of this itinerary — and "destination"
  is ambiguous when you sleep in six places across four regions.
- **Flat timeline of events** (TripIt). Simple, but provides no anchor for "where
  am I staying", which is the single most frequent query.
