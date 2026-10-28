"use client";

// The Now tab: one screen per day of the trip, opening on today.
// Every rule here comes from design/system/project/README.md.

import { useRef, type CSSProperties } from "react";
import { dayName, daysBetween, formatLong, formatShort } from "@/lib/dates";
import type { Leg } from "@/lib/chain";
import { gapAfter, hasDetails, hopEnds, ordinal, stackEnds, type DayPlan } from "@/lib/days";
import { placeSize, sceneFor, type Shape } from "@/lib/scenes";
import { telUrl, whatsappUrl } from "@/lib/maps";
import type { Destination } from "@/lib/rides";
import { HOP_LABELS, type Hop, type SavedPlace, type Stay } from "@/lib/types";
import { groupSaves, saveSummary, toGoLine } from "@/lib/saves";
import { CashRow, type CashDoor } from "./Cash";
import { CopyIcon } from "./Copy";
import { Icon, MODE_ICON } from "./Icons";

export default function Now({ days, index, todayIndex, today, saves, onIndex, onOpenStay, onAddStay, onOpenLeg, onOpenHop, onOpenSaved, onOpenTrip, onGo, onOpenDays, immigration, cash }: {
  days: DayPlan[];
  index: number;
  /** The day that is actually today, when today falls inside the trip. */
  todayIndex: number | null;
  today: string;
  /** Every saved place on the trip; the day shows the ones for its place. */
  saves: SavedPlace[];
  onIndex: (i: number) => void;
  onOpenStay: (s: Stay) => void;
  onAddStay: () => void;
  /** Add transport to a leg that has none, or fill a gap. */
  onOpenLeg: (key: string) => void;
  /** A ticket or stub opens that one hop on its own screen. */
  onOpenHop: (hopId: string) => void;
  /** The place's saved list — the same list on every day you're here. */
  onOpenSaved: (place: string) => void;
  onOpenTrip: () => void;
  /** Maps, or the country's ride apps, for tonight's stay. */
  onGo: (d: Destination) => void;
  /** The day list, so the far end of the trip isn't nine swipes away. */
  onOpenDays: () => void;
  /** The desk — check-in and immigration — as a door on the day you land. */
  immigration?: { line: string; onOpen: () => void };
  /** Cash spent, at the foot of every day, and a + to log more. */
  cash?: CashDoor;
}) {
  const day = days[index];
  if (!day) {
    return (
      <div className="pane">
        <h1 className="ask">Nothing to show yet</h1>
        <p className="hint">Add where you sleep, and each day of the trip gets its own screen.</p>
        <div className="btnrow stack"><button className="fill" onClick={onOpenTrip}>Go to the trip</button></div>
      </div>
    );
  }

  const go = (i: number) => { if (i >= 0 && i < days.length) onIndex(i); };
  const startsIn = daysBetween(today, days[0].date);

  return (
    <div className="tp-root now">
      <Poster day={day} onPrev={() => go(index - 1)} onNext={() => go(index + 1)} onOpenDays={onOpenDays} />
      <div className="tp-sheet">
        <div className="tp-grab" aria-hidden="true" />

        {startsIn > 0 && (
          <p className="now-aside">Your trip starts in {startsIn === 1 ? "1 day" : `${startsIn} days`}.</p>
        )}
        {todayIndex !== null && todayIndex !== index && (
          <button type="button" className="now-aside link" onClick={() => go(todayIndex)}>
            Back to today
          </button>
        )}

        <DaySheet day={day} saves={saves} onOpenStay={onOpenStay} onAddStay={onAddStay} onOpenLeg={onOpenLeg}
                  onOpenHop={onOpenHop} onOpenSaved={onOpenSaved} onOpenTrip={onOpenTrip} onGo={onGo}
                  immigration={immigration} cash={cash} />
      </div>
    </div>
  );
}

/* ---------- poster ---------- */

function shapeStyle(s: Shape): CSSProperties {
  if (s.role === "water") return { top: s.y };
  const r = s.round;
  return {
    left: s.x, top: s.y, width: s.w, height: s.h,
    borderRadius: r === "circle" ? "50%" : r === "hill" ? "50% 50% 0 0" : r ? `${r}px ${r}px 0 0` : undefined,
  };
}

const isFullWidth = (s: Shape) =>
  s.role === "water" || ((s.x ?? 0) <= 0 && (s.x ?? 0) + (s.w ?? 0) >= 390);

function Poster({ day, onPrev, onNext, onOpenDays }: {
  day: DayPlan; onPrev: () => void; onNext: () => void; onOpenDays: () => void;
}) {
  const scene = sceneFor(day.place);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Swiping the poster pages the days, same as the arrows.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) onNext(); else onPrev();
  };

  const first = day.index === 0;
  const last = day.index === day.total - 1;

  return (
    <div className={`tp-poster ${scene.palette}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {/* Scenes are drawn on a 390px canvas. Centre it, so a narrower phone
          crops both edges evenly; water and full-width bands span the screen. */}
      {scene.shapes.filter(isFullWidth).map((s, i) => (
        <div key={`w${i}`} className={`s s-${s.role}`} style={{ ...shapeStyle(s), left: 0, right: 0, width: undefined }} aria-hidden="true" />
      ))}
      <div className="scene" aria-hidden="true">
        {scene.shapes.filter((s) => !isFullWidth(s)).map((s, i) => (
          <div key={i} className={`s s-${s.role}`} style={shapeStyle(s)} />
        ))}
      </div>

      <div className="tp-pager">
        <button type="button" className="tp-pager-btn" aria-label="Previous day" disabled={first} onClick={onPrev}>
          <Icon name="prev" size={20} />
        </button>
        <div className="tp-pager-mid">
          <button type="button" className="tp-pager-cap tp-jump" aria-haspopup="dialog"
                  onClick={onOpenDays}>
            Day {day.index + 1} of {day.total}<Icon name="down" size={15} />
          </button>
          {day.total <= 16 && (
            <div className="tp-dots" aria-hidden="true">
              {Array.from({ length: day.total }, (_, i) => (
                <div key={i} className={`tp-dot${i === day.index ? " today" : i < day.index ? " past" : ""}`} />
              ))}
            </div>
          )}
        </div>
        <button type="button" className="tp-pager-btn" aria-label="Next day" disabled={last} onClick={onNext}>
          <Icon name="next" size={20} />
        </button>
      </div>

      <div className="tp-words">
        <span className="tp-date">{formatLong(day.date)}</span>
        <h1 className="tp-place" style={{
          "--base": `${placeSize(day.place)}px`,
          "--len": Math.max(...day.place.split(/\s+/).map((w) => w.length)),
        } as CSSProperties}>{day.place}</h1>
        {day.via && <span className="tp-via">{day.via}</span>}
      </div>
    </div>
  );
}

/* ---------- sheet ---------- */

function DaySheet({ day, saves, onOpenStay, onAddStay, onOpenLeg, onOpenHop, onOpenSaved, onOpenTrip, onGo, immigration, cash }: {
  day: DayPlan;
  saves: SavedPlace[];
  onOpenStay: (s: Stay) => void;
  onAddStay: () => void;
  onOpenLeg: (key: string) => void;
  onOpenHop: (hopId: string) => void;
  onOpenSaved: (place: string) => void;
  onOpenTrip: () => void;
  onGo: (d: Destination) => void;
  immigration?: { line: string; onOpen: () => void };
  cash?: CashDoor;
}) {
  // Last on every day: optional, and logged as you go.
  const cashBlock = cash ? <><div className="tp-rule" aria-hidden="true" /><CashRow day={day.date} door={cash} /></> : null;

  // The last day's poster is home, and you aren't going anywhere there.
  const savedBlock = day.kind === "last" ? null
    : <SavedSection place={day.place} saves={saves} onOpen={() => onOpenSaved(day.place)} />;

  const stayBlock = day.stay
    ? <StayCard stay={day.stay} night={day.night} onEdit={() => onOpenStay(day.stay!)} onGo={onGo} />
    : day.missingStay
      ? <AddPrompt icon="bed" item="Where are you staying?" meta={`No stay added for ${day.place} yet`} onClick={onAddStay} />
      : null;

  if (day.kind === "rest") {
    const n = day.night?.n ?? 1;
    return (
      <>
        <div className="tp-calm">
          <span className="tp-well"><Icon name="rest" /></span>
          <span className="tp-lines">
            <span className="tp-item">No travel today</span>
            <span className="tp-meta">
              {day.night && day.night.of > 1 ? `Your ${ordinal(n)} night in ${day.place}.` : `A night in ${day.place}.`}
            </span>
          </span>
        </div>
        {stayBlock && <><div className="tp-rule" aria-hidden="true" />{stayBlock}</>}
        {savedBlock && <><div className="tp-rule" aria-hidden="true" />{savedBlock}</>}
        {day.tomorrow.length > 0 && (
          <>
            <div className="tp-rule" aria-hidden="true" />
            <span className="tp-label">Tomorrow · {dayName(day.tomorrow[0].travelDate)} {formatShort(day.tomorrow[0].travelDate)}</span>
            <Journey legs={day.tomorrow} onOpenLeg={onOpenLeg} onOpenHop={onOpenHop} />
          </>
        )}
        {cashBlock}
      </>
    );
  }

  const hopCount = day.legs.reduce(
    (n, l) => n + Math.max(1, l.hops.filter((h) => h.mode).length) + (gapAfter(l) ? 1 : 0), 0);

  return (
    <>
      <div className="tp-label-row">
        <span className="tp-label">Today’s journey</span>
        {hopCount > 1 && <span className="tp-count">{hopCount} legs</span>}
      </div>
      {day.legs.length > 0
        ? <Journey legs={day.legs} onOpenLeg={onOpenLeg} onOpenHop={onOpenHop} />
        : (
          <AddPrompt icon="add" item="Where do you fly home from?"
                     meta="Add where you fly from and the journey home appears here" onClick={onOpenTrip} />
        )}
      {/* The day you land: the desk you'll be standing at, one tap away. */}
      {day.index === 0 && immigration && (
        <button type="button" className="tp-stub" onClick={immigration.onOpen}>
          <span className="tp-well"><Icon name="passport" /></span>
          <span className="tp-lines">
            <span className="tp-item">At the desk</span>
            <span className="tp-meta">{immigration.line}</span>
          </span>
        </button>
      )}
      {day.kind === "travel" && stayBlock && <><div className="tp-rule" aria-hidden="true" />{stayBlock}</>}
      {savedBlock && <><div className="tp-rule" aria-hidden="true" />{savedBlock}</>}
      {cashBlock}
    </>
  );
}

/**
 * One row for the place's saved list. It shows on every day of that place —
 * the same list, seen from whichever day you're on.
 */
export function SavedSection({ place, saves, onOpen }: {
  place: string; saves: SavedPlace[]; onOpen: () => void;
}) {
  const { toGo, been } = groupSaves(saves, place);
  const total = toGo.length + been.length;
  return (
    <>
      <span className="tp-label">Saved in {place}</span>
      {total === 0 ? (
        <AddPrompt icon="add" item={`Somewhere you want to go in ${place}?`}
                   meta="Add a place and it shows on every day you’re here" onClick={onOpen} />
      ) : (
        <button type="button" className="tp-stub" onClick={onOpen}>
          <span className="tp-well"><Icon name="saved" /></span>
          <span className="tp-lines">
            <span className="tp-item">{toGoLine(toGo.length, been.length)}</span>
            <span className="tp-meta">{saveSummary(toGo.length ? toGo : been)}</span>
          </span>
        </button>
      )}
    </>
  );
}

/* ---------- transit: ticket, stub, prompt ---------- */

function Journey({ legs, onOpenLeg, onOpenHop }: {
  legs: Leg[]; onOpenLeg: (key: string) => void; onOpenHop: (hopId: string) => void;
}) {
  const items: React.ReactNode[] = [];
  for (const leg of legs) {
    const hops = leg.hops.filter((h) => h.mode);
    if (hops.length === 0) {
      items.push(
        <AddPrompt key={leg.key} icon="add" item={`${leg.fromPlace} → ${leg.toPlace}`}
                   meta={`How are you getting to ${leg.toPlace}?`} onClick={() => onOpenLeg(leg.key)} />
      );
      continue;
    }
    const shaped = { ...leg, hops };
    hops.forEach((h, i) => {
      const ends = hopEnds(shaped, i);
      items.push(hasDetails(h)
        ? <Ticket key={h.id} hop={h} from={ends.from} to={ends.to} onClick={() => onOpenHop(h.id)} />
        : <TransitStub key={h.id} hop={h} from={ends.from} to={ends.to} onClick={() => onOpenHop(h.id)} />);
    });
    const gap = gapAfter(leg);
    if (gap) {
      const how = hops[hops.length - 1].mode === "Flight" ? "Your flight lands" : "You arrive";
      items.push(
        <AddPrompt key={`${leg.key}-gap`} icon="add" item={`${gap} → ${leg.toPlace}`}
                   meta={`${how} in ${gap}. How are you getting to ${leg.toPlace}?`}
                   onClick={() => onOpenLeg(leg.key)} />
      );
    }
  }
  return (
    <div className="tp-journey">
      {items.map((it, i) => (
        <div key={i}>
          {i > 0 && <div className="tp-link" aria-hidden="true"><i /></div>}
          {it}
        </div>
      ))}
    </div>
  );
}

function route(from?: string, to?: string): string {
  if (from && to) return `${from} → ${to}`;
  if (to) return `to ${to}`;
  if (from) return `from ${from}`;
  return "";
}

export function Ticket({ hop, from, to, onClick }: {
  hop: Hop; from?: string; to?: string; onClick: () => void;
}) {
  const mode = hop.mode!;
  const number = [hop.carrier, hop.reference].filter(Boolean).join(" ");
  const hasEnds = from || to;
  const refLabel = HOP_LABELS[mode].bookingRef;
  return (
    // One hit area under the whole card: a button can't hold another, and the
    // reference needs a copy button of its own.
    <div className="tp-ticket tap">
      <button type="button" className="tp-ticket-hit" onClick={onClick}
              aria-label={[mode, number, route(from, to)].filter(Boolean).join(", ")} />
      <div className="tp-ticket-top">
        <div className="tp-ticket-head">
          <span className="tp-ticket-mode"><span className="tp-well"><Icon name={MODE_ICON[mode]} /></span>{mode}</span>
          {number && <span className="tp-ticket-no">{number}</span>}
        </div>
        {hasEnds && stackEnds(from, to) && (
          <Stops from={from} to={to} depart={hop.departTime} arrive={hop.arriveTime} />
        )}
        {hasEnds && !stackEnds(from, to) && (
          <div className="tp-ends">
            <span className="tp-end">
              <span className="tp-endpoint">{from ?? "—"}</span>
              {hop.departTime && <span className="tp-meta">{hop.departTime}</span>}
            </span>
            <span className="tp-dash" aria-hidden="true" />
            <span className="tp-end to">
              <span className="tp-endpoint">{to ?? "—"}</span>
              {hop.arriveTime && <span className="tp-meta">{hop.arriveTime}</span>}
            </span>
          </div>
        )}
        {hop.notes && <span className="tp-meta">{hop.notes}</span>}
      </div>
      {hop.bookingRef && (
        <>
          <div className="tp-perf" aria-hidden="true" />
          <div className="tp-ticket-foot">
            <span>{refLabel}</span>
            <div className="tp-ref">
              <b>{hop.bookingRef}</b>
              <CopyIcon value={hop.bookingRef} what={refLabel} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Departure above arrival, each with its time on the right. Never overlaps. */
export function Stops({ from, to, depart, arrive, fromMeta, toMeta }: {
  from?: string; to?: string; depart?: string; arrive?: string; fromMeta?: string; toMeta?: string;
}) {
  const stop = (name: string | undefined, meta: string | undefined, time: string | undefined) => (
    <div className="tp-stop">
      <span className="tp-lines">
        <span className="tp-endpoint">{name ?? "—"}</span>
        {meta && <span className="tp-meta">{meta}</span>}
      </span>
      {time && <span className="tp-time">{time}</span>}
    </div>
  );
  return (
    <div className="tp-stops">
      {stop(from, fromMeta, depart)}
      <div className="tp-stop-link" aria-hidden="true" />
      {stop(to, toMeta, arrive)}
    </div>
  );
}

function TransitStub({ hop, from, to, onClick }: {
  hop: Hop; from?: string; to?: string; onClick: () => void;
}) {
  return (
    <button type="button" className="tp-stub" onClick={onClick}>
      <span className="tp-well"><Icon name={MODE_ICON[hop.mode!]} /></span>
      <span className="tp-lines">
        <span className="tp-item">{hop.mode}</span>
        {route(from, to) && <span className="tp-meta">{route(from, to)}</span>}
      </span>
      <span className="tp-chip">On the day</span>
    </button>
  );
}

function AddPrompt({ icon, item, meta, onClick }: {
  icon: "add" | "bed"; item: string; meta: string; onClick: () => void;
}) {
  return (
    <button type="button" className="tp-prompt" onClick={onClick}>
      <span className="tp-well"><Icon name={icon} /></span>
      <span className="tp-lines"><span className="tp-item">{item}</span><span className="tp-meta">{meta}</span></span>
    </button>
  );
}

/* ---------- stay ---------- */

function StayCard({ stay, night, onEdit, onGo }: {
  stay: Stay; night?: { n: number; of: number }; onEdit: () => void;
  onGo: (d: Destination) => void;
}) {
  const hasHotel = Boolean(stay.hotelName || stay.hotelPlaceId || (stay.lat != null && stay.lng != null));
  if (!hasHotel) {
    return <AddPrompt icon="bed" item="Where are you staying?" meta={`No hotel added for ${stay.placeName} yet`} onClick={onEdit} />;
  }
  const nights = night && night.of > 1
    ? night.n === 1 ? `${night.of} nights` : `night ${night.n} of ${night.of}`
    : "1 night";
  const target = { ...stay, hotelName: stay.hotelName || stay.placeName };
  const wa = stay.phone ? whatsappUrl(stay.phone) : undefined;
  const actionCount = 1 + (stay.phone ? 1 : 0) + (wa ? 1 : 0);

  return (
    <div className="tp-stay">
      <div className="tp-stay-head">
        <div className="tp-lines">
          <span className="tp-stay-name">{stay.hotelName || stay.placeName}</span>
          {stay.addressLatin && <span className="tp-addr">{stay.addressLatin}</span>}
        </div>
        <span className="tp-chip brand">{nights}</span>
      </div>

      {/* Map is the one primary action: directions are a tap away on the Maps
          place page. A bare directions link hung on Android instead of routing. */}
      <div className={`tp-actions${actionCount === 1 ? " one" : actionCount === 2 ? " two" : ""}`}>
        <button type="button" className="tp-act primary"
                onClick={() => onGo({ name: target.hotelName, lat: stay.lat, lng: stay.lng,
                                      placeId: stay.hotelPlaceId, address: stay.addressLatin })}>
          <Icon name="map" size={17} />Map
        </button>
        {stay.phone && <a className="tp-act" href={telUrl(stay.phone)}><Icon name="call" size={17} />Call</a>}
        {wa && (
          <a className="tp-act" href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp">
            <Icon name="whatsapp" size={17} />WA
          </a>
        )}
      </div>

      {stay.notes && (
        <div className="tp-note">
          <Icon name="note" size={20} />
          <div className="tp-lines">
            <span className="tp-note-by">Your notes</span>
            <span className="tp-note-text">{stay.notes}</span>
          </div>
        </div>
      )}

      {stay.confirmationCode && (
        <div className="tp-fact"><span>Booking</span><b>{stay.confirmationCode}</b></div>
      )}

      <button type="button" className="linkish" onClick={onEdit}>Edit stay</button>
    </div>
  );
}
