"use client";

import { formatShort, dayName } from "@/lib/dates";
import { legSummary, type Leg, type LegFills } from "@/lib/chain";
import { legDeparture, resolveNow, whenLabel, type NowState } from "@/lib/now";
import { directionsUrl, mapsUrl, telUrl } from "@/lib/maps";
import type { Stay, Trip } from "@/lib/types";

export default function Now({ trip, stays, legFills, today, onOpenStay, onOpenLeg, onOpenTrip }: {
  trip: Trip | null;
  stays: Stay[];
  legFills: LegFills;
  today: string;
  onOpenStay: (s: Stay) => void;
  onOpenLeg: (key: string) => void;
  onOpenTrip: () => void;
}) {
  const now: NowState = resolveNow(trip, stays, legFills, today);

  if (now.phase === "after") {
    return (
      <div className="pane">
        <h1 className="ask">{trip?.name} is over</h1>
        <p className="hint">Everything you saved is still here.</p>
        <div className="btnrow stack"><button className="ghost" onClick={onOpenTrip}>See the trip</button></div>
      </div>
    );
  }

  if (now.phase === "before") {
    return (
      <div className="pane">
        <p className="kicker">{now.daysUntil === 1 ? "Tomorrow" : `In ${now.daysUntil} days`}</p>
        <h1 className="ask">{trip?.name}</h1>
        {now.nextLeg && <LegCard leg={now.nextLeg} today={today} onOpen={onOpenLeg} lead="First leg" />}
        {now.nextStay && <StayCard stay={now.nextStay} lead="First night" onOpen={onOpenStay} />}
      </div>
    );
  }

  return (
    <div className="pane">
      {now.todayLeg && <LegCard leg={now.todayLeg} today={today} onOpen={onOpenLeg} lead="Today" hero />}
      {now.tonightStay
        ? <StayCard stay={now.tonightStay} lead="Tonight" onOpen={onOpenStay} hero />
        : !now.todayLeg && <div className="empty">Nothing scheduled today.</div>}
      {now.nextLeg && now.nextLeg.key !== now.todayLeg?.key && (
        <LegCard leg={now.nextLeg} today={today} onOpen={onOpenLeg} lead="Next" />
      )}
    </div>
  );
}

function StayCard({ stay, lead, hero, onOpen }: {
  stay: Stay; lead: string; hero?: boolean; onOpen: (s: Stay) => void;
}) {
  return (
    <section className={`card${hero ? " hero" : ""}`}>
      <p className="kicker">{lead} · {stay.placeName}</p>
      <h2 className="card-title">{stay.hotelName || stay.placeName}</h2>

      {stay.addressLatin && <p className="card-addr">{stay.addressLatin}</p>}

      <div className="actions">
        <a className="act fill" href={directionsUrl(stay)} target="_blank" rel="noreferrer">Directions</a>
        <a className="act" href={mapsUrl(stay)} target="_blank" rel="noreferrer">Map</a>
        {stay.phone && <a className="act" href={telUrl(stay.phone)}>Call</a>}
      </div>

      {stay.confirmationCode && (
        <p className="card-meta">Booking <b>{stay.confirmationCode}</b></p>
      )}
      {stay.notes && <p className="card-note">{stay.notes}</p>}

      <button className="linkish" onClick={() => onOpen(stay)}>Edit</button>
    </section>
  );
}

function LegCard({ leg, today, lead, hero, onOpen }: {
  leg: Leg; today: string; lead: string; hero?: boolean; onOpen: (key: string) => void;
}) {
  const depart = legDeparture(leg);
  const withMode = leg.hops.filter((h) => h.mode);
  const empty = withMode.length === 0;
  // Only flag a *partly* booked leg. When nothing is booked the summary line
  // already says so, and repeating it contradicts itself — "not booked" above
  // "not fully booked".
  const partlyBooked = withMode.some((h) => h.isBooked) && withMode.some((h) => !h.isBooked);
  // "Today · today" reads badly; the lead already says it.
  const when = whenLabel(today, leg.travelDate);
  const showWhen = when !== lead.toLowerCase();

  return (
    <button className={`card leg${hero ? " hero" : ""}${empty ? " warn" : ""}`} onClick={() => onOpen(leg.key)}>
      <p className="kicker">
        {lead}
        {showWhen && ` · ${when}`}
        {leg.travelDate !== today && ` · ${dayName(leg.travelDate)} ${formatShort(leg.travelDate)}`}
      </p>
      <h2 className="card-title">{leg.fromPlace} → {leg.toPlace}</h2>
      <p className="card-meta">{depart ? `Leaves ${depart} · ` : ""}{legSummary(leg)}</p>

      {withMode.map((h) => (
        <p className="hop-line" key={h.id}>
          <span className="hop-mode">{h.mode}</span>
          {h.carrier ? ` ${h.carrier}` : ""}
          {h.reference ? ` ${h.reference}` : ""}
          {h.bookingRef ? ` · ${h.bookingRef}` : ""}
          {h.fromPoint || h.toPoint ? ` · ${h.fromPoint ?? "?"} → ${h.toPoint ?? "?"}` : ""}
          {h.departTime ? ` · ${h.departTime}${h.arriveTime ? `–${h.arriveTime}` : ""}` : ""}
        </p>
      ))}

      {empty && <span className="flag warn">no transport yet — tap to add</span>}
      {partlyBooked && <span className="flag warn">not fully booked</span>}
    </button>
  );
}
