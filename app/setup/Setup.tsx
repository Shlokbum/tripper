"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dayLabel, dayName, formatRange, formatShort, nightsIn } from "@/lib/dates";
import {
  chainIssues, deriveLegs, ensureDeparture, legSummary, nextArrival,
  sortStays, type Leg, type LegFills,
} from "@/lib/chain";
import { getStore, newId, type TripState } from "@/lib/store";
import { useSession } from "@/lib/auth";
import SignIn from "@/components/SignIn";
import SetPassword from "@/components/SetPassword";
import Now from "@/components/Now";
import Tickets from "@/components/Tickets";
import { localToday } from "@/lib/now";
import { buildDays, openingIndex } from "@/lib/days";
import { mapsUrl } from "@/lib/maps";
import { fillFromPlace, isUnlinked, needsDetails } from "@/lib/enrich";
import { HOP_LABELS, SUGGESTED_PLACES, TRANSIT_MODES, type Hop, type PlaceResult, type Stay, type TransitMode, type Trip } from "@/lib/types";

type View = "loading" | "welcome" | "basics" | "now" | "chain" | "tickets" | "stay" | "leg" | "done";
type Tab = "now" | "trip" | "tickets";

interface Draft {
  placeName: string;
  query: string;
  arriveDate: string;
  departDate: string;
  hotelName: string;
  hotelPlaceId?: string;
  lat?: number;
  lng?: number;
  addressLatin?: string;
  addressLocal?: string;
  confirmationCode: string;
  phone: string;
  notes: string;
  /** Coordinates of the destination, used to bias hotel search. */
  placeLat?: number;
  placeLng?: number;
}

const emptyDraft = (arrive: string): Draft => ({
  placeName: "", query: "", arriveDate: arrive, departDate: "",
  hotelName: "", confirmationCode: "", phone: "", notes: "",
});

export default function Setup() {
  const [view, setView] = useState<View>("loading");
  const [trip, setTrip] = useState<Trip | null>(null);
  const [stays, setStays] = useState<Stay[]>([]);
  const [legFills, setLegFills] = useState<LegFills>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeLeg, setActiveLeg] = useState<string | null>(null);
  /** Where a stay or leg form returns to: the tab it was opened from. */
  const [back, setBack] = useState<View>("chain");
  /** The day Now is showing. Null until the trip loads, then it opens on today. */
  const [dayIdx, setDayIdx] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");

  const store = useMemo(() => getStore(), []);
  const hydrated = useRef(false);
  const session = useSession();
  const canLoad = session.status === "signed-in" || session.status === "no-auth-needed";

  useEffect(() => {
    if (!canLoad) return;
    let alive = true;
    store.load().then((s: TripState) => {
      if (!alive) return;
      setTrip(s.trip);
      setStays(s.stays);
      setLegFills(s.legFills);
      hydrated.current = true;
      // Always open on Now, never where you left off: what is useful depends on
      // the moment, not on what you were last doing.
      setView(s.trip ? "now" : "welcome");

      // Stays linked to a Google listing but missing its phone, address or
      // location — saved before phones existed, or when a fetch failed — get
      // the gaps filled. Only empty fields; the save effect persists them.
      for (const stay of s.stays.filter(needsDetails)) {
        fetch("/api/places/details", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ placeId: stay.hotelPlaceId, localLanguage: "th" }),
        })
          .then((r) => r.json())
          .then((data: { place?: PlaceResult }) => {
            const place = data.place;
            if (!alive || !place) return;
            setStays((prev) => {
              let changed = false;
              const next = prev.map((x) => {
                if (x.id !== stay.id || x.hotelPlaceId !== place.placeId) return x;
                const filled = fillFromPlace(x, place);
                if (filled !== x) changed = true;
                return filled;
              });
              return changed ? next : prev;
            });
          })
          .catch(() => { /* offline or no key: try again next time the app opens */ });
      }
    });
    return () => { alive = false; };
  }, [store, canLoad]);

  // Persist on every change once the initial load has settled.
  //
  // A silent save failure on a trip app is the worst kind: you find out at a
  // pier. So the outcome is always shown, and an error stays on screen.
  useEffect(() => {
    if (!hydrated.current) return;
    let alive = true;
    setSaveState("saving");
    store.save({ trip, stays, legFills })
      .then(() => { if (alive) { setSaveState("saved"); setSaveError(""); } })
      .catch((e: unknown) => {
        if (!alive) return;
        setSaveState("error");
        setSaveError(e instanceof Error ? e.message : "Could not save");
      });
    return () => { alive = false; };
  }, [trip, stays, legFills, store]);

  // A new screen starts at its top, not wherever the last one was scrolled to.
  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  const sorted = useMemo(() => sortStays(stays), [stays]);
  const issues = useMemo(() => chainIssues(trip, stays), [trip, stays]);
  const legs = useMemo(() => deriveLegs(stays, legFills, trip?.originCity), [stays, legFills, trip?.originCity]);
  const days = useMemo(() => buildDays(trip, stays, legFills), [trip, stays, legFills]);
  const today = localToday(trip?.timezone ?? "Asia/Bangkok");

  /* ---------- the back gesture ----------
   *
   * The app is one page, so Android's back gesture had no history to go back
   * through and closed the app. Each screen you open now leaves a history
   * entry: back closes a form and returns to where it was opened, back from
   * Trip or Tickets goes to Now, and back from Now leaves the app. Paging
   * between days deliberately adds nothing, or leaving would take ten swipes.
   *
   * A form's own buttons go through history too (leaveSub), so the history
   * stack and the screen never disagree.
   */
  const inSub = useRef(false);        // a form or sub-screen has a history entry
  const onTabEntry = useRef(false);   // Trip or Tickets has a history entry
  const pending = useRef<(() => void) | null>(null);
  const onBackGesture = useRef<() => void>(() => {});

  // What a back swipe does on each sub-screen. Rebuilt every render so it sees
  // the current draft. A stay that would save does: a swipe shouldn't lose it.
  onBackGesture.current = () => {
    if (view === "stay") {
      const ok = draft && draft.placeName && draft.arriveDate && draft.departDate > draft.arriveDate;
      if (ok) commitStay();
      else { setDraft(null); setEditingId(null); setView(back); }
    } else if (view === "leg") {
      setActiveLeg(null); setView(back);
    } else {
      setView("chain");
    }
  };

  useEffect(() => {
    // Don't touch the entry we started on. This effect runs before Next.js
    // patches the history API, and overwriting that entry's state strips
    // Next's own data from it — then going back to it reloads the page.
    const onPop = () => {
      if (inSub.current) {
        inSub.current = false;
        const action = pending.current ?? onBackGesture.current;
        pending.current = null;
        action();
        return;
      }
      if (onTabEntry.current) {
        onTabEntry.current = false;
        setView("now");
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /** Open a form or sub-screen, leaving a history entry for back to close. */
  const enterSub = useCallback((v: View) => {
    if (!inSub.current) {
      window.history.pushState({ tripper: "sub" }, "");
      inSub.current = true;
    }
    setView(v);
  }, []);

  /** Close the open form with its own button: pop its entry, then act. */
  const leaveSub = useCallback((action: () => void) => {
    if (inSub.current) {
      pending.current = action;
      window.history.back();
    } else {
      action();
    }
  }, []);

  const onTab = useCallback((t: Tab) => {
    if (t === "now") {
      if (onTabEntry.current) window.history.back(); // popstate lands on Now
      else setView("now");
      return;
    }
    if (!onTabEntry.current) {
      window.history.pushState({ tripper: "tab" }, "");
      onTabEntry.current = true;
    }
    setView(t === "trip" ? "chain" : "tickets");
  }, []);

  const openAddStay = useCallback((from: View = "chain", arrive?: string) => {
    setEditingId(null);
    setDraft(emptyDraft(arrive ?? nextArrival(trip, stays)));
    setBack(from);
    enterSub("stay");
  }, [trip, stays, enterSub]);

  const openLeg = useCallback((key: string, from: View) => {
    setActiveLeg(key); setBack(from); enterSub("leg");
  }, [enterSub]);

  const openEditStay = useCallback((s: Stay, from: View = "chain") => {
    setEditingId(s.id);
    setBack(from);
    setDraft({
      placeName: s.placeName, query: s.placeName,
      arriveDate: s.arriveDate, departDate: s.departDate,
      hotelName: s.hotelName ?? "", hotelPlaceId: s.hotelPlaceId,
      lat: s.lat, lng: s.lng, addressLatin: s.addressLatin, addressLocal: s.addressLocal,
      confirmationCode: s.confirmationCode ?? "",
      phone: s.phone ?? "",
      notes: s.notes ?? "",
    });
    enterSub("stay");
  }, [enterSub]);

  const commitStay = useCallback(() => {
    if (!draft || !draft.placeName || !draft.arriveDate || draft.departDate <= draft.arriveDate) return;
    const rec: Stay = {
      id: editingId ?? newId(),
      kind: "stay",
      placeName: draft.placeName,
      arriveDate: draft.arriveDate,
      departDate: draft.departDate,
      hotelName: draft.hotelName || undefined,
      hotelPlaceId: draft.hotelPlaceId,
      lat: draft.lat, lng: draft.lng,
      addressLatin: draft.addressLatin, addressLocal: draft.addressLocal,
      confirmationCode: draft.confirmationCode || undefined,
      phone: draft.phone || undefined,
      notes: draft.notes || undefined,
    };
    setStays((prev) => (editingId ? prev.map((s) => (s.id === editingId ? rec : s)) : [...prev, rec]));
    setDraft(null); setEditingId(null); setView(back);
  }, [draft, editingId, back]);

  const deleteStay = useCallback(() => {
    if (!editingId) return;
    setStays((prev) => prev.filter((s) => s.id !== editingId));
    setDraft(null); setEditingId(null); setView(back);
  }, [editingId, back]);


  if (session.status === "loading") {
    return <Shell step="">{<div className="pane"><p className="hint">Loading…</p></div>}</Shell>;
  }

  if (session.status === "signed-out") return <SignIn />;

  if (view === "loading") {
    return <Shell step="">{<div className="pane"><p className="hint">Loading…</p></div>}</Shell>;
  }

  if (view === "welcome") {
    return (
      <Shell step="START">
        <div className="pane">
          <h1 className="ask">Set up your trip</h1>
          <p className="hint">Two steps. About three minutes.</p>
          {store.backend === "local" && (
            <p className="notice">
              Running on this device only — no database is connected yet, so your trip
              lives in this browser. Add the Supabase keys and it syncs everywhere.
            </p>
          )}
          <div className="btnrow stack">
            <button className="fill" onClick={() => setView("basics")}>Start</button>
          </div>
        </div>
      </Shell>
    );
  }

  if (view === "now") {
    const inTrip = days.length > 0 && today >= days[0].date && today <= days[days.length - 1].date;
    const todayIndex = inTrip ? openingIndex(days, today) : null;
    const index = Math.min(dayIdx ?? openingIndex(days, today), Math.max(0, days.length - 1));
    return (
      <Shell step="NOW" bare save={{ state: saveState, error: saveError }} tab="now" onTab={onTab}>
        <Now
          days={days} index={index} todayIndex={todayIndex} today={today}
          onIndex={setDayIdx}
          onOpenStay={(s) => openEditStay(s, "now")}
          onAddStay={() => openAddStay("now", days[index]?.date)}
          onOpenLeg={(key) => openLeg(key, "now")}
          onOpenTrip={() => onTab("trip")}
        />
      </Shell>
    );
  }

  if (view === "tickets") {
    return (
      <Shell step="TICKETS" save={{ state: saveState, error: saveError }} tab="tickets" onTab={onTab}>
        <Tickets legs={legs} onOpenLeg={(key) => openLeg(key, "tickets")} />
      </Shell>
    );
  }

  if (view === "basics") {
    return (
      <Basics
        trip={trip} editing={Boolean(trip)}
        onBack={() => (trip ? leaveSub(() => setView("chain")) : setView("welcome"))}
        onSave={(next) => {
          if (trip) leaveSub(() => { setTrip(next); setView("chain"); });
          else { setTrip(next); onTab("trip"); } // first run: Trip, with back leading to Now
        }}
      />
    );
  }

  if (view === "stay" && draft) {
    return (
      <StayForm
        draft={draft} setDraft={setDraft} editing={Boolean(editingId)}
        onCancel={() => leaveSub(() => { setDraft(null); setEditingId(null); setView(back); })}
        onDelete={() => leaveSub(deleteStay)} onSave={() => leaveSub(commitStay)}
      />
    );
  }

  if (view === "leg" && activeLeg) {
    const leg = legs.find((l) => l.key === activeLeg);
    if (leg) {
      return (
        <LegForm
          leg={leg}
          onChange={(hops) => setLegFills((p) => ({ ...p, [activeLeg]: hops }))}
          onDone={() => leaveSub(() => { setActiveLeg(null); setView(back); })}
        />
      );
    }
  }

  if (view === "done") {
    return (
      <Shell step="READY" save={{ state: saveState, error: saveError }}>
        <div className="pane">
          <h1 className="ask">{trip?.name || "Your trip"} is ready</h1>
          <p className="hint">
            {sorted.length} {sorted.length === 1 ? "stay" : "stays"} · {legs.length}{" "}
            {legs.length === 1 ? "leg" : "legs"} · {sorted.reduce((n, s) => n + nightsIn(s.arriveDate, s.departDate), 0)} nights
          </p>
          <div className="flags">
            <span className="flag ok">Saved</span>
          </div>
          <div className="btnrow stack">
            <button className="fill" onClick={() => leaveSub(() => { setDayIdx(null); onTab("now"); })}>See today</button>
            <button className="ghost" onClick={() => leaveSub(() => setView("chain"))}>Back to my trip</button>
          </div>
        </div>
      </Shell>
    );
  }

  // chain — the hub
  return (
    <Shell step="TRIP" save={{ state: saveState, error: saveError }} tab="trip" onTab={onTab}>
      <div className="pane">
        <button className="title-edit" onClick={() => enterSub("basics")}>
          <h1 className="ask">{trip?.name || "Your trip"}</h1>
          <span className="title-sub">
            {trip?.originCity ? `from ${trip.originCity}` : "add where you fly from"}
            {" · edit"}
          </span>
        </button>
        {session.status === "signed-in" && <SetPassword />}

        {sorted.length === 0 ? (
          <p className="hint">Add where you sleep, first night to last.</p>
        ) : (
          <div className="flags">
            {issues.length > 0
              ? issues.slice(0, 3).map((i, n) => (
                  // Missing is not wrong: only overlapping dates are a real conflict.
                  <span key={n} className={i.kind === "overlap" || i.kind === "past-end" ? "flag warn" : "flag"}>{i.message}</span>
                ))
              : <span className="flag ok">Every night placed</span>}
          </div>
        )}

        <Chain
          legs={legs} stays={sorted}
          onStay={(st) => openEditStay(st, "chain")}
          onLeg={(key) => openLeg(key, "chain")}
        />

        <div className="btnrow stack">
          <button className="fill" onClick={() => openAddStay("chain")}>Add a stay</button>
          <button className="ghost" disabled={sorted.length === 0} onClick={() => enterSub("done")}>Done</button>
        </div>
      </div>
    </Shell>
  );
}

/* ---------- shell ---------- */

function Shell({ step, save, tab, onTab, bare, children }: {
  step: string;
  save?: { state: "idle" | "saving" | "saved" | "error"; error: string };
  tab?: Tab;
  onTab?: (t: Tab) => void;
  /** No top bar: the Now poster runs to the top edge. A failed save still shows. */
  bare?: boolean;
  children: React.ReactNode;
}) {
  const [backend, setBackend] = useState<"supabase" | "local">("local");
  useEffect(() => { setBackend(getStore().backend); }, []);

  const failed = save?.state === "error";
  const label = failed
    ? "Not saved"
    : save?.state === "saving" ? "Saving…"
    : backend === "local" ? "On this device" : "Synced";

  return (
    <main className="shell">
      {!bare && (
        <div className="topbar">
          <span className="brandmark">Tripper</span>
          <span className={failed ? "badge failed" : backend === "local" ? "badge local" : "badge"}>
            {label}
          </span>
        </div>
      )}
      {failed && (
        <div className="savefail" role="alert">
          Your last change wasn&rsquo;t saved — {save?.error}. Check your connection; it retries
          on the next edit.
        </div>
      )}
      {children}
      {tab && onTab && (
        <nav className="tp-tabs" aria-label="Sections">
          <button type="button" className="tp-tab" aria-current={tab === "now" ? "page" : undefined} onClick={() => onTab("now")}>Now</button>
          <button type="button" className="tp-tab" aria-current={tab === "trip" ? "page" : undefined} onClick={() => onTab("trip")}>Trip</button>
          <button type="button" className="tp-tab" aria-current={tab === "tickets" ? "page" : undefined} onClick={() => onTab("tickets")}>Tickets</button>
        </nav>
      )}
    </main>
  );
}

/* ---------- step 1 ---------- */

function Basics({ trip, editing, onBack, onSave }: {
  trip: Trip | null; editing?: boolean; onBack: () => void; onSave: (t: Trip) => void;
}) {
  const [name, setName] = useState(trip?.name ?? "");
  const [origin, setOrigin] = useState(trip?.originCity ?? "");
  const [start, setStart] = useState(trip?.startDate ?? "");
  const [end, setEnd] = useState(trip?.endDate ?? "");

  const valid = name.trim() && start && end && end > start;

  return (
    <Shell step="1 / 2">
      <div className="pane">
        {!editing && <div className="steps"><i className="on" /><i /></div>}
        <h1 className="ask">{editing ? "Trip details" : "Where and when?"}</h1>

        <div className="fld">
          <label className="fl" htmlFor="tname">Trip name</label>
          <input id="tname" type="text" value={name} placeholder="Thailand"
                 onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="fld">
          <label className="fl" htmlFor="torigin">Flying from</label>
          <input id="torigin" type="text" value={origin} placeholder="Bangalore"
                 onChange={(e) => setOrigin(e.target.value)} />
        </div>

        <div className="two">
          <div className="fld">
            <label className="fl" htmlFor="tstart">Arrive</label>
            <input id="tstart" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="fld">
            <label className="fl" htmlFor="tend">Leave</label>
            <input id="tend" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>

        {start && end && end <= start && <span className="flag warn">Return date must be after arrival</span>}

        <div className="btnrow">
          <button className="ghost" onClick={onBack}>{editing ? "Cancel" : "Back"}</button>
          <button className="fill" disabled={!valid} onClick={() => onSave({
            id: trip?.id ?? newId(),
            name: name.trim(), countryCode: "TH",
            startDate: start, endDate: end, timezone: "Asia/Bangkok",
            originCity: origin.trim() || undefined,
          })}>{editing ? "Save" : "Continue"}</button>
        </div>
      </div>
    </Shell>
  );
}

/* ---------- the chain ---------- */

function Chain({ legs, stays, onStay, onLeg }: {
  legs: Leg[]; stays: Stay[];
  onStay: (s: Stay) => void; onLeg: (key: string) => void;
}) {
  if (stays.length === 0) {
    return <div className="empty">Nothing yet.<br />Add your first night.</div>;
  }

  const legBefore = (s: Stay) => legs.find((l) => l.key === `origin>${s.id}`);
  const legAfter = (s: Stay, next?: Stay) =>
    legs.find((l) => l.key === (next ? `${s.id}>${next.id}` : `${s.id}>origin`));

  const legNode = (leg: Leg) => (
    <div className={`node gap${leg.hops.some((h) => h.mode) ? " set" : ""}`} key={leg.key}>
      <span className="dt">
        <b>{dayName(leg.travelDate)}</b>
        {formatShort(leg.travelDate)}
      </span>
      <button className="bd" onClick={() => onLeg(leg.key)}>
        <span className="nm">{leg.fromPlace} → {leg.toPlace}</span>
        <span className="sub">{legSummary(leg)}</span>
      </button>
    </div>
  );

  return (
    <div className="chain">
      {stays.map((s, i) => {
        const next = stays[i + 1];
        const before = i === 0 ? legBefore(s) : undefined;
        const after = legAfter(s, next);
        const nights = nightsIn(s.arriveDate, s.departDate);
        return (
          <div key={s.id}>
            {before && legNode(before)}
            <div className="node">
              <span className="dt">
                <b>{dayLabel(s.arriveDate, s.departDate)}</b>
                {formatRange(s.arriveDate, s.departDate)}
              </span>
              <button className="bd" onClick={() => onStay(s)}>
                <span className="nm">{s.placeName}</span>
                <span className="sub">
                  {s.hotelName ? `${s.hotelName} · ` : ""}{nights} {nights === 1 ? "night" : "nights"}
                  {s.confirmationCode ? ` · ${s.confirmationCode}` : ""}
                </span>
                {s.notes && <span className="note-mark">✎ note</span>}
              </button>
            </div>
            {after && legNode(after)}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- add / edit a stay ---------- */

function StayForm({ draft, setDraft, editing, onCancel, onDelete, onSave }: {
  draft: Draft; setDraft: (d: Draft | ((p: Draft | null) => Draft | null)) => void;
  editing: boolean; onCancel: () => void; onDelete: () => void; onSave: () => void;
}) {
  const update = (patch: Partial<Draft>) =>
    setDraft((p) => (p ? { ...p, ...patch } : p));

  const placeHits = draft.query && draft.query !== draft.placeName
    ? SUGGESTED_PLACES.filter((p) => p.name.toLowerCase().includes(draft.query.toLowerCase())).slice(0, 5)
    : [];

  const pickPlace = (name: string) => {
    const known = SUGGESTED_PLACES.find((p) => p.name === name);
    update({
      placeName: name, query: name,
      departDate: ensureDeparture(draft.arriveDate, draft.departDate),
      placeLat: known?.lat, placeLng: known?.lng,
    });
  };

  const setArrive = (value: string) =>
    update({ arriveDate: value, departDate: ensureDeparture(value, draft.departDate) });

  const canSave = Boolean(draft.placeName && draft.arriveDate && draft.departDate > draft.arriveDate);

  return (
    <Shell step="STAY">
      <div className="pane">
        <h1 className="ask">{editing ? "Edit stay" : "Add a stay"}</h1>

        <div className="fld">
          <label className="fl" htmlFor="q">Where</label>
          <input id="q" type="text" autoComplete="off" placeholder="Town or island"
                 value={draft.query}
                 onChange={(e) => update({ query: e.target.value, placeName: e.target.value === draft.placeName ? draft.placeName : "" })} />
        </div>

        {placeHits.length > 0 && (
          <div className="sugg">
            {placeHits.map((p) => (
              <button key={p.name} onClick={() => pickPlace(p.name)}>
                {p.name}<span className="sub">{p.region}</span>
              </button>
            ))}
          </div>
        )}

        {!draft.placeName && draft.query.trim().length > 1 && (
          <button className="ghost" onClick={() => pickPlace(draft.query.trim())}>
            Use &ldquo;{draft.query.trim()}&rdquo;
          </button>
        )}

        {draft.placeName && (
          <>
            <div className="two">
              <div className="fld">
                <label className="fl" htmlFor="df">Arrive</label>
                <input id="df" type="date" value={draft.arriveDate} onChange={(e) => setArrive(e.target.value)} />
              </div>
              <div className="fld">
                <label className="fl" htmlFor="dt">Leave</label>
                <input id="dt" type="date" value={draft.departDate} min={draft.arriveDate}
                       onChange={(e) => update({ departDate: e.target.value })} />
              </div>
            </div>

            <HotelField draft={draft} update={update} />

            <div className="fld">
              <label className="fl" htmlFor="cc">Confirmation</label>
              <input id="cc" type="text" value={draft.confirmationCode} placeholder="you can add this later"
                     onChange={(e) => update({ confirmationCode: e.target.value })} />
            </div>

            <div className="fld">
              <label className="fl" htmlFor="ph">Phone</label>
              <input id="ph" type="tel" inputMode="tel" value={draft.phone}
                     placeholder="filled from Maps, or add the host's number"
                     onChange={(e) => update({ phone: e.target.value })} />
              {draft.phone && (
                <a className="maplink" href={`tel:${draft.phone.replace(/[^+\d]/g, "")}`}>
                  Call {draft.phone} →
                </a>
              )}
            </div>

            <div className="fld">
              <label className="fl" htmlFor="nt">Notes</label>
              <textarea id="nt" rows={3} value={draft.notes}
                        placeholder="How to actually get there, door codes, what the host said…"
                        onChange={(e) => update({ notes: e.target.value })} />
            </div>
          </>
        )}

        <div className="btnrow">
          {editing
            ? <button className="ghost" onClick={onDelete}>Delete</button>
            : <button className="ghost" onClick={onCancel}>Cancel</button>}
          <button className="fill" disabled={!canSave} onClick={onSave}>{editing ? "Save" : "Add"}</button>
        </div>
      </div>
    </Shell>
  );
}

/* ---------- hotel, via Places when a key is configured ---------- */

interface Suggestion { placeId: string; name: string; secondary: string }

function HotelField({ draft, update }: { draft: Draft; update: (p: Partial<Draft>) => void }) {
  const [query, setQuery] = useState(draft.hotelName);
  const [hits, setHits] = useState<Suggestion[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  // A stay that opens with a hand-typed hotel says so, until you search again.
  const [unlinkedNote, setUnlinkedNote] = useState(() => isUnlinked(draft));
  const session = useRef<string>(newId());

  useEffect(() => { setQuery(draft.hotelName); }, [draft.hotelName]);

  // Debounced — one request per pause in typing, not per keystroke.
  //
  // The "already chosen" signal is hotelPlaceId, not a name comparison: typing
  // updates the draft name on every keystroke, so comparing query to it is
  // always true and the search never fires.
  useEffect(() => {
    if (draft.hotelPlaceId) { setHits([]); return; }
    if (!query || query.trim().length < 3) { setHits([]); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/places/autocomplete", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query, bias: draft.placeName,
            biasLat: draft.placeLat, biasLng: draft.placeLng,
            sessionToken: session.current,
          }),
        });
        const data = await res.json();
        setConfigured(data.configured);
        setHits(data.suggestions ?? []);
      } catch { setHits([]); }
    }, 350);
    return () => clearTimeout(t);
  }, [query, draft.hotelPlaceId, draft.placeName, draft.placeLat, draft.placeLng]);

  const choose = async (s: Suggestion) => {
    setBusy(true); setHits([]);
    update({ hotelName: s.name, hotelPlaceId: s.placeId });
    try {
      const res = await fetch("/api/places/details", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: s.placeId, localLanguage: "th" }),
      });
      const data = await res.json();
      const p: PlaceResult | undefined = data.place;
      // Only fill an empty phone field — never overwrite a host's number the
      // user typed in with the one on the public listing.
      if (p) update({
        hotelName: p.name || s.name, hotelPlaceId: p.placeId,
        addressLatin: p.addressLatin, addressLocal: p.addressLocal,
        lat: p.lat, lng: p.lng,
        ...(p.phone && !draft.phone ? { phone: p.phone } : {}),
      });
    } catch { /* keep the name; the address can be added later */ }
    session.current = newId();
    setBusy(false);
  };

  return (
    <div className="fld">
      <label className="fl" htmlFor="hh">Hotel</label>
      <input id="hh" type="text" autoComplete="off" value={query}
             placeholder={configured === false ? "you can add this later" : "search for your hotel"}
             onChange={(e) => {
               setUnlinkedNote(false);
               setQuery(e.target.value);
               update({ hotelName: e.target.value, hotelPlaceId: undefined, addressLatin: undefined, addressLocal: undefined, lat: undefined, lng: undefined });
             }} />

      {busy && <p className="hint" style={{ marginTop: 6 }}>Looking up the address…</p>}

      {unlinkedNote && configured !== false && (
        <p className="hint" style={{ marginTop: 6 }}>
          Not linked to Google Maps, so there&rsquo;s no address or phone to fill in. Search
          again and pick your hotel from the list.
        </p>
      )}

      {hits.length > 0 && (
        <div className="sugg" style={{ marginTop: 8 }}>
          {hits.map((s) => (
            <button key={s.placeId} onClick={() => choose(s)}>
              {s.name}<span className="sub">{s.secondary}</span>
            </button>
          ))}
        </div>
      )}

      {draft.addressLatin && (
        <div className="found" style={{ marginTop: 8 }}>
          <span className="k">Address</span>
          <span className="v">{draft.addressLatin}</span>
          <a className="maplink" target="_blank" rel="noreferrer" href={mapsUrl(draft)}>Open in Maps →</a>
        </div>
      )}

      {configured === false && query.trim().length > 2 && (
        <p className="hint" style={{ marginTop: 6 }}>
          Hotel search is off until a Places key is set. The name is saved either way.
        </p>
      )}
    </div>
  );
}

/* ---------- transport for one leg ---------- */

function newHop(): Hop {
  return { id: newId(), isBooked: false };
}

function LegForm({ leg, onChange, onDone }: {
  leg: Leg;
  onChange: (hops: Hop[]) => void;
  onDone: () => void;
}) {
  const hops = leg.hops.length ? leg.hops : [newHop()];

  const patch = (id: string, p: Partial<Hop>) =>
    onChange(hops.map((h) => (h.id === id ? { ...h, ...p } : h)));

  return (
    <Shell step="TRANSPORT">
      <div className="pane">
        <h1 className="ask">{leg.fromPlace} → {leg.toPlace}</h1>
        <p className="hint">
          Add a leg for each part of the journey — a ferry then a taxi is two legs.
        </p>

        {hops.map((hop, i) => (
          <div className="hop" key={hop.id}>
            <div className="hop-head">
              <span className="hop-n">Leg {i + 1}</span>
              {hops.length > 1 && (
                <button className="hop-x" aria-label={`Remove leg ${i + 1}`}
                        onClick={() => onChange(hops.filter((h) => h.id !== hop.id))}>×</button>
              )}
            </div>

            <div className="modes">
              {TRANSIT_MODES.map((m) => (
                <button key={m} className={hop.mode === m ? "on" : ""}
                        onClick={() => patch(hop.id, { mode: m })}>{m}</button>
              ))}
            </div>

            {hop.mode && (
              <>
                <div className="two">
                  <div className="fld">
                    <label className="fl" htmlFor={`car-${hop.id}`}>{HOP_LABELS[hop.mode].carrier}</label>
                    <input id={`car-${hop.id}`} type="text" value={hop.carrier ?? ""}
                           onChange={(e) => patch(hop.id, { carrier: e.target.value })} />
                  </div>
                  <div className="fld">
                    <label className="fl" htmlFor={`ref-${hop.id}`}>{HOP_LABELS[hop.mode].reference}</label>
                    <input id={`ref-${hop.id}`} type="text" value={hop.reference ?? ""}
                           onChange={(e) => patch(hop.id, { reference: e.target.value })} />
                  </div>
                </div>

                <div className="fld">
                  <label className="fl" htmlFor={`bk-${hop.id}`}>{HOP_LABELS[hop.mode].bookingRef}</label>
                  <input id={`bk-${hop.id}`} type="text" value={hop.bookingRef ?? ""}
                         autoCapitalize="characters" spellCheck={false}
                         onChange={(e) => patch(hop.id, { bookingRef: e.target.value.toUpperCase() })} />
                </div>

                <div className="two">
                  <div className="fld">
                    <label className="fl" htmlFor={`fp-${hop.id}`}>{HOP_LABELS[hop.mode].from}</label>
                    <input id={`fp-${hop.id}`} type="text" value={hop.fromPoint ?? ""}
                           onChange={(e) => patch(hop.id, { fromPoint: e.target.value })} />
                  </div>
                  <div className="fld">
                    <label className="fl" htmlFor={`tp-${hop.id}`}>{HOP_LABELS[hop.mode].to}</label>
                    <input id={`tp-${hop.id}`} type="text" value={hop.toPoint ?? ""}
                           onChange={(e) => patch(hop.id, { toPoint: e.target.value })} />
                  </div>
                </div>

                <div className="two">
                  <div className="fld">
                    <label className="fl" htmlFor={`dt-${hop.id}`}>Departs</label>
                    <input id={`dt-${hop.id}`} type="time" value={hop.departTime ?? ""}
                           onChange={(e) => patch(hop.id, { departTime: e.target.value })} />
                  </div>
                  <div className="fld">
                    <label className="fl" htmlFor={`at-${hop.id}`}>Arrives</label>
                    <input id={`at-${hop.id}`} type="time" value={hop.arriveTime ?? ""}
                           onChange={(e) => patch(hop.id, { arriveTime: e.target.value })} />
                  </div>
                </div>

              </>
            )}
          </div>
        ))}

        <button className="ghost" onClick={() => onChange([...hops, newHop()])}>+ Add another leg</button>

        <div className="btnrow">
          <button className="fill" onClick={onDone}>Done</button>
        </div>
      </div>
    </Shell>
  );
}
