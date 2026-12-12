"use client";

// The Tickets & docs tab: everything you show someone, in the tab you reach
// for. Tickets first, exactly as they've always been — every hop that has
// details, in the order you'll use them, times at a glance. Then the
// documents: the desk, for the road, each stay's booking.
//
// Hops with only a mode ("Ferry, on the day") live on their day, not here.

import type { Leg } from "@/lib/chain";
import { dayName, formatShort } from "@/lib/dates";
import { hasDetails, hopEnds, legHeading } from "@/lib/days";
import { isDemo } from "@/lib/demo";
import type { Shown, Target } from "@/lib/docs";
import type { Stay, Trip, TripDoc } from "@/lib/types";
import DocSections from "./Documents";
import { Ticket } from "./Now";

/**
 * A leg's heading. In the demo it says how ("Flight to Phuket, then taxi to
 * Surat Thani"), because only the hops with details show below it. The real
 * app keeps the places until its owner decides to change it there too.
 */
const heading = (leg: Leg) => (isDemo ? legHeading(leg) : `${leg.fromPlace} → ${leg.toPlace}`);

export default function Tickets({ trip, stays, legs, docs, onOpenHop, onOpenLeg, onAdd, onView, onShowDesk, onShowFood }: {
  trip: Trip | null;
  stays: Stay[];
  legs: Leg[];
  docs: TripDoc[];
  onOpenHop: (hopId: string) => void;
  onOpenLeg: (key: string) => void;
  onAdd: (target: Target, file: File) => Promise<void>;
  onView: (doc: TripDoc, title: string) => void;
  onShowDesk: (set: Shown[]) => void;
  onShowFood?: () => void;
}) {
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
      <h1 className="ask">Tickets &amp; docs</h1>
      {groups.length === 0 ? (
        <p className="hint">
          No tickets yet. Add a flight number, times or a booking reference to a leg on the
          Trip tab, and it appears here.
        </p>
      ) : (
        groups.map(({ leg, tickets }) => (
          <section key={leg.key} className="ticket-group">
            <span className="tp-label">
              {dayName(leg.travelDate)} {formatShort(leg.travelDate)} · {heading(leg)}
            </span>
            {tickets.map((t) => (
              <Ticket key={t.hop.id} hop={t.hop} from={t.from} to={t.to} onClick={() => onOpenHop(t.hop.id)} />
            ))}
          </section>
        ))
      )}
      {trip && (
        <DocSections trip={trip} stays={stays} legs={legs} docs={docs}
                     onAdd={onAdd} onView={onView} onOpenLeg={onOpenLeg} onShowDesk={onShowDesk} onShowFood={onShowFood} />
      )}
    </div>
  );
}
