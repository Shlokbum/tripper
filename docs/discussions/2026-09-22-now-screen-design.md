# 2026-09-22 — Now screen design direction

Canvas: https://claude.ai/artifact/6JVSuqNyLseq8z4Fn7GbUV

## Explored

Three directions for the Now screen, same moment (Sat 26 Sep, crossing to
Koh Phangan): **A · Ticket** (the trip as documents), **B · Route** (the trip as
a transit line), **C · Place** (tonight's destination as a poster).

## Owner's call

C. "Looks crazy good", especially a distinct design for each place. A is liked
but too text-heavy for the main screen — keep the ticket idea for transit.

## Decisions

**Now becomes one screen per day.** Opens on today in the trip's timezone;
swipe or tap through the days. Before the trip it opens on day 1.

**A day belongs to where you sleep that night.** The poster is tonight's place.
This also answers multi-city days: 30 Sep is Koh Phi Phi → Phuket → Bangkok →
Pattaya, and the poster is simply Pattaya, with "from Koh Phi Phi, via Phuket and
Bangkok" beneath it and each hop listed in the sheet.

**The three directions stop competing and take a job each:**
- C is the day screen (Now)
- A's ticket is how a transit hop with details is drawn, inside C
- B's route line becomes the Trip tab — the whole trip at a glance

**"Not booked" is gone.** The owner books ferries and taxis on the spot and
won't record them, and adds flights regardless. So "not booked" was nagging
about the normal case. Missing transport is now just absent information, shown
in three calm states:

| State | Shown as |
| --- | --- |
| Details added | a full ticket (carrier, number, times, PNR) |
| Mode chosen, no details | a slim stub marked "On the day", neutral grey |
| Nothing added | a dashed prompt — "How are you getting there?" |

No warning colours for any of them. The Trip hub's "N legs without transport"
warning should go the same way.

**A gap worth detecting:** a flight that lands somewhere other than the
destination (Phuket → Bangkok, sleeping in Pattaya) leaves a hole the app can
see. The 30 Sep screen suggests "Bangkok → Pattaya — how are you getting there?"

## Palettes per place

Screenprint-style flat bands, no photos: Koh Phangan dawn (coral sky, teal sea),
Koh Phangan midday (blue sky, green islands), Pattaya dusk (low sun, plum
shoreline), Bangkok night (indigo, skyline, gold river). The sky can follow the
time of day.

## Open

- The data model still carries `isBooked`. With "not booked" gone from the UI,
  either drop it or keep it purely as "has a confirmation".
- Implementation timing: offline is still unbuilt and matters more at a pier.
