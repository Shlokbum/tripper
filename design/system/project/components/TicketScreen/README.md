# TicketScreen

One hop of a journey — a flight, a ferry, a bus — on a screen of its own. Tapping a Ticket or TransitStub on a day, or a ticket on the Tickets tab, opens this for that hop only.

It's ordered by the moments you open it:

1. **Before you leave** — the hero ticket: operator and number, both ends with terminal and time. Then the actions: **Airport** (or Pier, or Pick-up) opens the departure point in Maps; **Status** opens Google's live flight status for the flight number; **Check in** opens the airline's page if one was saved.
2. **At the counter** — the PNR, large, with Copy, under the perforation. The E-TICKET below it.
3. **At the gate** — BOARDING PASSES, one slot per traveller, then gate and seats. A filled slot opens the pass full screen and keeps the phone awake.
4. **On arrival** — NEXT: the next hop, the gap the app can see, or tonight's stay. It opens that, so the day is one tap away.

**Provide:** the hop, the trip's travellers, the hop's documents, and the next step.

- The header's back button and the phone's back gesture do the same thing.
- A ferry, bus or van has the same screen: Pier or Pick-up, then Call and WA to the operator; no Status. Its files go under TICKET, with no per-person slots.
- Show only details that were entered. No gate yet means no gate row, not "Gate: —".
- Edit opens the form for this hop alone.
