"use client";

// Every document on the trip, by when you'll need it — design/system Documents.
// They sit under the tickets in the Tickets & docs tab, the tab you reach for.
//
// The first group is the desk: check-in and immigration ask for the same set,
// often with someone waiting and no signal. It stores nothing of its own — the
// onward ticket is the flight home's e-ticket, the first night is the first
// stay's booking — so adding one here puts it where it belongs. Show all pages
// through the filled ones without handing the phone back.

import { useRef, useState } from "react";
import type { Leg } from "@/lib/chain";
import { dayName, formatShort } from "@/lib/dates";
import { immigration, showSequence, staySlots, tripSlots, type Shown, type Slot, type Target } from "@/lib/docs";
import type { DocKind, Stay, Trip, TripDoc } from "@/lib/types";
import { Icon, type IconName } from "./Icons";

/** The kind is the icon, filled or empty — a column of empty slots still says what each is. */
const ICON: Record<DocKind, IconName> = {
  passport: "passport", visa: "passport", arrival: "arrival", insurance: "insurance",
  licence: "licence", booking: "bed", other: "file",
  eticket: "flight", boarding: "flight", ticket: "file",
};

export default function DocSections({ trip, stays, legs, docs, onAdd, onView, onOpenLeg, onShowDesk, onShowFood }: {
  trip: Trip | null;
  stays: Stay[];
  legs: Leg[];
  docs: TripDoc[];
  onAdd: (target: Target, file: File) => Promise<void>;
  onView: (doc: TripDoc, title: string) => void;
  onOpenLeg: (key: string) => void;
  /** Show mode: every filled desk document, one after another. */
  onShowDesk: (set: Shown[]) => void;
  /** The food card, on a trip to a country that has one. */
  onShowFood?: () => void;
}) {
  const desk = immigration(trip, stays, legs, docs);
  const road = tripSlots(trip, docs);
  const beds = staySlots(stays, docs);
  const when = desk.date ? `${dayName(desk.date)} ${formatShort(desk.date)}` : "";
  const set = showSequence(desk.slots);

  const row = (s: Slot) => (
    <SlotRow key={s.key} slot={s} onAdd={onAdd} onView={onView} onOpenLeg={onOpenLeg} />
  );

  return (
    <>
      <div className="tp-desk" id="at-the-desk">
        <div className="tp-label-row">
          <span className="tp-label">At the desk</span>
          {set.length > 0 && (
            <button type="button" className="tp-showall" onClick={() => onShowDesk(set)}>
              <Icon name="passport" size={15} />Show all
            </button>
          )}
        </div>
        <span className="tp-count">{["Check-in and immigration", desk.place, when].filter(Boolean).join(" · ")}</span>
        {desk.slots.map(row)}
      </div>

      <div className="tp-label-row"><span className="tp-label">For the road</span></div>
      <div className="tp-docs">
        {road.map(row)}
        {onShowFood && (
          <button type="button" className="tp-stub" onClick={onShowFood}>
            <span className="tp-well"><Icon name="food" /></span>
            <span className="tp-lines">
              <span className="tp-item">Food: no meat</span>
              <span className="tp-meta">In Thai, to show the cook</span>
            </span>
            <span className="tp-chip brand">Show</span>
          </button>
        )}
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
    </>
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
