"use client";

// Everything saved for one place — design/system SavedScreen and SavedPlace.
//
// A save belongs to a place, so this screen is the same whichever day you
// reached it from. Rows open in place rather than pushing another screen:
// a note and two buttons don't deserve a journey.
//
// List | Map switches the view, not the screen: back leaves the place either
// way, and the chips filter both. Share sends what the chips leave on screen.

import { useState, type CSSProperties } from "react";
import {
  applyFilter, filterChips, groupSaves, hasLocation, saveMeta, type SaveFilter,
} from "@/lib/saves";
import { hasPoint, type Point } from "@/lib/map";
import { listShareText, saveShareText } from "@/lib/share";
import type { Destination } from "@/lib/rides";
import { sceneFor, type Shape } from "@/lib/scenes";
import { SAVE_CATEGORY_LABEL, type SavedPlace } from "@/lib/types";
import { HoursLine, useMinute } from "./Hours";
import { Icon, type IconName } from "./Icons";
import SavedMap, { type Hotel } from "./SavedMap";
import { ShareButton } from "./Share";

export default function SavedScreen({ place, meta, when, hotel, center, timezone, saves, startOn = "list", onBack, onAdd, onEdit, onToggle, onGo }: {
  place: string;
  /** "1–4 Oct · 3 nights · Riva Surya" — where this place sits in the trip. */
  meta?: string;
  /** Just the dates, for a shared list: "1 Oct–3 Oct". */
  when?: string;
  /** Where you sleep here, when it has a location: a pin, and "1.1 km from" on the card. */
  hotel?: Hotel | null;
  /** The place itself, for a map with nothing on it yet. */
  center?: Point;
  /** The trip's: opening hours are read on the place's own clock. */
  timezone: string;
  saves: SavedPlace[];
  /** Which view it opens on. The list, unless the demo's guide asked for the map. */
  startOn?: "list" | "map";
  onBack: () => void;
  onAdd: () => void;
  onEdit: (s: SavedPlace) => void;
  onToggle: (s: SavedPlace) => void;
  /** Opens the Go sheet: Maps, or the country's ride apps. */
  onGo: (d: Destination) => void;
}) {
  const now = useMinute();
  const groups = groupSaves(saves, place);
  const chips = filterChips([...groups.toGo, ...groups.been]);
  const [chosen, setChosen] = useState<SaveFilter | null>(null);
  // A chip whose last save was retagged or removed filters nothing: show all.
  const filter = chips.some((c) => c.key === chosen) ? chosen : null;
  const toGo = applyFilter(groups.toGo, filter);
  const been = applyFilter(groups.been, filter);
  const pick = (k: SaveFilter | null) => setChosen((cur) => (k === null || cur === k ? null : k));
  const [open, setOpen] = useState<string | null>(null);
  const toggleOpen = (id: string) => setOpen((cur) => (cur === id ? null : id));
  const [view, setView] = useState<"list" | "map">(startOn);
  const everything = [...groups.toGo, ...groups.been];
  // No key, no map: the switch only appears once the deploy has one.
  const mappable = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY) && Boolean(center)
    && (Boolean(hotel) || everything.some(hasPoint));
  const onMap = mappable && view === "map";
  const shown = [...toGo, ...been];
  const shareList = () => listShareText({
    place, when, saves: shown, filter: chips.find((c) => c.key === filter)?.label,
  });

  return (
    <div className={`tp-root saved-screen${onMap ? " on-map" : ""}`}>
      <div className="tp-head">
        <button type="button" className="tp-back" aria-label="Back" onClick={onBack}>
          <Icon name="prev" size={20} />
        </button>
        <span className="tp-lines">
          <span className="tp-head-title">{place}</span>
          {meta && <span className="tp-meta">{meta}</span>}
        </span>
        {mappable && (
          <div className="tp-seg" role="group" aria-label="View">
            <button type="button" aria-pressed={!onMap} onClick={() => setView("list")}>
              <Icon name="list" size={16} />List
            </button>
            <button type="button" aria-pressed={onMap} onClick={() => setView("map")}>
              <Icon name="map" size={16} />Map
            </button>
          </div>
        )}
        {/* Adding lives up here, so a long list never stands between you and it. */}
        {saves.length > 0 && (
          <button type="button" className="tp-head-add" aria-label="Add a place" onClick={onAdd}>
            <Icon name="add" size={20} />
          </button>
        )}
      </div>

      {!onMap && <SceneBand place={place} />}

      <div className="tp-screen">
        {everything.length > 0 && (
          <div className="tp-listbar">
            <ShareButton className="tp-share" text={shareList} label="Share this list" />
            {chips.length > 0 && (
              <div className="tp-filters" role="group" aria-label="Show only">
                <button type="button" className="tp-filter" aria-pressed={filter === null} onClick={() => pick(null)}>
                  All <b>{groups.toGo.length + groups.been.length}</b>
                </button>
                {chips.map((c) => (
                  <button key={c.key} type="button" className="tp-filter" aria-pressed={filter === c.key}
                          onClick={() => pick(c.key)}>
                    <Icon name={c.key === "other" ? "saved" : c.key} size={16} />
                    {c.label} <b>{c.count}</b>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!onMap && toGo.length > 0 && (
          <>
            <div className="tp-label-row">
              <span className="tp-label">To go</span>
              <span className="tp-count">{toGo.length}</span>
            </div>
            <div className="tp-saves">
              {toGo.map((s) => (
                <SaveRow key={s.id} save={s} open={open === s.id} timezone={timezone} now={now}
                         onOpen={() => toggleOpen(s.id)} onEdit={() => onEdit(s)}
                         onToggle={() => onToggle(s)} onGo={onGo} />
              ))}
            </div>
          </>
        )}

        {!onMap && saves.length === 0 && <button type="button" className="tp-prompt" onClick={onAdd}>
          <span className="tp-well"><Icon name="add" /></span>
          <span className="tp-lines">
            <span className="tp-item">{`Somewhere you want to go in ${place}?`}</span>
            <span className="tp-meta">Search Maps, or just type a name</span>
          </span>
        </button>}

        {!onMap && been.length > 0 && (
          <>
            <div className="tp-rule" aria-hidden="true" />
            <div className="tp-label-row">
              <span className="tp-label">Been there</span>
              <span className="tp-count">{been.length}</span>
            </div>
            <div className="tp-saves">
              {been.map((s) => (
                <SaveRow key={s.id} save={s} open={open === s.id} timezone={timezone} now={now}
                         onOpen={() => toggleOpen(s.id)} onEdit={() => onEdit(s)}
                         onToggle={() => onToggle(s)} onGo={onGo} />
              ))}
            </div>
          </>
        )}
      </div>

      {onMap && center && (
        <SavedMap saves={shown} hotel={hotel ?? null} center={center}
                  unmapped={shown.filter((s) => !hasPoint(s)).length} timezone={timezone}
                  onGo={onGo} onToggle={onToggle} />
      )}
    </div>
  );
}

/* ---------- the scene, as a strip ---------- */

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

/** A window onto the place's own poster: no name, the header already said it. */
function SceneBand({ place }: { place: string }) {
  const scene = sceneFor(place);
  return (
    <div className="tp-band" aria-hidden="true">
      <div className={`tp-poster ${scene.palette}`}>
        {scene.shapes.filter(isFullWidth).map((s, i) => (
          <div key={`w${i}`} className={`s s-${s.role}`}
               style={{ ...shapeStyle(s), left: 0, right: 0, width: undefined }} />
        ))}
        <div className="scene">
          {scene.shapes.filter((s) => !isFullWidth(s)).map((s, i) => (
            <div key={i} className={`s s-${s.role}`} style={shapeStyle(s)} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- one saved place ---------- */

export function SaveRow({ save, open, timezone, now, onOpen, onEdit, onToggle, onGo }: {
  save: SavedPlace; open: boolean; timezone: string; now: Date;
  onOpen: () => void; onEdit: () => void;
  onToggle: () => void; onGo: (d: Destination) => void;
}) {
  const been = Boolean(save.visitedAt);
  const icon: IconName = been ? "tick" : ((save.category ?? "saved") as IconName);
  const meta = open ? "" : saveMeta(save, (c) => SAVE_CATEGORY_LABEL[c as keyof typeof SAVE_CATEGORY_LABEL]);
  const mapped = hasLocation(save);

  return (
    <div className={`tp-save${been ? " been" : ""}${open ? " open" : ""}`}>
      <button type="button" className="tp-save-hit" onClick={onOpen}
              aria-expanded={open} aria-label={save.name} />
      <div className="tp-save-top">
        <span className="tp-well"><Icon name={icon} /></span>
        <span className="tp-lines">
          <span className="tp-item">{save.name}</span>
          {!been && <HoursLine hours={save.hours} timezone={timezone} now={now} />}
          {meta && <span className="tp-meta">{meta}</span>}
        </span>
        {mapped && (
          <button type="button" className="tp-act" aria-label={`Getting to ${save.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onGo({ name: save.name, lat: save.lat, lng: save.lng,
                           placeId: save.placeId, address: save.addressLatin });
                  }}>
            <Icon name="map" size={18} />
          </button>
        )}
      </div>
      {open && (
        <div className="tp-save-more">
          {save.note?.trim() && <p className="tp-save-note">{save.note}</p>}
          <div className="tp-save-acts">
            <button type="button" className="tp-act" onClick={onToggle}>
              <Icon name="tick" size={17} />{been ? "Not yet" : "Been there"}
            </button>
            <ShareButton className="tp-act" text={() => saveShareText(save)}
                         label={`Share ${save.name}`} size={17} />
            <button type="button" className="tp-act" onClick={onEdit}>Edit</button>
          </div>
        </div>
      )}
    </div>
  );
}
