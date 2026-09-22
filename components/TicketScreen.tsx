"use client";

// One hop on a screen of its own — design/system TicketScreen.
// Ordered by the moments you open it: before you leave, at the counter, at the
// gate, on arrival.

import { useRef, useState } from "react";
import { dayName, formatShort } from "@/lib/dates";
import { hopEnds } from "@/lib/days";
import { boardingSlots, docsFor, flightStatusUrl, placeSearchUrl, type HopRef, type NextStep } from "@/lib/hop";
import { telUrl, whatsappUrl } from "@/lib/maps";
import { HOP_LABELS, type DocKind, type TripDoc } from "@/lib/types";
import { Icon, MODE_ICON } from "./Icons";

export default function TicketScreen({ hopRef, travellers, docs, next, onBack, onEdit, onNext, onUpload, onView }: {
  hopRef: HopRef;
  travellers: string[];
  docs: TripDoc[];
  next?: NextStep;
  onBack: () => void;
  onEdit: () => void;
  onNext: (step: NextStep) => void;
  onUpload: (kind: DocKind, traveller: string | undefined, file: File) => Promise<void>;
  onView: (doc: TripDoc, title: string) => void;
}) {
  const { leg, hop, index, shaped } = hopRef;
  const mode = hop.mode!;
  const labels = HOP_LABELS[mode];
  const ends = hopEnds(shaped, index);
  const isFlight = mode === "Flight";
  const number = [hop.carrier, hop.reference].filter(Boolean).join(" ");
  const mine = docsFor(docs, hop.id);
  const count = shaped.hops.length;

  const departurePoint = hop.fromPoint || ends.from;
  const where = isFlight ? "Airport" : mode === "Ferry" ? "Pier" : "Pick-up";
  const status = flightStatusUrl(hop);
  const wa = hop.operatorPhone ? whatsappUrl(hop.operatorPhone) : undefined;

  return (
    <div className="tp-root ticket-screen">
      <div className="tp-head">
        <button type="button" className="tp-back" aria-label="Back" onClick={onBack}><Icon name="prev" size={20} /></button>
        <span className="tp-lines">
          <span className="tp-head-title">{mode} · {dayName(leg.travelDate)} {formatShort(leg.travelDate)}</span>
          <span className="tp-meta">
            {leg.fromPlace} → {leg.toPlace}{count > 1 ? `, leg ${index + 1} of ${count}` : ""}
          </span>
        </span>
      </div>

      <div className="tp-screen">
        {/* 1. Before you leave */}
        <div className="tp-ticket hero">
          <div className="tp-ticket-top">
            <div className="tp-ticket-head">
              <span className="tp-ticket-mode"><span className="tp-well"><Icon name={MODE_ICON[mode]} /></span>{mode}</span>
              {number && <span className="tp-ticket-no">{number}</span>}
            </div>
            <div className="tp-ends">
              <span className="tp-end">
                <span className="tp-endpoint">{ends.from ?? "—"}</span>
                {hop.fromTerminal && <span className="tp-meta">Terminal {hop.fromTerminal}</span>}
                {hop.departTime && <span className="tp-item">{hop.departTime}</span>}
              </span>
              <span className="tp-dash" aria-hidden="true" />
              <span className="tp-end to">
                <span className="tp-endpoint">{ends.to ?? "—"}</span>
                {hop.toTerminal && <span className="tp-meta">Terminal {hop.toTerminal}</span>}
                {hop.arriveTime && <span className="tp-item">{hop.arriveTime}</span>}
              </span>
            </div>
          </div>
          {/* 2. At the counter */}
          {hop.bookingRef && (
            <>
              <div className="tp-perf" aria-hidden="true" />
              <CopyCode label={labels.bookingRef} value={hop.bookingRef} />
            </>
          )}
        </div>

        <Actions
          items={[
            departurePoint && { href: placeSearchUrl(departurePoint), icon: "map" as const, label: where, primary: true },
            status && { href: status, icon: "status" as const, label: "Status" },
            hop.manageUrl && { href: hop.manageUrl, icon: "link" as const, label: isFlight ? "Check in" : "Booking" },
            !isFlight && hop.operatorPhone && { href: telUrl(hop.operatorPhone), icon: "call" as const, label: "Call", self: true },
            !isFlight && wa && { href: wa, icon: "whatsapp" as const, label: "WA", aria: "WhatsApp" },
          ]}
        />

        <div className="tp-rule" aria-hidden="true" />

        {isFlight ? (
          <>
            <span className="tp-label">E-ticket</span>
            <DocList docs={mine.etickets} kind="eticket" name="E-ticket" onUpload={onUpload} onView={onView} />

            <div className="tp-label-row">
              <span className="tp-label">Boarding passes</span>
              {travellers.length > 0 && (
                <span className="tp-count">{mine.boarding.length} of {travellers.length}</span>
              )}
            </div>
            {boardingSlots(mine.all, travellers).map((slot, i) => (
              <DocSlot key={slot.doc?.id ?? `slot-${i}`}
                       name={slot.traveller ?? "Boarding pass"}
                       emptyMeta="Add a boarding pass — PDF or screenshot"
                       filledMeta={`Boarding pass · ${kindOf(slot.doc)}`}
                       doc={slot.doc} kind="boarding" traveller={slot.traveller}
                       onUpload={onUpload} onView={onView} />
            ))}
            {travellers.length === 0 && (
              <DocSlot name="Add a boarding pass" emptyMeta="PDF or screenshot — add travellers in trip details to label each one"
                       kind="boarding" onUpload={onUpload} onView={onView} />
            )}
          </>
        ) : (
          <>
            <span className="tp-label">Ticket</span>
            <DocList docs={mine.tickets} kind="ticket" name="Ticket" onUpload={onUpload} onView={onView} />
          </>
        )}

        {/* 3. At the gate */}
        {(hop.gate || hop.seat || hop.baggage || hop.notes) && <div className="tp-rule" aria-hidden="true" />}
        {hop.gate && <div className="tp-fact"><span>Gate</span><b>{hop.gate}</b></div>}
        {hop.seat && <div className="tp-fact"><span>{hop.seat.includes(",") ? "Seats" : "Seat"}</span><b>{hop.seat}</b></div>}
        {hop.baggage && <div className="tp-fact"><span>Baggage</span><b>{hop.baggage}</b></div>}
        {hop.notes && (
          <div className="tp-note">
            <Icon name="note" size={20} />
            <div className="tp-lines"><span className="tp-note-by">Your notes</span><span className="tp-note-text">{hop.notes}</span></div>
          </div>
        )}

        {/* 4. On arrival */}
        {next && (
          <>
            <div className="tp-rule" aria-hidden="true" />
            <span className="tp-label">{next.kind === "stay" ? "Tonight" : "Next"}</span>
            <NextRow step={next} onClick={() => onNext(next)} />
          </>
        )}

        <button type="button" className="tp-edit" onClick={onEdit}>Edit this {mode.toLowerCase()}</button>
      </div>
    </div>
  );
}

function kindOf(doc?: TripDoc): string {
  if (!doc) return "";
  if (doc.mime === "application/pdf") return "PDF";
  return "image";
}

type ActionItem = { href: string; icon: "map" | "status" | "link" | "call" | "whatsapp"; label: string; primary?: boolean; self?: boolean; aria?: string };

function Actions({ items }: { items: (ActionItem | false | undefined | "")[] }) {
  const list = items.filter(Boolean).slice(0, 3) as ActionItem[];
  if (!list.length) return null;
  return (
    <div className={`tp-actions${list.length === 1 ? " one" : list.length === 2 ? " two" : ""}`}>
      {list.map((a) => (
        <a key={a.label} className={`tp-act${a.primary ? " primary" : ""}`} href={a.href} aria-label={a.aria}
           {...(a.self ? {} : { target: "_blank", rel: "noreferrer" })}>
          <Icon name={a.icon} size={17} />{a.label}
        </a>
      ))}
    </div>
  );
}

function CopyCode({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: the code is on screen to read out */ }
  };
  return (
    <div className="tp-code">
      <span className="tp-lines">
        <span className="tp-label">{label}</span>
        <span className="tp-code-value">{value}</span>
      </span>
      <button type="button" className="tp-copy" onClick={copy} aria-live="polite">
        <Icon name="copy" size={16} />{copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function DocList({ docs, kind, name, onUpload, onView }: {
  docs: TripDoc[]; kind: DocKind; name: string;
  onUpload: (kind: DocKind, traveller: string | undefined, file: File) => Promise<void>;
  onView: (doc: TripDoc, title: string) => void;
}) {
  return (
    <>
      {docs.map((d, i) => (
        <DocSlot key={d.id} name={docs.length > 1 ? `${name} ${i + 1}` : name} filledMeta={`${d.fileName} · ${kindOf(d)}`}
                 doc={d} kind={kind} onUpload={onUpload} onView={onView} emptyMeta="" />
      ))}
      <DocSlot name={docs.length ? `Add another ${name.toLowerCase()}` : `Add the ${name.toLowerCase()}`}
               emptyMeta="PDF or screenshot" kind={kind} onUpload={onUpload} onView={onView} />
    </>
  );
}

/** A filled slot opens the file; an empty one opens the phone's file picker. */
function DocSlot({ name, emptyMeta, filledMeta, doc, kind, traveller, onUpload, onView }: {
  name: string; emptyMeta: string; filledMeta?: string; doc?: TripDoc; kind: DocKind; traveller?: string;
  onUpload: (kind: DocKind, traveller: string | undefined, file: File) => Promise<void>;
  onView: (doc: TripDoc, title: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (doc) {
    const title = traveller ? `${traveller} · boarding pass` : name;
    return (
      <button type="button" className="tp-stub" onClick={() => onView(doc, title)}>
        <span className="tp-well"><Icon name="file" /></span>
        <span className="tp-lines"><span className="tp-item">{name}</span><span className="tp-meta">{filledMeta}</span></span>
        <span className="tp-chip brand">View</span>
      </button>
    );
  }

  return (
    <>
      <button type="button" className="tp-prompt" disabled={busy} onClick={() => input.current?.click()}>
        <span className="tp-well"><Icon name="upload" /></span>
        <span className="tp-lines">
          <span className="tp-item">{name}</span>
          <span className="tp-meta">{busy ? "Uploading…" : error || emptyMeta}</span>
        </span>
      </button>
      <input ref={input} type="file" accept="application/pdf,image/*" hidden
             onChange={async (e) => {
               const file = e.target.files?.[0];
               e.target.value = "";
               if (!file) return;
               setBusy(true); setError("");
               try { await onUpload(kind, traveller, file); }
               catch (err) { setError(err instanceof Error ? err.message : "Upload failed"); }
               finally { setBusy(false); }
             }} />
    </>
  );
}

function NextRow({ step, onClick }: { step: NextStep; onClick: () => void }) {
  if (step.kind === "gap") {
    return (
      <button type="button" className="tp-prompt" onClick={onClick}>
        <span className="tp-well"><Icon name="add" /></span>
        <span className="tp-lines">
          <span className="tp-item">{step.from} → {step.to}</span>
          <span className="tp-meta">How are you getting to {step.to}?</span>
        </span>
      </button>
    );
  }
  if (step.kind === "stay") {
    return (
      <button type="button" className="tp-stub" onClick={onClick}>
        <span className="tp-well"><Icon name="bed" /></span>
        <span className="tp-lines">
          <span className="tp-item">{step.stay.hotelName || step.stay.placeName}</span>
          <span className="tp-meta">{step.stay.placeName}</span>
        </span>
      </button>
    );
  }
  const route = [step.from, step.to].filter(Boolean).join(" → ");
  return (
    <button type="button" className="tp-stub" onClick={onClick}>
      <span className="tp-well"><Icon name={MODE_ICON[step.hop.mode!]} /></span>
      <span className="tp-lines">
        <span className="tp-item">{step.hop.mode}</span>
        {route && <span className="tp-meta">{route}</span>}
      </span>
      {!step.hop.carrier && !step.hop.reference && !step.hop.bookingRef && <span className="tp-chip">On the day</span>}
    </button>
  );
}
