"use client";

// A place's saves on a map — design/system SavedScreen, the Map view.
//
// Google's map, quietened: no shops or restaurants, the metro drawn in each
// operator's colours by the TransitLayer, your hotel, and a pin per save. A
// tapped pin opens a card with how far it is from the hotel and the nearest
// station — the two facts that decide whether you walk, ride the metro or
// call a car.
//
// One map per app session. Google bills per map created, so the map and its
// element are made once and moved between mounts (see lib/map.ts for the cap).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  MAP_STYLE, NEARBY, formatDistance, hasPoint, metresBetween, nearbySearchUrl, takeMapLoad,
  type Point, type Station,
} from "@/lib/map";
import { placesPost } from "@/lib/placesApi";
import type { Destination } from "@/lib/rides";
import { SAVE_CATEGORY_LABEL, type SavedPlace } from "@/lib/types";
import { toIso } from "@/lib/dates";
import { Icon, type IconName } from "./Icons";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

/* ---------- loading Google, once ---------- */

let loading: Promise<void> | null = null;
let keyRefused = false;

function loadGoogle(key: string): Promise<void> {
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    // Google calls this when the key is refused — wrong site, or the API off.
    w.gm_authFailure = () => { keyRefused = true; window.dispatchEvent(new Event("tripper-map-refused")); };
    w.__tripperMapsReady = async () => {
      try {
        await google.maps.importLibrary("maps");
        await google.maps.importLibrary("core");
        resolve();
      } catch (e) { reject(e); }
    };
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}` +
            `&v=weekly&language=en&loading=async&callback=__tripperMapsReady`;
    s.async = true;
    s.onerror = () => { loading = null; s.remove(); reject(new Error("Google Maps didn't load")); };
    document.head.appendChild(s);
  });
  return loading;
}

interface Shared { el: HTMLDivElement; map: google.maps.Map }
let shared: Shared | null = null;

function storage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

/** The one map, made on first use. Null when today's allowance is spent. */
function theMap(center: Point): Shared | null {
  if (shared) return shared;
  if (!takeMapLoad(storage(), toIso(new Date()))) return null;
  const el = document.createElement("div");
  el.className = "tp-map";
  const map = new google.maps.Map(el, {
    center, zoom: 13,
    styles: MAP_STYLE,
    disableDefaultUI: true,
    clickableIcons: false,
    gestureHandling: "greedy",
    keyboardShortcuts: false,
  });
  new google.maps.TransitLayer().setMap(map);
  shared = { el, map };
  return shared;
}

/* ---------- HTML on the map ---------- */

/** An element pinned to a point. React renders into `el` through a portal. */
function overlay(at: Point, className: string): { el: HTMLDivElement; ov: google.maps.OverlayView } {
  const el = document.createElement("div");
  el.className = className;
  const ov = new google.maps.OverlayView();
  ov.onAdd = () => {
    ov.getPanes()?.overlayMouseTarget.appendChild(el);
    google.maps.OverlayView.preventMapHitsAndGesturesFrom(el);
  };
  ov.draw = () => {
    const p = ov.getProjection()?.fromLatLngToDivPixel(new google.maps.LatLng(at.lat, at.lng));
    if (p) { el.style.left = `${p.x}px`; el.style.top = `${p.y}px`; }
  };
  ov.onRemove = () => el.remove();
  return { el, ov };
}

/* ---------- the nearest station, kept on the phone ---------- */

const STATIONS_KEY = "tripper.stations.v1";
const spot = (p: Point) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;

function keptStations(): Record<string, Station | null> {
  try { return JSON.parse(storage()?.getItem(STATIONS_KEY) ?? "{}") ?? {}; } catch { return {}; }
}

async function nearestStation(p: Point): Promise<Station | null> {
  const kept = keptStations();
  if (spot(p) in kept) return kept[spot(p)];
  const res = await placesPost("station", { lat: p.lat, lng: p.lng });
  if (!res.ok) throw new Error(`station lookup ${res.status}`);
  const data = (await res.json()) as { configured?: boolean; station?: Station | null; error?: string };
  if (!data.configured || data.error) throw new Error(data.error ?? "no Places key");
  const station = data.station ?? null;
  try { storage()?.setItem(STATIONS_KEY, JSON.stringify({ ...keptStations(), [spot(p)]: station })); } catch { /* next time */ }
  return station;
}

/* ---------- the view ---------- */

type Status = "loading" | "ready" | "resting" | "refused" | "failed" | "nokey";

export interface Hotel { name: string; lat: number; lng: number }

export default function SavedMap({ saves, hotel, center, unmapped, onGo, onToggle }: {
  /** The saves the chips let through. Those without coordinates are counted, not pinned. */
  saves: SavedPlace[];
  hotel: Hotel | null;
  /** Where to look before there's anything to fit: the place itself. */
  center: Point;
  /** How many of the shown saves have no location. */
  unmapped: number;
  onGo: (d: Destination) => void;
  onToggle: (s: SavedPlace) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const start = useRef(center);
  const [status, setStatus] = useState<Status>(KEY ? "loading" : "nokey");
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [zoom, setZoom] = useState(13);
  const [you, setYou] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);

  // Load Google and borrow the one map for as long as this view is up.
  useEffect(() => {
    if (!KEY) return;
    let gone = false;
    const refused = () => setStatus("refused");
    window.addEventListener("tripper-map-refused", refused);
    loadGoogle(KEY).then(() => {
      if (gone) return;
      if (keyRefused) { setStatus("refused"); return; }
      const s = theMap(start.current);
      if (!s) { setStatus("resting"); return; }
      box.current?.appendChild(s.el);
      setMap(s.map);
      setStatus("ready");
    }).catch(() => { if (!gone) setStatus("failed"); });
    return () => {
      gone = true;
      window.removeEventListener("tripper-map-refused", refused);
      shared?.el.remove();
    };
  }, []);

  // Tapping the map, not a pin, puts the card away.
  useEffect(() => {
    if (!map) return;
    const a = map.addListener("click", () => setChosen(null));
    const b = map.addListener("zoom_changed", () => setZoom(map.getZoom() ?? 13));
    setZoom(map.getZoom() ?? 13);
    return () => { a.remove(); b.remove(); };
  }, [map]);

  const pinned = useMemo(() => saves.filter(hasPoint), [saves]);
  const shownKey = pinned.map((s) => s.id).join(",");

  // Frame everything shown, and the hotel, whenever what's shown changes.
  useEffect(() => {
    if (!map) return;
    const pts: Point[] = [...pinned, ...(hotel ? [hotel] : [])];
    if (pts.length === 0) { map.setCenter(center); map.setZoom(13); return; }
    if (pts.length === 1) { map.setCenter(pts[0]); map.setZoom(15); return; }
    const b = new google.maps.LatLngBounds();
    for (const p of pts) b.extend(p);
    map.fitBounds(b, { top: 64, right: 48, bottom: 96, left: 48 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, shownKey, hotel?.lat, hotel?.lng]);

  // A chosen pin that the chips have since hidden has nothing to show.
  const chosenSave = pinned.find((s) => s.id === chosen) ?? null;

  // One overlay per pin; React draws into each through a portal.
  const [spots, setSpots] = useState<{ id: string; el: HTMLDivElement }[]>([]);
  useEffect(() => {
    if (!map) return;
    const made = [
      ...(hotel ? [{ id: "hotel", ...overlay(hotel, "tp-pin hotel") }] : []),
      ...pinned.map((s) => ({ id: s.id, ...overlay(s, "tp-pin") })),
    ];
    for (const m of made) m.ov.setMap(map);
    setSpots(made.map(({ id, el }) => ({ id, el })));
    return () => { for (const m of made) m.ov.setMap(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, shownKey, hotel?.lat, hotel?.lng]);

  const [youEl, setYouEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!map || !you) { setYouEl(null); return; }
    const m = overlay(you, "tp-you");
    m.ov.setMap(map);
    setYouEl(m.el);
    return () => m.ov.setMap(null);
  }, [map, you]);

  const locate = useCallback(() => {
    if (you) { setYou(null); return; }
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setYou(p);
        setLocating(false);
        map?.panTo(p);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, [map, you]);

  const labels = zoom >= 15;
  const byId = new Map(pinned.map((s) => [s.id, s]));

  return (
    <div className="tp-mapview">
      <div ref={box} className="tp-map" />

      {status !== "ready" && <Quiet status={status} />}

      {status === "ready" && spots.map(({ id, el }) => {
        if (id === "hotel" && hotel) {
          return createPortal(
            <button type="button" aria-label={`Your hotel, ${hotel.name}`} tabIndex={-1}>
              <Icon name="bed" size={18} />
              <span className="tp-pin-label">{hotel.name}</span>
            </button>, el, id);
        }
        const s = byId.get(id);
        if (!s) return null;
        const been = Boolean(s.visitedAt);
        const on = s.id === chosen;
        el.className = `tp-pin${been ? " been" : ""}${on ? " on" : ""}`;
        return createPortal(
          <button type="button" aria-label={s.name} aria-pressed={on}
                  onClick={() => setChosen((c) => (c === s.id ? null : s.id))}>
            <Icon name={been ? "tick" : ((s.category ?? "saved") as IconName)} size={on ? 22 : 17} />
            {(labels || on) && <span className="tp-pin-label">{s.name}</span>}
          </button>, el, id);
      })}

      {status === "ready" && !chosenSave && unmapped > 0 && (
        <div className="tp-map-note">
          <span>{unmapped === 1 ? "1 more has no location — it’s in the list" : `${unmapped} more have no location — they’re in the list`}</span>
        </div>
      )}

      {status === "ready" && !chosenSave && (
        <div className="tp-map-foot">
          <div className="tp-nearby" role="group" aria-label="Find nearby in Google Maps">
            {NEARBY.map((n) => (
              <a key={n} href={nearbySearchUrl(n)} target="_blank" rel="noreferrer">
                <Icon name="search" size={15} />{n}
              </a>
            ))}
          </div>
          <button type="button" className="tp-locate" aria-label="Show where I am"
                  aria-pressed={Boolean(you)} aria-busy={locating} onClick={locate}>
            <Icon name="locate" size={20} />
          </button>
        </div>
      )}

      {chosenSave && (
        <MapCard save={chosenSave} hotel={hotel} onGo={onGo} onToggle={onToggle} />
      )}
    </div>
  );
}

function Quiet({ status }: { status: Status }) {
  const line: Record<Status, string> = {
    loading: "Loading the map…",
    ready: "",
    resting: "The map has had its day — it’s back tomorrow. The list has everything.",
    refused: "Google turned the map key down. Check it’s allowed on this site.",
    failed: "The map needs signal. The list has everything.",
    nokey: "No map key yet. Add NEXT_PUBLIC_GOOGLE_MAPS_KEY to .env.local.",
  };
  return <div className="tp-map-quiet"><span className="tp-meta">{line[status]}</span></div>;
}

/* ---------- a tapped pin ---------- */

function MapCard({ save, hotel, onGo, onToggle }: {
  save: SavedPlace & Point; hotel: Hotel | null;
  onGo: (d: Destination) => void; onToggle: (s: SavedPlace) => void;
}) {
  const been = Boolean(save.visitedAt);
  const [station, setStation] = useState<Station | null | undefined>(undefined);

  useEffect(() => {
    let gone = false;
    setStation(undefined);
    nearestStation(save)
      .then((s) => { if (!gone) setStation(s); })
      .catch(() => { if (!gone) setStation(null); });
    return () => { gone = true; };
  }, [save.lat, save.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const what = [
    save.category && SAVE_CATEGORY_LABEL[save.category],
    hotel && `${formatDistance(metresBetween(hotel, save))} from ${hotel.name}`,
  ].filter(Boolean).join(" · ");

  return (
    <div className="tp-mapcard">
      <div className="tp-grab" aria-hidden="true" />
      <div className="tp-mapcard-top">
        <span className="tp-well"><Icon name={been ? "tick" : ((save.category ?? "saved") as IconName)} /></span>
        <span className="tp-lines">
          <span className="tp-mapcard-name">{save.name}</span>
          {what && <span className="tp-meta">{what}</span>}
        </span>
      </div>
      {station && (
        <div className="tp-station">
          <b><Icon name="train" size={15} />{station.name}</b>
          nearest station · {formatDistance(metresBetween(save, station))}
        </div>
      )}
      {save.note?.trim() && <p className="tp-save-note">{save.note}</p>}
      <div className="tp-mapcard-acts">
        <button type="button" className="tp-act primary"
                onClick={() => onGo({ name: save.name, lat: save.lat, lng: save.lng,
                                      placeId: save.placeId, address: save.addressLatin })}>
          <Icon name="map" size={18} />Map
        </button>
        <button type="button" className="tp-act" onClick={() => onToggle(save)}>
          <Icon name="tick" size={18} />{been ? "Not yet" : "Been there"}
        </button>
      </div>
    </div>
  );
}
