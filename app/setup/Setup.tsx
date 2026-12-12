"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dayLabel, dayName, formatRange, formatShort, nightsIn } from "@/lib/dates";
import {
  chainIssues, deriveLegs, ensureDeparture, legSummary, nextArrival,
  sortStays, type Leg, type LegFills,
} from "@/lib/chain";
import { getStore, newId, type TripState } from "@/lib/store";
import { closeGuide, isDemo, prepareDemo, readGuide, resetDemo, triedGuide, type GuideState } from "@/lib/demo";
import DemoGuide from "@/components/DemoGuide";
import {
  asOf, hasUnsaved, isNetworkError, openTrip, readMirror, withTimeout, writeMirror,
  type Loaded, type Opened,
} from "@/lib/offline";
import { useSession } from "@/lib/auth";
import SignIn from "@/components/SignIn";
import SetPassword from "@/components/SetPassword";
import Now from "@/components/Now";
import Tickets from "@/components/Tickets";
import TicketScreen from "@/components/TicketScreen";
import DocViewer, { warmViewer } from "@/components/DocViewer";
import { startOffline } from "@/lib/sw";
import SavedScreen from "@/components/Saved";
import { hasPoint } from "@/lib/map";
import { placesPost } from "@/lib/placesApi";
import SaveForm from "@/components/SaveForm";
import GoSheet from "@/components/GoSheet";
import DayPicker from "@/components/DayPicker";
import { Icon } from "@/components/Icons";
import { immigration, immigrationLine, showSequence, type Shown, type Target } from "@/lib/docs";
import type { Destination } from "@/lib/rides";
import { findHop, nextStep, parseTravellers } from "@/lib/hop";
import { localToday } from "@/lib/now";
import { buildDays, openingIndex } from "@/lib/days";
import { groupSaves, saveSummary, toGoLine } from "@/lib/saves";
import { mapsUrl } from "@/lib/maps";
import { fillFromPlace, fillSaveFromPlace, isGone, isUnlinked, needsDetails, needsHours } from "@/lib/enrich";
import {
  HOP_LABELS, SUGGESTED_PLACES, TRANSIT_MODES,
  type CashSpend, type DocKind, type Hop, type PlaceResult, type SavedPlace, type Stay, type TransitMode,
  type Trip, type TripDoc,
} from "@/lib/types";
import { CashScreen, CashSheet, type CashDoor } from "@/components/Cash";
import FoodCard from "@/components/FoodCard";
import { foodCardFor } from "@/lib/foodCard";
import { currencyFor, dayOf as dayOfSpend, middayIn, renameInSpends, travellerRenames } from "@/lib/cash";

type View = "loading" | "welcome" | "basics" | "now" | "chain" | "tickets" | "stay" | "leg" | "hop" | "doc" | "saved" | "save" | "cash" | "food" | "done";
type Tab = "now" | "trip" | "tickets";

/** Hours lookups for older saves in one app session: a loop can't run up Google's bill. */
const HOURS_PER_SESSION = 60;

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

// A file has to reach the server to be kept, so an upload needs signal.
// Say that, not "Failed to fetch".
const needsSignal = (e: unknown) =>
  isNetworkError(e) ? new Error("Needs signal — try again once you're online") : e;

export default function Setup() {
  const [view, setView] = useState<View>("loading");
  const [trip, setTrip] = useState<Trip | null>(null);
  const [stays, setStays] = useState<Stay[]>([]);
  const [legFills, setLegFills] = useState<LegFills>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeLeg, setActiveLeg] = useState<string | null>(null);
  /** Set when the transport form edits one hop, from its ticket screen. */
  const [legOnlyHop, setLegOnlyHop] = useState<string | null>(null);
  /** The hop the ticket screen shows. */
  const [activeHop, setActiveHop] = useState<string | null>(null);
  const [docs, setDocs] = useState<TripDoc[]>([]);
  const [saves, setSaves] = useState<SavedPlace[]>([]);
  const [cash, setCash] = useState<CashSpend[]>([]);
  /** The cash sheet, open over a day or the cash screen: a new spend on `day`, or `existing`. */
  const [cashing, setCashing] = useState<{ day: string; existing?: CashSpend } | null>(null);
  /** The place whose saved list is open, and the save being added or edited. */
  const [savedArea, setSavedArea] = useState<string | null>(null);
  /** Which view a place's list opens on: the list, or the map when the demo's guide asks. */
  const [savedStart, setSavedStart] = useState<"list" | "map">("list");
  /** The demo's first-visit guide. Null outside the demo, and until read from the phone. */
  const [guide, setGuide] = useState<GuideState | null>(null);
  useEffect(() => { if (isDemo) setGuide(readGuide()); }, []);
  const [editingSave, setEditingSave] = useState<SavedPlace | null>(null);
  /** Where the Map button was tapped. An overlay, so it sits over any screen. */
  const [going, setGoing] = useState<Destination | null>(null);
  /** The day list, open over the Now tab. */
  const [pickingDay, setPickingDay] = useState(false);
  /** The file open full screen; with `set`, show mode paging through it. */
  const [viewing, setViewing] = useState<{ doc: TripDoc; title: string; set?: Shown[]; at?: number } | null>(null);
  /** The day Now is showing. Null until the trip loads, then it opens on today. */
  const [dayIdx, setDayIdx] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");

  const store = useMemo(() => getStore(), []);
  const hydrated = useRef(false);
  const session = useSession();
  const canLoad = session.status === "signed-in" || session.status === "no-auth-needed";

  /* ---------- the trip, with or without signal ----------
   *
   * With signal nothing changes: the trip loads from Supabase and every edit
   * saves straight away. Alongside, a copy goes onto the phone (lib/offline).
   *
   * Without signal the app opens from that copy, says "Offline" and when it
   * dates from, and keeps working. An edit made offline is kept on the phone,
   * marked unsaved, and sent when signal comes back — the whole trip, the same
   * upsert every save already is, so there's nothing to merge.
   */
  const keeps = store.backend === "supabase";
  /** Not null while the screen shows the phone's copy: when it last matched the server. */
  const [offline, setOffline] = useState<{ asOf: string | null } | null>(null);
  /** Changes on the phone the server hasn't got. */
  const [unsaved, setUnsaved] = useState(false);
  /** No signal and nothing on the phone yet: there's no trip to show. */
  const [unreachable, setUnreachable] = useState(false);
  /** The state that came from the server or the phone — not an edit, so not saved back. */
  const applied = useRef<TripState | null>(null);
  /** Bumped by every edit, so a slow answer from the server can't land on top of one. */
  const edits = useRef(0);
  const live = useRef({ trip, stays, legFills, saves, cash });
  live.current = { trip, stays, legFills, saves, cash };

  const goneOffline = useCallback(() => {
    setOffline((o) => o ?? { asOf: readMirror()?.syncedAt ?? null });
  }, []);

  const fetchAll = useCallback(async (): Promise<Loaded> => {
    const state = await store.load();
    if (!state.trip) return { state, docs: [], saves: [], cash: [] };
    const [docs, list, spends] = await Promise.all([
      store.listDocs(state.trip.id), store.listSaves(state.trip.id), store.listCash(state.trip.id),
    ]);
    return { state, docs, saves: list, cash: spends };
  }, [store]);

  const apply = useCallback((d: Loaded) => {
    applied.current = d.state;
    setTrip(d.state.trip);
    setStays(d.state.stays);
    setLegFills(d.state.legFills);
    setDocs(d.docs);
    setSaves(d.saves);
    setCash(d.cash);
    hydrated.current = true;
  }, []);

  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  /** Every file onto the phone, in the background, so a boarding pass opens at the gate. */
  const keepFiles = useCallback((list: TripDoc[]) => {
    for (const d of list) store.docBlob(d).catch(() => { /* offline: next time */ });
  }, [store]);

  // Stays linked to a Google listing but missing its phone, address or
  // location — saved before phones existed, or when a fetch failed — get
  // the gaps filled. Only empty fields; the save effect persists them.
  const enrich = useCallback((list: Stay[]) => {
    for (const stay of list.filter(needsDetails)) {
      placesPost("details", { placeId: stay.hotelPlaceId, localLanguage: "th" })
        .then((r) => r.json())
        .then((data: { place?: PlaceResult }) => {
          const place = data.place;
          if (!mounted.current || !place) return;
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
  }, []);

  /** Opening hours for saves that never had them. Defined below, beside putSave. */
  const fillSavesRef = useRef<(list: SavedPlace[]) => void>(() => {});

  /** The server answered: show it, keep a copy, and nothing is waiting any more. */
  const landed = useCallback((d: Loaded) => {
    apply(d);
    if (keeps) {
      writeMirror({ ...d.state, docs: d.docs, saves: d.saves, cash: d.cash, syncedAt: new Date().toISOString(),
                    tripUnsaved: false, savesUnsaved: false, dropped: [], cashUnsaved: false, droppedCash: [] });
    }
    setOffline(null); setUnsaved(false); setUnreachable(false);
    keepFiles(d.docs);
    enrich(d.state.stays);
    fillSavesRef.current(d.saves);
  }, [apply, keeps, keepFiles, enrich]);

  // Open the trip. From the phone's copy at once when there is one, then the
  // server's trip when it arrives; "Offline" only if it hasn't in 5 seconds.
  // Always on Now, never where you left off: what is useful depends on the
  // moment, not on what you were last doing.
  const open = useCallback(async () => {
    await prepareDemo();   // the demo build only: puts the demo trip in this browser
    const mirror = keeps ? readMirror() : null;
    let opened: Opened;
    try {
      opened = await openTrip(fetchAll, mirror);
    } catch {
      if (mounted.current) setUnreachable(true);
      return;
    }
    if (!mounted.current) return;
    setView(opened.data.state.trip ? "now" : "welcome");
    if (opened.from === "server") { landed(opened.data); return; }

    apply(opened.data);
    setUnreachable(false);
    setUnsaved(opened.unsaved);
    keepFiles(opened.data.docs);
    const asOfCopy = { asOf: opened.syncedAt };
    if (!opened.late) { setOffline(asOfCopy); return; }   // unsaved: sync sends it

    const at = edits.current;
    const slow = window.setTimeout(() => { if (mounted.current) setOffline((o) => o ?? asOfCopy); }, 5000);
    opened.late.then(
      (d) => {
        window.clearTimeout(slow);
        // Not over an edit made meanwhile: that edit saved the phone's trip.
        if (mounted.current && edits.current === at) landed(d);
      },
      () => {
        window.clearTimeout(slow);
        if (mounted.current) setOffline((o) => o ?? asOfCopy);
      },
    );
  }, [keeps, fetchAll, apply, landed, keepFiles]);

  useEffect(() => {
    if (!canLoad) return;
    void open();
  }, [canLoad, open]);

  // Keep the app itself on the phone: public/sw.js, switched on by lib/sw.ts.
  useEffect(() => { startOffline(warmViewer); }, []);

  // Everything on screen goes onto the phone as it changes. Only the content:
  // whether it's saved is the business of the code that saves it.
  useEffect(() => {
    if (!keeps || !hydrated.current) return;
    writeMirror({ trip, stays, legFills, docs, saves, cash });
  }, [keeps, trip, stays, legFills, docs, saves, cash]);

  // Persist on every change once the initial load has settled.
  //
  // A silent save failure on a trip app is the worst kind: you find out at a
  // pier. So the outcome is always shown, and an error stays on screen. No
  // signal isn't an error: the change is on the phone and goes when signal does.
  useEffect(() => {
    if (!hydrated.current) return;
    const a = applied.current;
    if (a && a.trip === trip && a.stays === stays && a.legFills === legFills) return;
    edits.current++;
    let alive = true;
    if (keeps) writeMirror({ trip, stays, legFills, tripUnsaved: true });
    setSaveState("saving");
    store.save({ trip, stays, legFills })
      .then(() => {
        if (!alive) return;
        if (keeps) writeMirror({ tripUnsaved: false, syncedAt: new Date().toISOString() });
        setSaveState("saved"); setSaveError("");
        const m = keeps ? readMirror() : null;
        setUnsaved(hasUnsaved(m));
        if (!hasUnsaved(m)) setOffline(null);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        if (keeps && isNetworkError(e)) {
          setSaveState("idle"); setUnsaved(true); goneOffline();
          return;
        }
        setSaveState("error");
        setSaveError(e instanceof Error ? e.message : "Could not save");
      });
    return () => { alive = false; };
  }, [trip, stays, legFills, store, keeps, goneOffline]);

  // Signal's back, maybe: send what's waiting, then take the server's trip —
  // it may have changed elsewhere, on the laptop. Quiet when it fails; the
  // next nudge tries again.
  const syncing = useRef(false);
  const sync = useCallback(async () => {
    if (!keeps || syncing.current) return;
    syncing.current = true;
    const at = edits.current;
    try {
      const m = readMirror();
      if (m?.tripUnsaved && live.current.trip) {
        const { trip: t, stays: s, legFills: l } = live.current;
        await withTimeout(store.save({ trip: t, stays: s, legFills: l }), 15000);
        if (edits.current === at) writeMirror({ tripUnsaved: false });
      }
      if (m && (m.savesUnsaved || m.dropped.length)) {
        await withTimeout(store.putSaves(live.current.saves), 15000);
        for (const d of m.dropped) await store.removeSave(d);
        if (edits.current === at) writeMirror({ savesUnsaved: false, dropped: [] });
      }
      if (m && (m.cashUnsaved || m.droppedCash.length)) {
        await withTimeout(store.putCash(live.current.cash), 15000);
        for (const d of m.droppedCash) await store.removeCash(d);
        if (edits.current === at) writeMirror({ cashUnsaved: false, droppedCash: [] });
      }
      const d = await withTimeout(fetchAll(), 15000);
      if (!mounted.current) return;
      if (edits.current === at && !hasUnsaved(readMirror())) {
        landed(d);
      } else {
        setUnsaved(hasUnsaved(readMirror()));
      }
      setSaveState("saved"); setSaveError("");
    } catch (e) {
      if (!mounted.current || isNetworkError(e)) return;
      setSaveState("error");
      setSaveError(e instanceof Error ? e.message : "Could not save");
    } finally {
      syncing.current = false;
    }
  }, [keeps, store, fetchAll, landed]);

  // While offline or holding unsaved changes: try when the phone says it's
  // back online, when the app comes back to the front, and every 20 seconds —
  // "online" alone can't be trusted, it fires on Wi-Fi with no internet.
  useEffect(() => {
    if (!keeps || !(offline || unsaved || unreachable)) return;
    const kick = () => { void (unreachable ? open() : sync()); };
    const onFront = () => { if (document.visibilityState === "visible") kick(); };
    window.addEventListener("online", kick);
    document.addEventListener("visibilitychange", onFront);
    const every = window.setInterval(kick, 20_000);
    if (unsaved) kick();
    return () => {
      window.removeEventListener("online", kick);
      document.removeEventListener("visibilitychange", onFront);
      window.clearInterval(every);
    };
  }, [keeps, offline, unsaved, unreachable, open, sync]);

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
   * through and closed the app. Each screen you open leaves a history entry:
   * back returns to the screen it was opened from — a boarding pass to its
   * flight, a flight to its day — back from Trip or Tickets goes to Now, and
   * back from Now leaves the app. Paging days deliberately adds nothing.
   *
   * `stack` holds, for each open entry, the view to return to. A screen's own
   * buttons close it through history too (leaveSub), so the history and the
   * screen never disagree.
   */
  const stack = useRef<View[]>([]);
  const onTabEntry = useRef(false);   // Trip or Tickets has a history entry
  const pending = useRef<((from: View) => void) | null>(null);
  const onBackGesture = useRef<(from: View) => void>(() => {});
  const viewRef = useRef(view);
  viewRef.current = view;
  const goingRef = useRef<Destination | null>(going);
  goingRef.current = going;
  const cashingRef = useRef(cashing);
  cashingRef.current = cashing;
  const pickingRef = useRef(pickingDay);
  pickingRef.current = pickingDay;

  // What a back swipe does on each screen. Rebuilt every render so it sees the
  // current draft. A stay that would save does: a swipe shouldn't lose it.
  onBackGesture.current = (from) => {
    // The Go sheet sits over a screen rather than replacing it, so back closes
    // it and leaves you where you were. `from` is that same screen.
    if (goingRef.current) { setGoing(null); setView(from); return; }
    if (cashingRef.current) { setCashing(null); setView(from); return; }
    if (pickingRef.current) { setPickingDay(false); setView(from); return; }
    if (view === "stay") {
      const ok = draft && draft.placeName && draft.arriveDate && draft.departDate > draft.arriveDate;
      if (ok) saveStay();
      setDraft(null); setEditingId(null);
    }
    if (view === "doc") setViewing(null);
    setView(from);
  };

  useEffect(() => {
    // Don't touch the entry we started on. This effect runs before Next.js
    // patches the history API, and overwriting that entry's state strips
    // Next's own data from it — then going back to it reloads the page.
    const onPop = () => {
      const from = stack.current.pop();
      if (from) {
        const action = pending.current ?? onBackGesture.current;
        pending.current = null;
        action(from);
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

  /** Open a screen on top of this one, leaving a history entry for back. */
  const enterSub = useCallback((v: View) => {
    stack.current.push(viewRef.current);
    window.history.pushState({ tripper: "sub" }, "");
    setView(v);
  }, []);

  /**
   * Close the top screen with its own button: pop its entry, do `action`, and
   * return to where it was opened. `then` runs after, for a jump elsewhere.
   */
  const leaveSub = useCallback((action?: () => void, then?: () => void) => {
    const finish = (from: View) => { action?.(); setView(from); then?.(); };
    if (stack.current.length) {
      pending.current = finish;
      window.history.back();
    } else {
      finish(viewRef.current);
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

  const openAddStay = useCallback((arrive?: string) => {
    setEditingId(null);
    setDraft(emptyDraft(arrive ?? nextArrival(trip, stays)));
    enterSub("stay");
  }, [trip, stays, enterSub]);

  /** The transport form for a leg — or, with a hop id, for that hop alone. */
  const openLeg = useCallback((key: string, onlyHop?: string) => {
    setActiveLeg(key); setLegOnlyHop(onlyHop ?? null); enterSub("leg");
  }, [enterSub]);

  const openHop = useCallback((hopId: string) => {
    setActiveHop(hopId); enterSub("hop");
  }, [enterSub]);

  /**
   * Open the Go sheet over whatever screen you're on. It takes a history entry
   * like any screen — entering the view it's already in leaves the screen put.
   */
  const openGo = useCallback((dest: Destination) => {
    setGoing(dest);
    enterSub(viewRef.current);
  }, [enterSub]);

  const closeGo = useCallback(() => leaveSub(() => setGoing(null)), [leaveSub]);

  /** The day list. Same overlay pattern as the Go sheet: back closes it. */
  const openDays = useCallback(() => {
    setPickingDay(true);
    enterSub(viewRef.current);
  }, [enterSub]);

  /** Close and land on the day in one step, so history and screen agree. */
  const pickDay = useCallback((i: number) => {
    leaveSub(() => { setPickingDay(false); setDayIdx(i); });
  }, [leaveSub]);

  const openSaved = useCallback((place: string, on: "list" | "map" = "list") => {
    setSavedStart(on); setSavedArea(place); enterSub("saved");
  }, [enterSub]);

  /** Add to the open place, or edit one of its saves. Same form either way. */
  const openSaveForm = useCallback((existing?: SavedPlace) => {
    setEditingSave(existing ?? null); enterSub("save");
  }, [enterSub]);

  // Writes go straight out: a saved place is small, and losing one to a
  // half-finished trip save would be worse than a moment's wait. Without
  // signal it waits on the phone, and every save goes when signal does.
  const savesWait = useCallback(() => {
    writeMirror({ savesUnsaved: true }); setUnsaved(true); goneOffline();
  }, [goneOffline]);

  const putSave = useCallback(async (rec: SavedPlace) => {
    edits.current++;
    setSaves((prev) => {
      const i = prev.findIndex((x) => x.id === rec.id);
      if (i < 0) return [...prev, rec];
      const next = [...prev]; next[i] = rec; return next;
    });
    try { await store.putSave(rec); }
    catch (e) {
      if (keeps && isNetworkError(e)) { savesWait(); return; }
      setSaveError(e instanceof Error ? e.message : "Couldn't save that"); setSaveState("error");
    }
  }, [store, keeps, savesWait]);

  // Saves linked to a listing but never asked for their hours — made before
  // hours existed — get them once. At most one lookup per save per session,
  // and HOURS_PER_SESSION in all: they're Place Details Enterprise calls, 1,000
  // free a month. Nothing is asked while there's nowhere to keep the answer.
  const askedHours = useRef(new Set<string>());
  useEffect(() => {
    fillSavesRef.current = (list) => {
      if (store.pendingMigration === "0012_save_hours.sql") return;
      for (const save of list.filter(needsHours)) {
        if (askedHours.current.has(save.id) || askedHours.current.size >= HOURS_PER_SESSION) continue;
        askedHours.current.add(save.id);
        placesPost("details", { placeId: save.placeId, for: "save" })
          .then((r) => r.json())
          .then((data: { place?: PlaceResult; status?: unknown }) => {
            if (!mounted.current) return;
            const place: PlaceResult | undefined = data.place
              ?? (isGone(data.status) ? { name: save.name, hours: { periods: [] } } : undefined);
            const current = live.current.saves.find((x) => x.id === save.id);
            if (!place || !current || current.placeId !== save.placeId) return;
            const filled = fillSaveFromPlace(current, place);
            if (filled !== current) putSave(filled);
          })
          .catch(() => { /* offline or no key: next time the app opens */ });
      }
    };
  }, [store, putSave]);

  const dropSave = useCallback(async (rec: SavedPlace) => {
    edits.current++;
    setSaves((prev) => prev.filter((x) => x.id !== rec.id));
    try { await store.removeSave(rec); }
    catch (e) {
      if (!keeps || !isNetworkError(e)) return; // it's gone from the screen
      writeMirror({ dropped: [...(readMirror()?.dropped ?? []), rec] });
      setUnsaved(true); goneOffline();
    }
  }, [store, keeps, goneOffline]);

  /* ---------- cash ---------- */

  // Like saves: straight out, and without signal they wait on the phone and go
  // when signal does — the islands are exactly where cash gets spent.
  const putCash = useCallback(async (list: CashSpend[]) => {
    if (!list.length) return;
    edits.current++;
    setCash((prev) => {
      const next = [...prev];
      for (const c of list) {
        const i = next.findIndex((x) => x.id === c.id);
        if (i >= 0) next[i] = c; else next.push(c);
      }
      return next;
    });
    try { await store.putCash(list); }
    catch (e) {
      if (keeps && isNetworkError(e)) { writeMirror({ cashUnsaved: true }); setUnsaved(true); goneOffline(); return; }
      setSaveError(e instanceof Error ? e.message : "Couldn't log that"); setSaveState("error");
    }
  }, [store, keeps, goneOffline]);

  const dropCash = useCallback(async (rec: CashSpend) => {
    edits.current++;
    setCash((prev) => prev.filter((x) => x.id !== rec.id));
    try { await store.removeCash(rec); }
    catch (e) {
      if (!keeps || !isNetworkError(e)) return;
      writeMirror({ droppedCash: [...(readMirror()?.droppedCash ?? []), rec] });
      setUnsaved(true); goneOffline();
    }
  }, [store, keeps, goneOffline]);

  /** The cash sheet sits over a screen like the Go sheet: its own history entry, back closes it. */
  const openCash = useCallback((day: string, existing?: CashSpend) => {
    setCashing({ day, existing });
    enterSub(viewRef.current);
  }, [enterSub]);
  const closeCash = useCallback(() => leaveSub(() => setCashing(null)), [leaveSub]);

  // Names are the join: a traveller renamed in the trip's details takes their
  // spends with them, as a renamed place takes its saves.
  const travellersWere = useRef<string[] | null>(null);
  useEffect(() => {
    const now = trip?.travellers ?? [];
    const was = travellersWere.current;
    travellersWere.current = now;
    if (!was || !hydrated.current) return;
    const renames = travellerRenames(was, now);
    if (!renames.length) return;
    let next = live.current.cash;
    for (const [from, to] of renames) next = renameInSpends(next, from, to);
    const changed = next.filter((c, i) => c !== live.current.cash[i]);
    if (changed.length) void putCash(changed);
  }, [trip?.travellers, putCash]);

  const toggleVisited = useCallback((rec: SavedPlace) => {
    putSave({ ...rec, visitedAt: rec.visitedAt ? undefined : new Date().toISOString() });
  }, [putSave]);

  const openEditStay = useCallback((s: Stay) => {
    setEditingId(s.id);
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

  /** Write the draft into the trip. Leaving the form is the caller's job. */
  const saveStay = useCallback(() => {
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

    // The place is the key a saved place hangs off. Rename it here and the
    // list is stranded somewhere no screen has a door to.
    const was = editingId ? stays.find((s) => s.id === editingId)?.placeName : undefined;
    if (trip && was && was !== rec.placeName) {
      setSaves((prev) => prev.map((sv) =>
        sv.area.trim().toLowerCase() === was.trim().toLowerCase() ? { ...sv, area: rec.placeName } : sv));
      store.renameArea(trip.id, was, rec.placeName).catch((e) => {
        // Offline, the renamed saves go with the rest when signal's back.
        if (keeps && isNetworkError(e)) savesWait();
      });
    }
  }, [draft, editingId, stays, trip, store, keeps, savesWait]);

  const closeStay = useCallback(() => { setDraft(null); setEditingId(null); }, []);

  const deleteStay = useCallback(() => {
    if (!editingId) return;
    setStays((prev) => prev.filter((s) => s.id !== editingId));
    setDraft(null); setEditingId(null);
  }, [editingId]);

  /* ---------- documents ---------- */

  const uploadDoc = useCallback(async (hopId: string, kind: DocKind, traveller: string | undefined, file: File) => {
    if (!trip) throw new Error("No trip");
    const doc = await store.addDoc({ tripId: trip.id, hopId, kind, traveller, file }).catch((e) => { throw needsSignal(e); });
    setDocs((prev) => [...prev, doc]);
  }, [store, trip]);

  /** A document for the trip, a stay or a hop — the Documents screen's uploads. */
  const addTripDoc = useCallback(async (t: Target, file: File) => {
    if (!trip) throw new Error("No trip");
    const doc = await store.addDoc({
      tripId: trip.id, kind: t.kind, hopId: t.hopId, stayId: t.stayId,
      traveller: t.traveller, label: t.label, file,
    }).catch((e) => { throw needsSignal(e); });
    setDocs((prev) => [...prev, doc]);
  }, [store, trip]);

  /** Show mode: the desk's documents, one after another, for someone across a counter. */
  const showDesk = useCallback((set: Shown[]) => {
    if (!set.length) return;
    setViewing({ ...set[0], set, at: 0 }); enterSub("doc");
  }, [enterSub]);

  const removeDoc = useCallback(async (doc: TripDoc) => {
    await store.removeDoc(doc);
    setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    leaveSub(() => setViewing(null));
  }, [store, leaveSub]);


  const status: SaveStatus = {
    state: saveState, error: saveError,
    offline: Boolean(offline), asOf: asOf(offline?.asOf ?? null), unsaved,
  };

  if (session.status === "loading") {
    return <Shell step="">{<div className="pane"><p className="hint">Loading…</p></div>}</Shell>;
  }

  if (session.status === "signed-out") return <SignIn />;

  if (view === "loading") {
    return (
      <Shell step="">
        <div className="pane">
          <p className="hint">
            {unreachable
              ? "No signal, and your trip isn’t on this phone yet. It opens as soon as there’s signal."
              : "Loading…"}
          </p>
        </div>
      </Shell>
    );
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

  // Rendered over the screens with a Map button on them. Fixed, so it covers
  // whatever it's dropped into.
  const goSheet = going
    ? <GoSheet dest={going} countryCode={trip?.countryCode} onClose={closeGo} />
    : null;

  const currency = currencyFor(trip?.countryCode);
  const timezone = trip?.timezone ?? "";
  const travellers = trip?.travellers ?? [];
  const cashDoor: CashDoor | undefined = trip ? {
    spends: cash, currency, timezone,
    onAdd: (day) => openCash(day),
    onOpen: () => enterSub("cash"),
  } : undefined;
  const cashSheet = cashing && trip ? (
    <CashSheet
      day={cashing.day} existing={cashing.existing} spends={cash}
      travellers={travellers} currency={currency} timezone={timezone} tripId={trip.id}
      at={() => (cashing.day === localToday(timezone) ? new Date().toISOString() : middayIn(cashing.day, timezone))}
      onSave={(rec) => leaveSub(() => { setCashing(null); void putCash([rec]); })}
      onDelete={(rec) => leaveSub(() => { setCashing(null); void dropCash(rec); })}
      onClose={closeCash}
    />
  ) : null;

  if (view === "now") {
    const inTrip = days.length > 0 && today >= days[0].date && today <= days[days.length - 1].date;
    const todayIndex = inTrip ? openingIndex(days, today) : null;
    const index = Math.min(dayIdx ?? openingIndex(days, today), Math.max(0, days.length - 1));
    return (
      <Shell step="NOW" bare save={status} tab="now" onTab={onTab}>
        <Now
          days={days} index={index} todayIndex={todayIndex} today={today}
          saves={saves}
          onIndex={setDayIdx}
          onOpenStay={openEditStay}
          onAddStay={() => openAddStay(days[index]?.date)}
          onOpenLeg={(key) => openLeg(key)}
          onOpenHop={openHop}
          onOpenSaved={openSaved}
          onOpenTrip={() => onTab("trip")}
          onGo={openGo}
          onOpenDays={openDays}
          immigration={{
            line: immigrationLine(immigration(trip, stays, legs, docs)),
            onOpen: () => onTab("tickets"),
          }}
          cash={cashDoor}
        />
        {guide && !guide.closed && !pickingDay && !going && !cashing && (
          <DemoGuide
            day={index + 1} days={days.length} people={trip?.travellers?.length ?? 1}
            place={guidePlace(saves, days[index]?.place)}
            tried={guide.tried ?? []}
            onStep={(step) => {
              setGuide(triedGuide(step));
              if (step === "map") openSaved(guidePlace(saves, days[index]?.place), "map");
              if (step === "show") showDesk(showSequence(immigration(trip, stays, legs, docs).slots));
              if (step === "trip") onTab("trip");
            }}
            onClose={() => setGuide(closeGuide())}
          />
        )}
        {pickingDay && (
          <DayPicker
            days={days} index={index} todayIndex={todayIndex}
            tripName={trip?.name}
            onPick={pickDay}
            onClose={() => leaveSub(() => setPickingDay(false))}
          />
        )}
        {goSheet}
        {cashSheet}
      </Shell>
    );
  }

  if (view === "food") {
    const lines = foodCardFor(trip?.countryCode);
    if (lines) return <FoodCard lines={lines} onClose={() => leaveSub()} />;
  }

  if (view === "cash" && trip) {
    return (
      <Shell step="" bare save={status} migration={store.pendingMigration}>
        <CashScreen
          spends={cash} travellers={travellers} currency={currency} timezone={timezone}
          onBack={() => leaveSub()}
          onAdd={() => openCash(localToday(timezone))}
          onEdit={(rec) => openCash(dayOfSpend(rec, timezone), rec)}
          onEntered={(list) => {
            const at = new Date().toISOString();
            void putCash(list.map((c) => ({ ...c, enteredAt: at })));
          }}
        />
        {cashSheet}
      </Shell>
    );
  }

  if (view === "tickets") {
    return (
      <Shell step="TICKETS" save={status} tab="tickets" onTab={onTab}>
        <Tickets
          trip={trip} stays={stays} legs={legs} docs={docs}
          onOpenHop={openHop}
          onOpenLeg={(key) => openLeg(key)}
          onAdd={addTripDoc}
          onView={(doc, title) => { setViewing({ doc, title }); enterSub("doc"); }}
          onShowDesk={showDesk}
          onShowFood={foodCardFor(trip?.countryCode) ? () => enterSub("food") : undefined}
        />
      </Shell>
    );
  }

  if (view === "basics") {
    return (
      <Basics
        trip={trip} editing={Boolean(trip)}
        onBack={() => (trip ? leaveSub() : setView("welcome"))}
        onSave={(next) => {
          if (trip) leaveSub(() => setTrip(next));
          else { setTrip(next); onTab("trip"); } // first run: Trip, with back leading to Now
        }}
      />
    );
  }

  if (view === "stay" && draft) {
    return (
      <StayForm
        draft={draft} setDraft={setDraft} editing={Boolean(editingId)}
        onCancel={() => leaveSub(closeStay)}
        onDelete={() => leaveSub(deleteStay)} onSave={() => leaveSub(() => { saveStay(); closeStay(); })}
      />
    );
  }

  if (view === "leg" && activeLeg) {
    const leg = legs.find((l) => l.key === activeLeg);
    if (leg) {
      return (
        <LegForm
          leg={leg} onlyHopId={legOnlyHop ?? undefined}
          onChange={(hops) => setLegFills((p) => ({ ...p, [activeLeg]: hops }))}
          onDone={() => leaveSub(() => setLegOnlyHop(null))}
        />
      );
    }
  }

  if (view === "doc" && viewing) {
    return (
      <DocViewer
        doc={viewing.doc} store={store} title={viewing.title}
        show={viewing.set ? {
          label: "At the desk", index: viewing.at ?? 0, titles: viewing.set.map((x) => x.title),
          onStep: (i) => setViewing((v) => (v?.set ? { ...v.set[i], set: v.set, at: i } : v)),
        } : undefined}
        onClose={() => leaveSub(() => setViewing(null))}
        onRemove={() => removeDoc(viewing.doc)}
      />
    );
  }

  if (view === "hop" && activeHop) {
    const ref = findHop(legs, activeHop);
    if (!ref) {
      // The hop was deleted while its screen was open.
      return (
        <Shell step="" save={status}>
          <div className="pane">
            <h1 className="ask">This leg was removed</h1>
            <div className="btnrow stack"><button className="fill" onClick={() => leaveSub()}>Back</button></div>
          </div>
        </Shell>
      );
    }
    return (
      <Shell step="" bare save={status} migration={store.pendingMigration}>
        <TicketScreen
          hopRef={ref}
          travellers={trip?.travellers ?? []}
          docs={docs}
          next={nextStep(ref, stays)}
          onBack={() => leaveSub()}
          onEdit={() => openLeg(ref.leg.key, ref.hop.id)}
          onNext={(step) => {
            if (step.kind === "hop") setActiveHop(step.hop.id);   // same screen, next hop
            else if (step.kind === "gap") openLeg(ref.leg.key);    // add the missing hop
            else leaveSub();                                        // tonight's stay is on the day
          }}
          onUpload={(kind, traveller, file) => uploadDoc(ref.hop.id, kind, traveller, file)}
          onView={(doc, title) => { setViewing({ doc, title }); enterSub("doc"); }}
        />
      </Shell>
    );
  }

  if (view === "saved" && savedArea) {
    const stay = stays.find((x) => x.placeName === savedArea);
    const meta = [
      stay && formatRange(stay.arriveDate, stay.departDate),
      stay && `${nightsIn(stay.arriveDate, stay.departDate)} ${nightsIn(stay.arriveDate, stay.departDate) === 1 ? "night" : "nights"}`,
      stay?.hotelName,
    ].filter(Boolean).join(" · ");
    return (
      <Shell step="" bare save={status} migration={store.pendingMigration}>
        <SavedScreen
          place={savedArea}
          startOn={savedStart}
          meta={meta || undefined}
          when={stay ? formatRange(stay.arriveDate, stay.departDate) : undefined}
          hotel={stay?.hotelName && hasPoint(stay) ? { name: stay.hotelName, lat: stay.lat, lng: stay.lng } : null}
          center={SUGGESTED_PLACES.find((p) => p.name === savedArea) ?? (stay && hasPoint(stay) ? stay : undefined)}
          timezone={trip?.timezone ?? ""}
          saves={saves}
          onBack={() => leaveSub()}
          onAdd={() => openSaveForm()}
          onEdit={(rec) => openSaveForm(rec)}
          onToggle={toggleVisited}
          onGo={openGo}
        />
        {goSheet}
      </Shell>
    );
  }

  if (view === "save" && savedArea && trip) {
    const here = SUGGESTED_PLACES.find((p) => p.name === savedArea);
    return (
      <Shell step="" bare save={status} migration={store.pendingMigration}>
        <SaveForm
          place={savedArea}
          placeLat={here?.lat ?? stays.find((x) => x.placeName === savedArea)?.lat}
          placeLng={here?.lng ?? stays.find((x) => x.placeName === savedArea)?.lng}
          tripId={trip.id}
          existing={editingSave ?? undefined}
          onCancel={() => leaveSub(() => setEditingSave(null))}
          onSave={(rec) => leaveSub(() => { putSave(rec); setEditingSave(null); })}
          onDelete={(rec) => leaveSub(() => { dropSave(rec); setEditingSave(null); })}
        />
      </Shell>
    );
  }

  if (view === "done") {
    return (
      <Shell step="READY" save={status}>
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
            <button className="fill" onClick={() => leaveSub(() => setDayIdx(null), () => onTab("now"))}>See today</button>
            <button className="ghost" onClick={() => leaveSub()}>Back to my trip</button>
          </div>
        </div>
      </Shell>
    );
  }

  // chain — the hub
  return (
    <Shell step="TRIP" save={status} tab="trip" onTab={onTab}>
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
          legs={legs} stays={sorted} saves={saves}
          onStay={openEditStay}
          onLeg={(key) => openLeg(key)}
          onSaved={openSaved}
        />

        <div className="btnrow stack">
          <button className="fill" onClick={() => openAddStay()}>Add a stay</button>
          <button className="ghost" disabled={sorted.length === 0} onClick={() => enterSub("done")}>Done</button>
        </div>
      </div>
    </Shell>
  );
}

/* ---------- shell ---------- */

/** What the top bar says about saving. */
interface SaveStatus {
  state: "idle" | "saving" | "saved" | "error";
  error: string;
  /** Showing the copy on the phone: the server can't be reached. */
  offline?: boolean;
  /** When that copy last matched the server — "2:14 pm". */
  asOf?: string;
  /** Changes on the phone that go when signal does. */
  unsaved?: boolean;
}

/** "Offline · as of 2:14 pm", or "Offline · will sync" with changes waiting. Calm: no signal isn't broken. */
function offlineLine(save?: SaveStatus): string | null {
  if (!save || !(save.offline || save.unsaved)) return null;
  if (save.unsaved) return "Offline · will sync";
  return save.asOf ? `Offline · as of ${save.asOf}` : "Offline";
}

function Shell({ step, save, tab, onTab, bare, migration, children }: {
  step: string;
  /** A migration the database is missing: saving works, the newest fields don't. */
  migration?: string | null;
  save?: SaveStatus;
  tab?: Tab;
  onTab?: (t: Tab) => void;
  /** No top bar: the Now poster runs to the top edge. A failed save still shows, and so does offline. */
  bare?: boolean;
  children: React.ReactNode;
}) {
  const [backend, setBackend] = useState<"supabase" | "local">("local");
  useEffect(() => { setBackend(getStore().backend); }, []);

  const failed = save?.state === "error";
  const away = offlineLine(save);
  const label = failed
    ? "Not saved"
    : away ?? (save?.state === "saving" ? "Saving…"
    : backend === "local" ? "On this device" : "Synced");

  return (
    <main className="shell">
      {isDemo && (
        <div className="demonote" role="note">
          <span>Demo · a real trip, private details removed</span>
          <button type="button" onClick={resetDemo}>Reset</button>
        </div>
      )}
      {!bare && (
        <div className="topbar">
          <span className="brandmark">Tripper</span>
          <span className={failed ? "badge failed" : backend === "local" ? "badge local" : "badge"}>
            {label}
          </span>
        </div>
      )}
      {bare && away && !failed && <div className="offlinenote" role="status">{away}</div>}
      {failed && (
        <div className="savefail" role="alert">
          Your last change wasn&rsquo;t saved — {save?.error}. Check your connection; it retries
          on the next edit.
        </div>
      )}
      {migration && (
        <div className="savefail" role="status">
          The database needs an update: run{" "}
          <b>supabase/migrations/{migration}</b> in the Supabase SQL editor. Everything else is saving.
        </div>
      )}
      {children}
      {tab && onTab && (
        <nav className="tp-tabs" aria-label="Sections">
          <button type="button" className="tp-tab" aria-current={tab === "now" ? "page" : undefined} onClick={() => onTab("now")}>Now</button>
          <button type="button" className="tp-tab" aria-current={tab === "trip" ? "page" : undefined} onClick={() => onTab("trip")}>Trip</button>
          <button type="button" className="tp-tab" aria-current={tab === "tickets" ? "page" : undefined} onClick={() => onTab("tickets")}>Tickets &amp; docs</button>
        </nav>
      )}
    </main>
  );
}

/** Where the demo guide's map step opens: today's place if it has saves, else the place with most. */
function guidePlace(saves: SavedPlace[], here?: string): string {
  const count = new Map<string, number>();
  for (const s of saves) count.set(s.area, (count.get(s.area) ?? 0) + 1);
  if (here && count.get(here)) return here;
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? here ?? "";
}

/* ---------- step 1 ---------- */

function Basics({ trip, editing, onBack, onSave }: {
  trip: Trip | null; editing?: boolean; onBack: () => void; onSave: (t: Trip) => void;
}) {
  const [name, setName] = useState(trip?.name ?? "");
  const [origin, setOrigin] = useState(trip?.originCity ?? "");
  const [people, setPeople] = useState((trip?.travellers ?? []).join(", "));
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

        <div className="fld">
          <label className="fl" htmlFor="tpeople">Travellers</label>
          <input id="tpeople" type="text" value={people} placeholder="Names, separated by commas"
                 onChange={(e) => setPeople(e.target.value)} />
          <p className="hint" style={{ marginTop: 6 }}>Each flight gets a boarding-pass slot per name.</p>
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
            travellers: parseTravellers(people),
          })}>{editing ? "Save" : "Continue"}</button>
        </div>
      </div>
    </Shell>
  );
}

/* ---------- the chain ---------- */

function Chain({ legs, stays, saves, onStay, onLeg, onSaved }: {
  legs: Leg[]; stays: Stay[];
  onStay: (s: Stay) => void; onLeg: (key: string) => void;
  saves: SavedPlace[];
  onSaved: (place: string) => void;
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
            <SavedLink place={s.placeName} saves={saves} onOpen={() => onSaved(s.placeName)} />
            {after && legNode(after)}
          </div>
        );
      })}
    </div>
  );
}

/**
 * The place's saved list, on the trip's own spine — where you add in bulk
 * before you leave, when there is no "today" to reach it from.
 */
function SavedLink({ place, saves, onOpen }: {
  place: string; saves: SavedPlace[]; onOpen: () => void;
}) {
  const { toGo, been } = groupSaves(saves, place);
  const total = toGo.length + been.length;
  // Quiet when empty: this sits under every stay, and six shouted prompts
  // would drown the spine it hangs off.
  return (
    <button className={`saved-link${total ? " has" : ""}`} onClick={onOpen}>
      {total === 0 ? "+ Save a place" : toGoLine(toGo.length, been.length)}
      {total > 0 && <span className="sub">{saveSummary(toGo.length ? toGo : been)}</span>}
    </button>
  );
}

/* ---------- add / edit a stay ---------- */

function StayForm({ draft, setDraft, editing, onCancel, onDelete, onSave }: {
  draft: Draft; setDraft: (d: Draft | ((p: Draft | null) => Draft | null)) => void;
  editing: boolean; onCancel: () => void; onDelete: () => void; onSave: () => void;
}) {
  // Delete asks first. It used to sit where Cancel sits when adding, so the
  // same tap that means "never mind" meant "lose this stay" — and losing a
  // stay takes its day out of the trip and shifts every day after it.
  const [confirming, setConfirming] = useState(false);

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
          <button className="ghost" onClick={onCancel}>Cancel</button>
          <button className="fill" disabled={!canSave} onClick={onSave}>{editing ? "Save" : "Add"}</button>
        </div>

        {editing && (
          confirming ? (
            <div className="confirm">
              <p className="hint">
                Delete {draft.placeName || "this stay"}? The {nightsIn(draft.arriveDate, draft.departDate) === 1
                  ? "day" : "days"} you're there {nightsIn(draft.arriveDate, draft.departDate) === 1
                  ? "goes" : "go"} with it, and any transport booked to or from
                here stops showing.
              </p>
              <div className="btnrow">
                <button className="ghost" onClick={() => setConfirming(false)}>Keep it</button>
                <button className="ghost danger" onClick={onDelete}>Delete it</button>
              </div>
            </div>
          ) : (
            <button className="linkish" onClick={() => setConfirming(true)}>Delete this stay</button>
          )
        )}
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
        const res = await placesPost("autocomplete", {
          query, bias: draft.placeName,
          biasLat: draft.placeLat, biasLng: draft.placeLng,
          sessionToken: session.current,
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
      const res = await placesPost("details", { placeId: s.placeId, localLanguage: "th" });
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

function LegForm({ leg, onlyHopId, onChange, onDone }: {
  leg: Leg;
  /** Edit this one hop, opened from its ticket screen. */
  onlyHopId?: string;
  onChange: (hops: Hop[]) => void;
  onDone: () => void;
}) {
  const hops = leg.hops.length ? leg.hops : [newHop()];
  const shown = onlyHopId ? hops.filter((h) => h.id === onlyHopId) : hops;

  const patch = (id: string, p: Partial<Hop>) =>
    onChange(hops.map((h) => (h.id === id ? { ...h, ...p } : h)));

  /** One labelled text input bound to a hop field. */
  const field = (hop: Hop, key: keyof Hop, label: string, opts: {
    type?: string; placeholder?: string; upper?: boolean; inputMode?: "tel" | "url";
  } = {}) => (
    <div className="fld">
      <label className="fl" htmlFor={`${key}-${hop.id}`}>{label}</label>
      <input id={`${key}-${hop.id}`} type={opts.type ?? "text"} value={(hop[key] as string | undefined) ?? ""}
             placeholder={opts.placeholder} inputMode={opts.inputMode}
             autoCapitalize={opts.upper ? "characters" : undefined} spellCheck={opts.upper ? false : undefined}
             onChange={(e) => patch(hop.id, { [key]: opts.upper ? e.target.value.toUpperCase() : e.target.value })} />
    </div>
  );

  return (
    <Shell step="TRANSPORT">
      <div className="pane">
        <h1 className="ask">{leg.fromPlace} → {leg.toPlace}</h1>
        {!onlyHopId && (
          <p className="hint">
            Add a leg for each part of the journey — a ferry then a taxi is two legs.
          </p>
        )}

        {shown.map((hop) => {
          const i = hops.indexOf(hop);
          const L = hop.mode ? HOP_LABELS[hop.mode] : null;
          const flight = hop.mode === "Flight";
          return (
            <div className="hop" key={hop.id}>
              <div className="hop-head">
                <span className="hop-n">Leg {i + 1}</span>
                {!onlyHopId && hops.length > 1 && (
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

              {L && (
                <>
                  <div className="two">
                    {field(hop, "carrier", L.carrier)}
                    {field(hop, "reference", L.reference)}
                  </div>
                  {field(hop, "bookingRef", L.bookingRef, { upper: true })}

                  <div className="two">
                    {field(hop, "fromPoint", L.from)}
                    {field(hop, "toPoint", L.to)}
                  </div>
                  {flight && (
                    <div className="two">
                      {field(hop, "fromTerminal", "Terminal")}
                      {field(hop, "toTerminal", "Arrival terminal")}
                    </div>
                  )}

                  <div className="two">
                    {field(hop, "departTime", "Departs", { type: "time" })}
                    {field(hop, "arriveTime", "Arrives", { type: "time" })}
                  </div>

                  {flight ? (
                    <>
                      <div className="two">
                        {field(hop, "seat", "Seats", { placeholder: "12A, 12B" })}
                        {field(hop, "gate", "Gate", { placeholder: "on the day" })}
                      </div>
                      {field(hop, "baggage", "Baggage", { placeholder: "20 kg checked, 7 kg cabin" })}
                      {field(hop, "manageUrl", "Check-in link", { type: "url", inputMode: "url", placeholder: "the airline's manage-booking page" })}
                    </>
                  ) : (
                    <div className="two">
                      {field(hop, "operatorPhone", "Operator phone", { type: "tel", inputMode: "tel" })}
                      {field(hop, "manageUrl", "Booking link", { type: "url", inputMode: "url" })}
                    </div>
                  )}

                  <div className="fld">
                    <label className="fl" htmlFor={`notes-${hop.id}`}>Notes</label>
                    <textarea id={`notes-${hop.id}`} rows={2} value={hop.notes ?? ""}
                              placeholder="Where to meet, what to show, anything the ticket doesn't say"
                              onChange={(e) => patch(hop.id, { notes: e.target.value })} />
                  </div>
                </>
              )}
            </div>
          );
        })}

        {!onlyHopId && (
          <button className="ghost" onClick={() => onChange([...hops, newHop()])}>+ Add another leg</button>
        )}

        <div className="btnrow">
          <button className="fill" onClick={onDone}>Done</button>
        </div>
      </div>
    </Shell>
  );
}
