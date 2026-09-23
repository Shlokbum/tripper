"use client";

// Every document on the trip, by when you'll need it — design/system Documents.
//
// The first group is the immigration desk: the one screen you'll open with an
// officer waiting and, likely, no signal. It stores nothing of its own — the
// onward ticket is the flight home's e-ticket, the first night is the first
// stay's booking — so adding one here puts it where it belongs.

import { useRef, useState } from "react";
import type { Leg } from "@/lib/chain";
import { dayName, formatShort } from "@/lib/dates";
import { immigration, staySlots, travelRows, tripSlots, type Slot, type Target } from "@/lib/docs";
import type { DocKind, Stay, Trip, TripDoc } from "@/lib/types";
import { Icon, MODE_ICON, type IconName } from "./Icons";

/** The kind is the icon, filled or empty — a column of empty slots still says what each is. */
const ICON: Record<DocKind, IconName> = {
  passport: "passport", visa: "passport", arrival: "arrival", insurance: "insurance",
  licence: "licence", booking: "bed", other: "file",
  eticket: "flight", boarding: "flight", ticket: "file",
};

export default function Documents({ trip, stays, legs, docs, onBack, onAdd, onView, onOpenHop, onOpenLeg }: {
  trip: Trip | null;
  stays: Stay[];
  legs: Leg[];
  docs: TripDoc[];
  onBack: () => void;
  onAdd: (target: Target, file: File) => Promise<void>;
  onView: (doc: TripDoc, title: string) => void;
  onOpenHop: (hopId: string) => void;
  onOpenLeg: (key: string) => void;
}) {
  const desk = immigration(trip, stays, legs, docs);
  const road = tripSlots(trip, docs);
  const beds = staySlots(stays, docs);
  const travel = travelRows(legs, docs);
  const span = trip ? `${formatShort(trip.startDate)} – ${formatShort(trip.endDate)}` : "";
  const when = desk.date ? `${dayName(desk.date)} ${formatShort(desk.date)}` : "";

  const row = (s: Slot) => (
    <SlotRow key={s.key} slot={s} onAdd={onAdd} onView={onView} onOpenLeg={onOpenLeg} />
  );

  return (
    <div className="tp-root documents">
      <div className="tp-head">
        <button type="button" className="tp-back" aria-label="Back" onClick={onBack}>
          <Icon name="prev" size={20} />
        </button>
        <span className="tp-lines">
          <span className="tp-head-title">Documents</span>
          {trip && <span className="tp-meta">{[trip.name, span].filter(Boolean).join(" · ")}</span>}
        </span>
      </div>

      <div className="tp-screen">
        <div className="tp-desk">
          <div className="tp-label-row">
            <span className="tp-label">At immigration</span>
            <span className="tp-count">{[desk.place, when].filter(Boolean).join(" · ")}</span>
          </div>
          {desk.slots.map(row)}
        </div>

        <div className="tp-label-row"><span className="tp-label">For the road</span></div>
        <div className="tp-docs">
          {road.map(row)}
          <SomethingElse onAdd={onAdd} />
        </div>

        {beds.length > 0 && (
          <>
            <div className="tp-label-row">
              <span className="tp-label">Stays</span>
              <span className="tp-count">{stays.length}</span>
            </div>
            <div className="tp-docs">{beds.map(row)}</div>
          </>
        )}

        {travel.length > 0 && (
          <>
            <div className="tp-label-row"><span className="tp-label">Travel</span></div>
            <div className="tp-docs">
              <p className="tp-meta" style={{ margin: 0 }}>Added on each hop&rsquo;s own screen.</p>
              {travel.map((t) => (
                <button key={t.hopId} type="button" className="tp-stub" onClick={() => onOpenHop(t.hopId)}>
                  <span className="tp-well"><Icon name={t.mode ? MODE_ICON[t.mode] : "file"} /></span>
                  <span className="tp-lines">
                    <span className="tp-item">{t.title}</span>
                    <span className="tp-meta">{t.meta}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Filled opens the file. Empty picks one. Empty with nowhere to attach it yet says what to add first. */
function SlotRow({ slot, onAdd, onView, onOpenLeg }: {
  slot: Slot;
  onAdd: (target: Target, file: File) => Promise<void>;
  onView: (doc: TripDoc, title: string) => void;
  onOpenLeg: (key: string) => void;
}) {
  const icon = ICON[slot.kind];

  if (slot.doc) {
    // The name of the document, never its file name: IMG_2031.jpg tells you
    // nothing. A detail stays where it means something — a route, a hotel.
    return (
      <button type="button" className="tp-stub" onClick={() => onView(slot.doc!, slot.title)}>
        <span className="tp-well"><Icon name={icon} /></span>
        <span className="tp-lines">
          <span className="tp-item">{slot.title}</span>
          {slot.detail && <span className="tp-meta">{slot.detail}</span>}
        </span>
        <span className="tp-chip brand">View</span>
      </button>
    );
  }

  if (slot.target) {
    return <Picker icon={icon} title={slot.title} hint={slot.hint} onFile={(f) => onAdd(slot.target!, f)} />;
  }

  return (
    <button type="button" className="tp-prompt" disabled={!slot.leg}
            onClick={() => slot.leg && onOpenLeg(slot.leg)}>
      <span className="tp-well"><Icon name={icon} /></span>
      <span className="tp-lines"><span className="tp-item">{slot.title}</span><span className="tp-meta">{slot.hint}</span></span>
    </button>
  );
}

/** An empty slot that opens the phone's file picker. Says so plainly if the upload fails. */
function Picker({ icon, title, hint, onFile, disabled }: {
  icon: IconName; title: string; hint: string; onFile: (f: File) => Promise<void>; disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="tp-prompt" disabled={busy || disabled}
              onClick={() => input.current?.click()}>
        <span className="tp-well"><Icon name={icon} /></span>
        <span className="tp-lines">
          <span className="tp-item">{title}</span>
          <span className="tp-meta">{busy ? "Uploading…" : error || hint}</span>
        </span>
      </button>
      <input ref={input} type="file" accept="application/pdf,image/*" hidden
             onChange={async (e) => {
               const file = e.target.files?.[0];
               e.target.value = "";
               if (!file) return;
               setBusy(true); setError("");
               try { await onFile(file); }
               catch (err) { setError(err instanceof Error ? err.message : "Upload failed"); }
               finally { setBusy(false); }
             }} />
    </>
  );
}

/** Anything else: named first, so it reads "Scooter rental agreement", not IMG_2031. */
function SomethingElse({ onAdd }: { onAdd: (target: Target, file: File) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");

  if (!open) {
    return (
      <button type="button" className="tp-prompt" onClick={() => setOpen(true)}>
        <span className="tp-well"><Icon name="add" /></span>
        <span className="tp-lines">
          <span className="tp-item">Something else</span>
          <span className="tp-meta">Name it, then choose the file</span>
        </span>
      </button>
    );
  }

  const name = label.trim();
  return (
    <div className="tp-add-doc">
      <input className="tp-input" type="text" autoFocus value={label} aria-label="What is it?"
             placeholder="What is it? A rental agreement, a visa…"
             onChange={(e) => setLabel(e.target.value)} />
      <Picker icon="file" title={name ? `Choose the file for “${name}”` : "Name it first"}
              hint="PDF or a photo" disabled={!name}
              onFile={async (f) => {
                await onAdd({ kind: "other", label: name }, f);
                setLabel(""); setOpen(false);
              }} />
    </div>
  );
}
