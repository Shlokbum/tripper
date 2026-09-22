"use client";

// Adding or editing a saved place — design/system AddSaved.
//
// Capture is the step this kind of tool dies on. One field to start: type, and
// Maps suggests places near this place. Nothing is ever blocked on a lookup —
// the last suggestion always saves what you typed as a plain name.

import { useEffect, useRef, useState } from "react";
import { newId } from "@/lib/store";
import { SAVE_CATEGORIES, type PlaceResult, type SaveCategory, type SavedPlace } from "@/lib/types";
import { Icon, type IconName } from "./Icons";

interface Suggestion { placeId: string; name: string; secondary: string }

export default function SaveForm({ place, placeLat, placeLng, tripId, existing, onCancel, onSave, onDelete }: {
  place: string;
  placeLat?: number;
  placeLng?: number;
  tripId: string;
  existing?: SavedPlace;
  onCancel: () => void;
  onSave: (s: SavedPlace) => void;
  onDelete?: (s: SavedPlace) => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [chosen, setChosen] = useState<Partial<SavedPlace>>(existing ?? {});
  const [category, setCategory] = useState<SaveCategory | undefined>(existing?.category);
  const [note, setNote] = useState(existing?.note ?? "");
  const [hits, setHits] = useState<Suggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const session = useRef<string>(newId());

  const picked = Boolean(chosen.placeId || chosen.lat != null);

  // Debounced: one request per pause in typing. A place already picked stops
  // the search — `picked`, not a name comparison, which is always true while
  // typing and would suppress the search entirely.
  useEffect(() => {
    if (picked) { setHits([]); return; }
    if (name.trim().length < 3) { setHits([]); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/places/autocomplete", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: name, bias: place, biasLat: placeLat, biasLng: placeLng,
            sessionToken: session.current,
          }),
        });
        const data = await res.json();
        setHits(data.suggestions ?? []);
      } catch { setHits([]); }
    }, 350);
    return () => clearTimeout(t);
  }, [name, picked, place, placeLat, placeLng]);

  const choose = async (s: Suggestion) => {
    setBusy(true); setHits([]);
    setName(s.name);
    setChosen({ name: s.name, placeId: s.placeId, addressLatin: s.secondary });
    try {
      const res = await fetch("/api/places/details", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: s.placeId }),
      });
      const data = await res.json();
      const p: PlaceResult | undefined = data.place;
      if (p) {
        setName(p.name || s.name);
        setChosen({ name: p.name || s.name, placeId: p.placeId, addressLatin: p.addressLatin, lat: p.lat, lng: p.lng });
      }
    } catch { /* keep the name; a save without an address is still a save */ }
    session.current = newId();
    setBusy(false);
  };

  /** Keep the typed text, drop the location: an idea with nowhere attached. */
  const keepAsName = () => { setChosen({ name: name.trim() }); setHits([]); };

  const clearPlace = () => { setChosen({}); setHits([]); };

  const submit = () => {
    const clean = name.trim();
    if (!clean) return;
    onSave({
      id: existing?.id ?? newId(),
      tripId,
      area: existing?.area ?? place,
      name: clean,
      category,
      note: note.trim() || undefined,
      placeId: chosen.placeId,
      addressLatin: chosen.addressLatin,
      lat: chosen.lat,
      lng: chosen.lng,
      visitedAt: existing?.visitedAt,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div className="tp-root save-form">
      <div className="tp-head">
        <button type="button" className="tp-back" aria-label="Back" onClick={onCancel}>
          <Icon name="prev" size={20} />
        </button>
        <span className="tp-lines">
          <span className="tp-head-title">{existing ? "Edit" : `Add to ${place}`}</span>
        </span>
      </div>

      <div className="tp-screen">
        <div className="tp-form">
          <div className="tp-field">
            <span className="tp-label">What is it?</span>
            {picked ? (
              <div className="tp-found">
                <span className="tp-well"><Icon name="map" /></span>
                <span className="tp-lines">
                  <span className="tp-item">{name}</span>
                  {chosen.addressLatin && <span className="tp-meta">{chosen.addressLatin}</span>}
                </span>
                <button type="button" className="tp-act" onClick={clearPlace}>Change</button>
              </div>
            ) : (
              <>
                <div className="tp-search">
                  <Icon name="search" />
                  <input className="tp-input" type="text" autoComplete="off" value={name}
                         aria-label="Search for a place"
                         placeholder={`Search in ${place}, or type a name`}
                         onChange={(e) => setName(e.target.value)} />
                </div>
                {busy && <p className="tp-meta">Looking up the address…</p>}
                {(hits.length > 0 || name.trim().length >= 3) && !busy && (
                  <div className="tp-results">
                    {hits.map((s) => (
                      <button key={s.placeId} type="button" className="tp-result" onClick={() => choose(s)}>
                        <span className="tp-item">{s.name}</span>
                        <span className="tp-meta">{s.secondary}</span>
                      </button>
                    ))}
                    <button type="button" className="tp-result" onClick={keepAsName}>
                      <span className="tp-item">Save “{name.trim()}” as a name</span>
                      <span className="tp-meta">No location — it shows without a Map button</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="tp-field">
            <span className="tp-label">Category</span>
            <div className="tp-picker">
              {SAVE_CATEGORIES.map((c) => (
                <button key={c.key} type="button" className="tp-pick"
                        aria-pressed={category === c.key}
                        onClick={() => setCategory(category === c.key ? undefined : c.key)}>
                  <Icon name={c.key as IconName} size={20} />{c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="tp-field">
            <span className="tp-label">Note</span>
            <textarea className="tp-input" aria-label="Note" value={note}
                      placeholder="Which dish, which plan, who told you"
                      onChange={(e) => setNote(e.target.value)} />
          </div>

          <button type="button" className="tp-primary" disabled={!name.trim()} onClick={submit}>
            {existing ? "Save changes" : `Save to ${place}`}
          </button>

          {existing && onDelete && (
            confirming ? (
              <div className="tp-save-acts">
                <button type="button" className="tp-act" onClick={() => setConfirming(false)}>Keep it</button>
                <button type="button" className="tp-act danger" onClick={() => onDelete(existing)}>Remove</button>
              </div>
            ) : (
              <button type="button" className="linkish" onClick={() => setConfirming(true)}>Remove this place</button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
