"use client";

// Cash — design/system CashRow, CashSheet and CashScreen.
//
// Cards go into Splitwise on their own; cash is what nobody remembers. So
// logging one is two taps and an amount, at the foot of the day, with no
// signal needed. Later, everything not yet in Splitwise becomes one expense
// per payer, split by exact amounts, so the free plan's daily cap never bites.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  SPLITWISE_URL, batchText, batches, currencySymbol, dayCash, dayOf, forLabel, formatMoney,
  parseAmount, peopleFor, recentWhats, shares, spanLabel, type Batch,
} from "@/lib/cash";
import { dayName, formatShort, type IsoDate } from "@/lib/dates";
import { newId } from "@/lib/store";
import type { CashSpend } from "@/lib/types";
import { useCopy } from "./Copy";
import { Icon } from "./Icons";
import { ShareButton } from "./Share";

/** What a day screen needs to show its cash. */
export interface CashDoor {
  spends: CashSpend[];
  currency: string;
  timezone: string;
  onAdd: (day: IsoDate) => void;
  onOpen: () => void;
}

/* ---------- on a day ---------- */

/** The foot of a day: what went on cash, and a + to log the next one. */
export function CashRow({ day, door }: { day: IsoDate; door: CashDoor }) {
  const { total, count, whats } = dayCash(door.spends, day, door.timezone);
  if (count === 0) {
    return (
      <>
        <span className="tp-label">Cash</span>
        <button type="button" className="tp-prompt" onClick={() => door.onAdd(day)}>
          <span className="tp-well"><Icon name="cash" /></span>
          <span className="tp-lines">
            <span className="tp-item">Spent cash?</span>
            <span className="tp-meta">Note how much, and Splitwise gets it later in one go</span>
          </span>
        </button>
      </>
    );
  }
  const what = whats.length > 2 ? `${whats.slice(0, 2).join(", ")} and ${whats.length - 2} more` : whats.join(", ");
  return (
    <>
      <div className="tp-label-row">
        <span className="tp-label">Cash</span>
        <span className="tp-count">{count === 1 ? "1 spend" : `${count} spends`}</span>
      </div>
      <div className="tp-cashrow">
        <button type="button" className="tp-cashrow-hit" aria-label="All cash on the trip" onClick={door.onOpen} />
        <span className="tp-well"><Icon name="cash" /></span>
        <span className="tp-lines">
          <span className="tp-cash-total">{formatMoney(total, door.currency)}</span>
          {what && <span className="tp-meta">{what}</span>}
        </span>
        <button type="button" className="tp-head-add" aria-label="Log cash" onClick={() => door.onAdd(day)}>
          <Icon name="add" size={20} />
        </button>
      </div>
    </>
  );
}

/* ---------- logging one ---------- */

export function CashSheet({ day, existing, spends, travellers, currency, timezone, tripId, at, onSave, onDelete, onClose }: {
  day: IsoDate;
  existing?: CashSpend;
  /** Everything logged, for the recent "what"s. */
  spends: CashSpend[];
  travellers: string[];
  currency: string;
  timezone: string;
  tripId: string;
  /** When a new spend happened: now, or midday on an earlier day. */
  at: () => string;
  onSave: (s: CashSpend) => void;
  onDelete?: (s: CashSpend) => void;
  onClose: () => void;
}) {
  const me = travellers[0] ?? "";
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [what, setWhat] = useState(existing?.what ?? "");
  const [typing, setTyping] = useState(false);
  const [paidBy, setPaidBy] = useState(existing?.paidBy ?? me);
  const [forWhom, setForWhom] = useState<string[]>(existing?.forWhom ?? travellers);
  const [entered, setEntered] = useState(Boolean(existing?.enteredAt));
  const [confirming, setConfirming] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const value = parseAmount(amount);
  const recents = useMemo(() => recentWhats(spends), [spends]);
  const shown = what && !recents.some((r) => r.toLowerCase() === what.toLowerCase()) ? [what, ...recents] : recents;
  const group = travellers.length > 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    // Straight to the number: the keypad is the first thing you need.
    input.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const everyone = forWhom.length === travellers.length;
  const each = value && forWhom.length > 1
    ? shares([{ id: "", tripId, amount: value, currency, paidBy, forWhom, at: "", createdAt: "" }], travellers)
    : [];
  const split = each.length > 1 && each.every((s) => s.amount === each[0].amount)
    ? `${formatMoney(each[0].amount, currency)} each` : "";

  const toggle = (name: string) => setForWhom((cur) => {
    const next = cur.includes(name) ? cur.filter((n) => n !== name) : travellers.filter((t) => cur.includes(t) || t === name);
    return next.length ? next : cur;   // someone always pays for something
  });

  const save = () => {
    if (!value) return;
    const now = new Date().toISOString();
    onSave({
      id: existing?.id ?? newId(),
      tripId, amount: value, currency,
      ...(what.trim() ? { what: what.trim() } : {}),
      paidBy: group ? paidBy : me,
      ...(group && !everyone ? { forWhom } : {}),
      at: existing?.at ?? at(),
      ...(entered ? { enteredAt: existing?.enteredAt ?? now } : {}),
      createdAt: existing?.createdAt ?? now,
    });
  };

  return (
    <div className="tp-scrim" role="dialog" aria-modal="true" aria-label="Log cash" onClick={onClose}>
      <form className="tp-go tp-cashsheet" onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="tp-grab" aria-hidden="true" />
        <span className="tp-label">Cash · {dayName(day)} {formatShort(day)}</span>

        <label className="tp-amount">
          <span aria-hidden="true">{currencySymbol(currency)}</span>
          <input ref={input} id="cash-amount" type="text" inputMode="decimal" autoComplete="off"
                 placeholder="0" aria-label="How much" value={amount}
                 onChange={(e) => setAmount(e.target.value)} />
        </label>

        <div className="tp-cashfield">
          <span className="tp-cashlabel">What</span>
          <div className="tp-chips">
            {shown.map((w) => (
              <button key={w} type="button" className="tp-filter"
                      aria-pressed={what.toLowerCase() === w.toLowerCase()}
                      onClick={() => { setTyping(false); setWhat((cur) => (cur.toLowerCase() === w.toLowerCase() ? "" : w)); }}>
                {w}
              </button>
            ))}
            <button type="button" className="tp-filter" aria-pressed={typing}
                    onClick={() => { setTyping(true); setWhat(""); }}>
              <Icon name="add" size={14} />Other
            </button>
          </div>
          {typing && (
            <input id="cash-what" className="tp-input" type="text" placeholder="What was it?" autoFocus
                   value={what} onChange={(e) => setWhat(e.target.value)} />
          )}
        </div>

        {group && (
          <div className="tp-cashfield">
            <span className="tp-cashlabel">Paid by</span>
            <div className="tp-chips">
              {travellers.map((t) => (
                <button key={t} type="button" className="tp-filter" aria-pressed={paidBy === t}
                        onClick={() => setPaidBy(t)}>{t}</button>
              ))}
            </div>
          </div>
        )}

        {group && (
          <div className="tp-cashfield">
            <span className="tp-cashlabel">For · {[everyone ? "everyone" : `${forWhom.length} of ${travellers.length}`, split].filter(Boolean).join(", ")}</span>
            <div className="tp-chips">
              {travellers.map((t) => (
                <button key={t} type="button" className="tp-filter" aria-pressed={forWhom.includes(t)}
                        onClick={() => toggle(t)}>
                  {forWhom.includes(t) && <Icon name="tick" size={13} />}{t}
                </button>
              ))}
            </div>
          </div>
        )}

        {existing && (
          <label className="tp-cashcheck">
            <input type="checkbox" checked={entered} onChange={(e) => setEntered(e.target.checked)} />
            Already in Splitwise
          </label>
        )}

        <button type="submit" className="tp-primary" disabled={!value}>{existing ? "Save" : "Log it"}</button>

        {existing && onDelete && (
          confirming ? (
            <div className="tp-cashconfirm">
              <span className="tp-meta">
                Delete {formatMoney(existing.amount, currency)}{existing.what ? ` · ${existing.what}` : ""}?
              </span>
              <div className="viewer-foot-row">
                <button type="button" className="tp-edit" onClick={() => setConfirming(false)}>Keep it</button>
                <button type="button" className="tp-edit danger" onClick={() => onDelete(existing)}>Delete</button>
              </div>
            </div>
          ) : (
            <button type="button" className="linkish" onClick={() => setConfirming(true)}>Delete this spend</button>
          )
        )}
      </form>
    </div>
  );
}

/* ---------- the whole trip's cash ---------- */

export function CashScreen({ spends, travellers, currency, timezone, onBack, onAdd, onEdit, onEntered }: {
  spends: CashSpend[];
  travellers: string[];
  currency: string;
  timezone: string;
  onBack: () => void;
  onAdd: () => void;
  onEdit: (s: CashSpend) => void;
  /** These spends are in Splitwise now. */
  onEntered: (spends: CashSpend[]) => void;
}) {
  const open = batches(spends, travellers, timezone);
  const days = useMemo(() => {
    const by = new Map<IsoDate, CashSpend[]>();
    for (const s of [...spends].sort((a, b) => b.at.localeCompare(a.at))) {
      const d = dayOf(s, timezone);
      by.set(d, [...(by.get(d) ?? []), s]);
    }
    return [...by.entries()];
  }, [spends, timezone]);
  const total = spends.reduce((t, s) => t + Math.round(s.amount * 100), 0) / 100;

  return (
    <div className="tp-root cash-screen">
      <div className="tp-head">
        <button type="button" className="tp-back" aria-label="Back" onClick={onBack}>
          <Icon name="prev" size={20} />
        </button>
        <span className="tp-lines">
          <span className="tp-head-title">Cash</span>
          <span className="tp-meta">
            {spends.length ? `${formatMoney(total, currency)} on the trip · ${spends.length === 1 ? "1 spend" : `${spends.length} spends`}` : "Nothing logged yet"}
          </span>
        </span>
        <button type="button" className="tp-head-add" aria-label="Log cash" onClick={onAdd}>
          <Icon name="add" size={20} />
        </button>
      </div>

      <div className="tp-screen">
        {spends.length === 0 && (
          <button type="button" className="tp-prompt" onClick={onAdd}>
            <span className="tp-well"><Icon name="cash" /></span>
            <span className="tp-lines">
              <span className="tp-item">Spent cash?</span>
              <span className="tp-meta">Note how much, and Splitwise gets it later in one go</span>
            </span>
          </button>
        )}

        {open.length > 0 && (
          <>
            <div className="tp-label-row">
              <span className="tp-label">Not in Splitwise yet</span>
              <span className="tp-count">{open.reduce((n, b) => n + b.spends.length, 0)} spends</span>
            </div>
            {open.map((b) => (
              <BatchCard key={b.paidBy} batch={b} travellers={travellers} currency={currency}
                         onEntered={() => onEntered(b.spends)} />
            ))}
            <ShareButton className="tp-share tp-cash-share" label="Share with the group"
                         text={() => open.map((b) => batchText(b, travellers, currency)).join("\n\n")} />
          </>
        )}
        {open.length === 0 && spends.length > 0 && (
          <div className="tp-calm">
            <span className="tp-well"><Icon name="tick" /></span>
            <span className="tp-lines">
              <span className="tp-item">Everything’s in Splitwise</span>
              <span className="tp-meta">New cash shows up here until it is.</span>
            </span>
          </div>
        )}

        {days.map(([day, list]) => (
          <div key={day} className="tp-cashday">
            <div className="tp-label-row">
              <span className="tp-label">{dayName(day)} {formatShort(day)}</span>
              <span className="tp-count">{formatMoney(list.reduce((t, s) => t + Math.round(s.amount * 100), 0) / 100, currency)}</span>
            </div>
            {list.map((s) => (
              <button key={s.id} type="button" className="tp-spend" onClick={() => onEdit(s)}>
                <span className="tp-lines">
                  <span className="tp-item">{s.what || "Cash"}</span>
                  <span className="tp-meta">
                    {[s.paidBy && `paid by ${s.paidBy}`, forLabel(s, travellers) && `for ${forLabel(s, travellers)}`]
                      .filter(Boolean).join(" · ")}
                  </span>
                </span>
                {s.enteredAt && <span className="tp-chip">In Splitwise</span>}
                <b>{formatMoney(s.amount, currency)}</b>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function BatchCard({ batch, travellers, currency, onEntered }: {
  batch: Batch; travellers: string[]; currency: string; onEntered: () => void;
}) {
  const { copied, copy } = useCopy(batchText(batch, travellers, currency));
  const people = new Set(batch.spends.flatMap((s) => peopleFor(s, travellers)));
  return (
    <div className="tp-batch">
      <div className="tp-batch-top">
        <span className="tp-lines">
          <span className="tp-item">Cash · {spanLabel(batch.from, batch.to)}</span>
          <span className="tp-meta">
            {[batch.paidBy && `Paid by ${batch.paidBy}`, `${batch.spends.length === 1 ? "1 spend" : `${batch.spends.length} spends`}`]
              .filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="tp-batch-total">{formatMoney(batch.total, currency)}</span>
      </div>
      {people.size > 1 && (
        <>
          <div className="tp-perf" aria-hidden="true" />
          <div className="tp-batch-shares">
            <span className="tp-meta">In Splitwise: split by exact amounts</span>
            {batch.shares.map((s) => (
              <div key={s.name} className="tp-fact"><span>{s.name}</span><b>{formatMoney(s.amount, currency)}</b></div>
            ))}
          </div>
        </>
      )}
      <div className="tp-batch-acts">
        <button type="button" className="tp-act" onClick={copy} aria-live="polite">
          <Icon name={copied ? "tick" : "copy"} size={16} />{copied ? "Copied" : "Copy details"}
        </button>
        <a className="tp-act" href={SPLITWISE_URL}>
          <Icon name="link" size={16} />Open Splitwise
        </a>
      </div>
      <button type="button" className="tp-primary tp-batch-done" onClick={onEntered}>
        <Icon name="tick" size={18} />Done, it’s in Splitwise
      </button>
    </div>
  );
}
