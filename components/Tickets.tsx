"use client";

// The Tickets tab: every hop that has details, in the order you'll use them.
// Hops with only a mode ("Ferry, on the day") live on their day, not here.

import { dayName, formatShort } from "@/lib/dates";
import type { Leg } from "@/lib/chain";
import { hasDetails, hopEnds } from "@/lib/days";
import { Ticket } from "./Now";

export default function Tickets({ legs, onOpenHop }: { legs: Leg[]; onOpenHop: (hopId: string) => void }) {
  const groups = legs
    .map((leg) => {
      const hops = leg.hops.filter((h) => h.mode);
      const shaped = { ...leg, hops };
      return {
        leg,
        tickets: hops
          .map((h, i) => ({ hop: h, ...hopEnds(shaped, i) }))
          .filter((t) => hasDetails(t.hop)),
      };
    })
    .filter((g) => g.tickets.length > 0);

  return (
    <div className="tp-root pane tickets">
      <h1 className="ask">Tickets</h1>
      {groups.length === 0 ? (
        <p className="hint">
          No tickets yet. Add a flight number, times or a booking reference to a leg on the
          Trip tab, and it appears here.
        </p>
      ) : (
        groups.map(({ leg, tickets }) => (
          <section key={leg.key} className="ticket-group">
            <span className="tp-label">
              {dayName(leg.travelDate)} {formatShort(leg.travelDate)} · {leg.fromPlace} → {leg.toPlace}
            </span>
            {tickets.map((t) => (
              <Ticket key={t.hop.id} hop={t.hop} from={t.from} to={t.to} onClick={() => onOpenHop(t.hop.id)} />
            ))}
          </section>
        ))
      )}
    </div>
  );
}
